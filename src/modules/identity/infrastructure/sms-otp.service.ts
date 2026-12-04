import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import https from 'node:https';
import type { EnvConfig } from '../../../config/index.js';
import { AppError } from '../../../common/errors/index.js';

export interface SmsOtpSendResult {
  success: boolean;
  messageId?: string;
  phone: string;
  simulated?: boolean;
}

/**
 * Normalizes an Indian mobile number input (supports +91, 91, 0 prefixes and whitespace)
 * to a canonical 10-digit number matching ^[6-9]\d{9}$.
 */
export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let normalized = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(normalized) ? normalized : null;
}

/**
 * Masks a 10-digit mobile number for safe logging and UI feedback (e.g. ******3210).
 */
export function maskMobile(mobile: string): string {
  if (mobile.length < 4) return '****';
  return `${'*'.repeat(Math.max(0, mobile.length - 4))}${mobile.slice(-4)}`;
}

function requestSms(url: URL, gatewayHost: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        // Route at the HTTP layer while authenticating the HTTPS endpoint.
        headers: gatewayHost ? { Host: gatewayHost } : undefined,
        servername: url.hostname,
        rejectUnauthorized: true,
        signal: AbortSignal.timeout(15_000),
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          response.resume();
          reject(new Error('SMS gateway returned an unsuccessful HTTP status'));
          return;
        }

        response.setEncoding('utf8');
        let body = '';
        response.once('error', reject);
        response.on('data', (chunk: string) => {
          body += chunk;
          if (body.length > 65_536) {
            response.destroy(
              new Error('SMS gateway response exceeded the size limit'),
            );
          }
        });
        response.once('end', () => resolve(body));
      },
    );
    request.once('error', reject);
  });
}

@Injectable()
export class SmsOtpService {
  private readonly logger = new Logger(SmsOtpService.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  /**
   * Sends a login/registration OTP SMS via the configured DLT SMS gateway.
   */
  async sendVerificationOtp(
    phoneInput: string,
    otp: string,
  ): Promise<SmsOtpSendResult> {
    const normalizedPhone = normalizeIndianMobile(phoneInput);
    if (!normalizedPhone) {
      throw new AppError(
        'INVALID_MOBILE',
        'Please enter a valid 10-digit Indian mobile number.',
        400,
      );
    }

    const environment = this.config.get('NODE_ENV');
    const simulate =
      environment === 'test' ||
      (environment !== 'production' && this.config.get('SMS_SIMULATE'));

    if (simulate) {
      const messageId = `sim_${Date.now()}`;
      this.logger.log(
        `[SIMULATED SMS] Phone: ${maskMobile(normalizedPhone)}, Message ID: ${messageId}`,
      );
      return {
        success: true,
        messageId,
        phone: normalizedPhone,
        simulated: true,
      };
    }

    const baseUrl = this.config.get('SMS_GATEWAY_URL');
    const gatewayHost = this.config.get('SMS_GATEWAY_HOST');
    const mobile = this.config.get('SMS_GATEWAY_MOBILE');
    const pass = this.config.get('SMS_GATEWAY_PASSWORD');
    const apiKey = this.config.get('SMS_GATEWAY_APIKEY');
    const peid = this.config.get('SMS_GATEWAY_PEID');
    const templateId = this.config.get('SMS_GATEWAY_TEMPLATE_ID');
    const senderId = this.config.get('SMS_GATEWAY_SENDER_ID');
    const appHash = this.config.get('SMS_DEFAULT_APP_HASH');
    const url = URL.canParse(baseUrl) ? new URL(baseUrl) : null;

    if (
      url?.protocol !== 'https:' ||
      !/^[A-Za-z0-9+/]{11}$/.test(appHash ?? '') ||
      !mobile ||
      !pass ||
      !apiKey ||
      !peid ||
      !templateId ||
      !senderId
    ) {
      this.logger.error('SMS OTP gateway configuration is incomplete');
      throw new AppError(
        'SMS_GATEWAY_NOT_CONFIGURED',
        'SMS verification service is temporarily unavailable. Please try again later.',
        503,
      );
    }

    // Keep the approved DLT text and final Android SMS Retriever hash line.
    const message = `<#> Dear User, PGInfo login verification code is ${otp}. Valid for 5 minutes. Do not share.\n${appHash}`;

    url.searchParams.set('mobile', mobile);
    url.searchParams.set('pass', pass);
    url.searchParams.set('to', normalizedPhone);
    url.searchParams.set('msg', message);
    url.searchParams.set('peid', peid);
    url.searchParams.set('templateid', templateId);
    url.searchParams.set('restype', 'json');
    url.searchParams.set('apikey', apiKey);
    url.searchParams.set('senderid', senderId);

    // -------------------------------------------------------
    // Send SMS
    // -------------------------------------------------------
    let rawText: string;
    try {
      rawText = await requestSms(url, gatewayHost);
    } catch {
      this.logger.error(
        `SMS request failed for ${maskMobile(normalizedPhone)}`,
      );
      throw new AppError(
        'SMS_GATEWAY_ERROR',
        'Failed to send verification SMS. Please try again.',
        502,
      );
    }

    let responseData: Record<string, unknown> | string | null = rawText.trim();
    if (typeof responseData === 'string' && responseData.length > 0) {
      try {
        responseData = JSON.parse(responseData) as Record<string, unknown>;
      } catch {
        // Plain text fallback if provider response is not valid JSON
      }
    }

    // -----------------------------------------------------
    // Handle empty response
    // -----------------------------------------------------
    if (!responseData) {
      throw new AppError(
        'SMS_GATEWAY_EMPTY_RESPONSE',
        'SMS provider returned an empty response.',
        502,
      );
    }

    // -----------------------------------------------------
    // Validate Provider Response Status
    // Expected Success Response:
    // { "status": "000", "statusdesc": "success", "messageid": "..." }
    // -----------------------------------------------------
    const parsedObj =
      typeof responseData === 'object' ? responseData : undefined;
    const statusCode =
      parsedObj?.['status'] != null ? String(parsedObj['status']).trim() : null;
    const isSuccess = statusCode === '000';

    if (!isSuccess) {
      const safeStatus =
        statusCode && /^\d{3}$/.test(statusCode) ? statusCode : 'unknown';
      this.logger.error(
        `SMS provider returned error for ${maskMobile(normalizedPhone)}: status=${safeStatus}`,
      );

      throw new AppError(
        'SMS_GATEWAY_ERROR',
        'Failed to send verification SMS. Please try again.',
        502,
      );
    }

    // -----------------------------------------------------
    // Successful SMS submission
    // -----------------------------------------------------
    const messageId =
      parsedObj?.['messageid'] != null
        ? String(parsedObj['messageid']).trim()
        : undefined;

    this.logger.log(
      `SMS submitted successfully for ${maskMobile(normalizedPhone)}`,
    );

    return {
      success: true,
      messageId,
      phone: normalizedPhone,
    };
  }
}
