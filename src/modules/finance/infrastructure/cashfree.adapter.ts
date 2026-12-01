import {
  Injectable,
  BadGatewayException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { EnvConfig } from '../../../config/index.js';

export type CashfreeId = string | number;
export interface CashfreeLink {
  link_id: string;
  link_url: string;
  link_status: string;
  link_currency: string;
  link_amount: number;
  link_qrcode?: string;
  order_splits?: { vendor_id: string; amount?: number }[];
}
export interface CashfreeOrder {
  order_id: string;
  order_currency: string;
  order_amount: number;
  order_status: string;
  payment_session_id?: string;
  order_splits?: { vendor_id: string; amount?: number }[];
}

export interface CashfreePayment {
  cf_payment_id: CashfreeId;
  order_id: string;
  payment_amount: number;
  payment_currency: string;
  payment_status: string;
  payment_completion_time?: string;
  payment_time: string;
}
export interface CashfreeRefund {
  refund_id: string;
  cf_refund_id: CashfreeId;
  cf_payment_id: CashfreeId;
  refund_amount: number;
  refund_currency: string;
  refund_status: string;
  refund_splits?: { vendor_id: string; amount: number }[];
}
export interface CashfreeVendor {
  vendor_id: string;
  status: string;
}
export interface CashfreeVendorOrder {
  settlement?: { cf_payment_id: CashfreeId; order_currency: string };
  vendors?: {
    vendor_id: string;
    settlement_id?: CashfreeId | null;
    settlement_amount: number;
  }[];
}

export class CashfreeApiError extends BadGatewayException {
  constructor(
    readonly providerStatus: number,
    readonly vendorMissing = false,
    readonly providerCode?: string,
  ) {
    super('Cashfree declined the request (HTTP ' + providerStatus + ')');
  }
}

@Injectable()
export class CashfreeAdapter {
  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured() {
    return Boolean(
      this.config.get('CASHFREE_KEY_ID') &&
      this.config.get('CASHFREE_KEY_SECRET') &&
      this.config.get('CASHFREE_ENVIRONMENT'),
    );
  }

  isLinkConfigured() {
    return (
      this.isConfigured() && Boolean(this.config.get('CASHFREE_WEBHOOK_URL'))
    );
  }

  verifyWebhook(raw: Buffer, timestamp: string, signature: string) {
    const secret = this.config.get('CASHFREE_KEY_SECRET');
    if (!this.isConfigured() || !/^\d{13}$/.test(timestamp)) return false;
    const expected = createHmac('sha256', secret)
      .update(timestamp)
      .update(raw)
      .digest();
    const provided = Buffer.from(signature, 'base64');
    return (
      provided.length === expected.length &&
      provided.toString('base64') === signature &&
      timingSafeEqual(provided, expected)
    );
  }

  async request<T>(
    path: string,
    options: {
      body?: object;
      key?: string;
      method?: 'POST' | 'PUT' | 'PATCH';
    } = {},
  ): Promise<T> {
    if (!this.isConfigured())
      throw new ServiceUnavailableException(
        'Cashfree payment collection is not configured',
      );
    const base =
      this.config.get('CASHFREE_ENVIRONMENT') === 'production'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg';
    const vendorRequestId = path.startsWith('/easy-split/vendors')
      ? randomUUID()
      : undefined;
    let response: Response;
    try {
      response = await fetch(base + path, {
        method: options.method ?? (options.body ? 'POST' : 'GET'),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          'content-type': 'application/json',
          'x-api-version': '2026-01-01',
          'x-client-id': this.config.get('CASHFREE_KEY_ID'),
          'x-client-secret': this.config.get('CASHFREE_KEY_SECRET'),
          ...(vendorRequestId ? { 'x-request-id': vendorRequestId } : {}),
          ...(options.key ? { 'x-idempotency-key': options.key } : {}),
        },
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    } catch {
      throw new BadGatewayException('Cashfree did not respond');
    }
    if (!response.ok) {
      const error: { code?: string; message?: string } | null = await response
        .json()
        .catch(() => null);
      const providerCode =
        typeof error?.code === 'string' &&
        /^[a-zA-Z0-9_.-]{1,100}$/.test(error.code)
          ? error.code
          : undefined;
      if (vendorRequestId && [400, 422].includes(response.status)) {
        const message =
          typeof error?.message === 'string' ? error.message.trim() : '';
        if (path === '/easy-split/vendors') {
          throw this.vendorOnboardingError(
            providerCode,
            message,
            vendorRequestId,
          );
        }
        throw new CashfreeApiError(
          response.status,
          /^vendor does not exist[.!]?$/i.test(message),
          providerCode,
        );
      }
      throw new CashfreeApiError(response.status, false, providerCode);
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException('Cashfree returned an invalid response');
    }
  }

  private vendorOnboardingError(
    code: string | undefined,
    message: string,
    requestId: string,
  ) {
    const reference = ' Cashfree request ID ' + requestId + '.';
    if (
      code === 'kyc_details.business_type_missing' ||
      code === 'kyc_details.business_type_invalid' ||
      /^\[?(?:kyc_details\.)?business[_ ]type\b/i.test(message)
    ) {
      return new UnprocessableEntityException(
        'Cashfree requires a valid line of business. For PG rent, select Real Estate, Housing, Rentals.' +
          reference,
      );
    }
    if (
      code === 'kyc_details.pan_missing' ||
      /^\[?(?:invalid PAN|please enter valid PAN|kyc_details\.pan:)/i.test(
        message,
      )
    ) {
      return new UnprocessableEntityException(
        'Cashfree could not verify the PAN. Check the vendor’s registered PAN.' +
          reference,
      );
    }
    if (
      /^\[?(?:invalid GST|please enter valid GST|kyc_details\.gst:)/i.test(
        message,
      )
    ) {
      return new UnprocessableEntityException(
        'Cashfree rejected the GSTIN. Use the GSTIN registered to the vendor’s PAN.' +
          reference,
      );
    }
    if (
      code === 'name_missing' ||
      /^\[?(?:invalid name|invalid account holder name)/i.test(message)
    ) {
      return new UnprocessableEntityException(
        'Cashfree rejected the vendor name or account holder name. Check the names in Bank.' +
          reference,
      );
    }
    if (
      code === 'email_invalid' ||
      code === 'email_missing' ||
      /^\[?(?:invalid phone number|enter valid phone number)/i.test(message)
    ) {
      return new UnprocessableEntityException(
        'Cashfree rejected the vendor’s contact details. Check the email and mobile number in Bank.' +
          reference,
      );
    }
    return new BadGatewayException(
      'Cashfree rejected the vendor onboarding request.' + reference,
    );
  }

  createLink(input: {
    id: string;
    amount: number;
    ownerAmount: number;
    vendorId: string;
    name: string;
    phone: string;
    email?: string | null;
    expiresAt: Date;
  }) {
    const notify = this.config.get('CASHFREE_WEBHOOK_URL');
    if (!notify)
      throw new ServiceUnavailableException(
        'Cashfree payment webhook URL is not configured',
      );
    return this.request<CashfreeLink>('/links', {
      key: input.id,
      body: {
        link_id: input.id,
        link_purpose: 'PGInfo accommodation dues',
        link_amount: input.amount / 100,
        link_currency: 'INR',
        link_partial_payments: false,
        link_auto_reminders: false,
        link_expiry_time: input.expiresAt.toISOString(),
        link_meta: { notify_url: notify },
        link_notify: {
          send_sms: false,
          send_email: false,
          send_whatsapp: false,
        },
        customer_details: {
          customer_name: input.name,
          customer_phone: input.phone.slice(-10),
          ...(input.email ? { customer_email: input.email } : {}),
        },
        order_splits: [
          { vendor_id: input.vendorId, amount: input.ownerAmount / 100 },
        ],
      },
    });
  }

  createOrder(input: {
    id: string;
    residentId: string;
    amount: number;
    ownerAmount: number;
    vendorId: string;
    name: string;
    phone: string;
    expiresAt: Date;
    checkoutUrl: string;
  }) {
    return this.request<CashfreeOrder>('/orders', {
      key: input.id,
      body: {
        order_id: input.id,
        order_amount: input.amount / 100,
        order_currency: 'INR',
        order_note: 'PGInfo accommodation dues',
        order_expiry_time: input.expiresAt.toISOString(),
        order_meta: {
          notify_url: this.config.get('CASHFREE_WEBHOOK_URL'),
          return_url: input.checkoutUrl,
        },
        customer_details: {
          customer_id: input.residentId,
          customer_name: input.name,
          customer_phone: input.phone.slice(-10),
        },
        order_splits: [
          { vendor_id: input.vendorId, amount: input.ownerAmount / 100 },
        ],
      },
    });
  }

  getOrder(id: string) {
    return this.request<CashfreeOrder>('/orders/' + encodeURIComponent(id));
  }

  terminateOrder(id: string) {
    return this.request<CashfreeOrder>('/orders/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: { order_status: 'TERMINATED' },
    });
  }

  getLink(id: string) {
    return this.request<CashfreeLink>('/links/' + encodeURIComponent(id));
  }

  getLinkOrders(id: string) {
    return this.request<{ order_id: string; order_status: string }[]>(
      '/links/' + encodeURIComponent(id) + '/orders?status=PAID',
    );
  }

  getPayments(orderId: string) {
    return this.request<CashfreePayment[]>(
      '/orders/' + encodeURIComponent(orderId) + '/payments',
    );
  }

  getVendorOrder(orderId: string) {
    return this.request<CashfreeVendorOrder>(
      '/easy-split/orders/' + encodeURIComponent(orderId),
    );
  }

  getVendorSettlementEntries(settlementId: number) {
    return this.request<{
      data: {
        merchant_order_id: string;
        merchant_vendor_id: string;
        settlement_id: number;
        settled: boolean;
        settlement_utr?: string;
        type: string;
        currency: string;
        amount: number;
      }[];
    }>('/recon/vendor', {
      body: {
        pagination: { limit: 100 },
        filters: { settlement_id: settlementId },
      },
    });
  }

  getVendor(vendorId: string) {
    return this.request<CashfreeVendor>(
      '/easy-split/vendors/' + encodeURIComponent(vendorId),
    );
  }

  createVendor(accountId: string, body: object) {
    // A corrected submission needs a fresh key while retries of the same payload reuse it.
    const uuid = createHmac('sha256', this.config.get('CASHFREE_KEY_SECRET'))
      .update('pginfo:cashfree:vendor:' + accountId + ':')
      .update(JSON.stringify(body))
      .digest()
      .subarray(0, 16);
    uuid[6] = (uuid[6]! & 0x0f) | 0x40;
    uuid[8] = (uuid[8]! & 0x3f) | 0x80;
    const hex = uuid.toString('hex');
    const key = [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20),
    ].join('-');
    return this.request<CashfreeVendor>('/easy-split/vendors', { key, body });
  }

  getRefunds(orderId: string) {
    return this.request<CashfreeRefund[]>(
      '/orders/' + encodeURIComponent(orderId) + '/refunds',
    );
  }

  createRefund(
    orderId: string,
    id: string,
    amount: number,
    vendorId: string,
    ownerAmount: number,
  ) {
    return this.request<CashfreeRefund>(
      '/orders/' + encodeURIComponent(orderId) + '/refunds',
      {
        key: id,
        body: {
          refund_id: id,
          refund_amount: amount / 100,
          refund_note: 'PGInfo rent refund',
          refund_splits: ownerAmount
            ? [{ vendor_id: vendorId, amount: ownerAmount / 100 }]
            : [],
        },
      },
    );
  }
}

export function cashfreePaise(value: number | string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match)
    throw new BadGatewayException('Cashfree returned an invalid amount');
  const amount =
    Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(amount) || amount > 2147483647)
    throw new BadGatewayException('Cashfree returned an out-of-range amount');
  return amount;
}
