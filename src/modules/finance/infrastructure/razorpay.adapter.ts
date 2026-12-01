import {
  BadRequestException,
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import type { EnvConfig } from '../../../config/index.js';

interface RouteProduct {
  id?: string;
  activation_status?: string;
  active_configuration?: {
    settlement_accounts?: {
      method?: string;
      active?: boolean;
      verification_status?: string;
      bank_account?: { is_default?: boolean };
    }[];
  };
}

@Injectable()
export class RazorpayAdapter {
  private readonly logger = new Logger(RazorpayAdapter.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  async fetchPayment(id: string): Promise<{
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    status: string;
    amount_refunded?: number;
  }> {
    if (!/^pay_[A-Za-z0-9]+$/.test(id))
      throw new Error('Invalid gateway payment ID');
    if (!this.isLiveOrConfigured())
      throw new ServiceUnavailableException(
        'Razorpay credentials are not configured',
      );
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`,
      {
        headers: { Authorization: `Basic ${this.getBasicAuthHeader()}` },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      throw new ServiceUnavailableException(
        'Unable to verify payment with the gateway',
      );
    return (await response.json()) as {
      id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
      amount_refunded?: number;
    };
  }

  private async readGateway<T>(path: string): Promise<T> {
    if (!this.isLiveOrConfigured())
      throw new ServiceUnavailableException(
        'Razorpay credentials are not configured',
      );
    try {
      const result = await fetch(`https://api.razorpay.com/v1/${path}`, {
        headers: { Authorization: `Basic ${this.getBasicAuthHeader()}` },
        signal: AbortSignal.timeout(10000),
      });
      if (result.ok) return (await result.json()) as T;
    } catch {
      // The operator can retry a failed reconciliation without altering the ledger.
    }
    throw new ServiceUnavailableException(
      'Razorpay reconciliation data is unavailable',
    );
  }

  async findPaymentSettlement(paymentId: string, amount: number, date: string) {
    const [year, month, day] = date.split('-');
    const count = 1000;
    for (let skip = 0; skip < count * 20; skip += count) {
      const params = new URLSearchParams({
        year: year!,
        month: month!,
        day: day!,
        count: String(count),
        skip: String(skip),
      });
      const result = await this.readGateway<{
        items: {
          entity_id: string;
          type: string;
          settled: boolean;
          settlement_id: string;
          credit: number;
          debit: number;
          amount: number;
          currency: string;
        }[];
      }>(`settlements/recon/combined?${params}`);
      const entry = result.items.find(
        (row) =>
          row.entity_id === paymentId && row.type === 'payment' && row.settled,
      );
      if (entry) {
        const netAmount = entry.credit - entry.debit;
        if (
          !/^setl_[A-Za-z0-9]+$/.test(entry.settlement_id) ||
          entry.currency !== 'INR' ||
          entry.amount !== amount ||
          !Number.isSafeInteger(netAmount) ||
          netAmount < 0 ||
          netAmount > amount
        )
          throw new BadGatewayException(
            'Razorpay settlement figures do not match the recorded payment',
          );
        const settlement = await this.readGateway<{
          status: string;
          utr?: string;
        }>(`settlements/${entry.settlement_id}`);
        return settlement.status === 'processed' && settlement.utr
          ? {
              providerId: entry.settlement_id,
              bankReference: settlement.utr,
              netAmount,
            }
          : null;
      }
      if (result.items.length < count) return null;
    }
    throw new ServiceUnavailableException(
      'The Razorpay settlement report is too large to reconcile in one request',
    );
  }

  fetchSubscription(id: string) {
    if (!/^sub_[A-Za-z0-9]+$/.test(id))
      throw new BadRequestException('Invalid Razorpay subscription ID');
    return this.readGateway<{ id: string; status: string }>(
      `subscriptions/${id}`,
    );
  }

  async hasPreviousRouteTransfer(paymentId: string): Promise<boolean> {
    if (!/^pay_[A-Za-z0-9]+$/.test(paymentId))
      throw new BadRequestException('Invalid Razorpay payment ID');
    const result = await this.readGateway<{ items: unknown[] }>(
      `payments/${paymentId}/transfers`,
    );
    return result.items.length > 0;
  }

  private getKeyId(): string {
    return this.config.get('RAZORPAY_KEY_ID') || '';
  }

  private getKeySecret(): string {
    return this.config.get('RAZORPAY_KEY_SECRET') || '';
  }

  private getWebhookSecret(): string {
    return this.config.get('RAZORPAY_WEBHOOK_SECRET') || '';
  }

  private isLiveOrConfigured(): boolean {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    return Boolean(
      keyId &&
      keySecret &&
      !keyId.startsWith('rzp_test_xxxx') &&
      !keyId.startsWith('rzp_test_mock'),
    );
  }

  private getBasicAuthHeader(): string {
    const keyId = this.getKeyId();
    const keySecret = this.getKeySecret();
    return Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  }

  /**
   * Constant-time comparison between signature and expected hash
   * to protect against timing attacks.
   */
  private secureCompare(a: string, b: string): boolean {
    if (!/^[a-fA-F0-9]{64}$/.test(a)) return false;
    try {
      const bufA = Buffer.from(a, 'hex');
      const bufB = Buffer.from(b, 'hex');
      if (bufA.length !== bufB.length) {
        return false;
      }
      return timingSafeEqual(bufA, bufB);
    } catch {
      return false;
    }
  }

  /**
   * Verifies the cryptographic HMAC SHA-256 signature for incoming Razorpay webhooks.
   */
  verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
    const secret = this.getWebhookSecret();
    if (!secret) {
      this.logger.warn('Razorpay webhook secret not configured.');
      return false;
    }

    const expectedSignature = createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    return this.secureCompare(signature, expectedSignature);
  }

  async fetchRouteBankVerification(accountId: string, productId: string) {
    if (
      !/^acc_[A-Za-z0-9]+$/.test(accountId) ||
      !/^acc_prd_[A-Za-z0-9]+$/.test(productId)
    )
      throw new BadRequestException(
        'This account needs Route setup before verification can be checked',
      );
    const product = await this.readGateway<RouteProduct>(
      `/v2/accounts/${accountId}/products/${productId}`,
    );
    return this.isRouteBankVerified(product);
  }

  private isRouteBankVerified(product?: RouteProduct) {
    return (
      product?.activation_status === 'activated' &&
      product.active_configuration?.settlement_accounts?.some(
        (account) =>
          account.method === 'bank_account' &&
          account.active === true &&
          account.bank_account?.is_default === true &&
          account.verification_status === 'verified',
      ) === true
    );
  }

  /**
   * Cancels a subscription (`POST /v1/subscriptions/{id}/cancel`).
   */
  async cancelSubscription(
    subscriptionId: string,
    cancelAtCycleEnd = false,
  ): Promise<{ id: string; status: string }> {
    if (this.isLiveOrConfigured()) {
      try {
        const response = await fetch(
          `https://api.razorpay.com/v1/subscriptions/${subscriptionId}/cancel`,
          {
            method: 'POST',
            signal: AbortSignal.timeout(12000),
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${this.getBasicAuthHeader()}`,
            },
            body: JSON.stringify({
              cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
            }),
          },
        );

        if (!response.ok) {
          this.logger.warn(
            'Legacy subscription cancellation returned HTTP ' + response.status,
          );
          throw new Error(`Razorpay Cancel error: ${response.statusText}`);
        }

        const data = (await response.json()) as { id: string; status: string };
        return data;
      } catch (err) {
        this.logger.error(
          `Failed to cancel subscription: ${(err as Error).message}`,
        );
        throw err;
      }
    }

    throw new ServiceUnavailableException(
      'Legacy gateway credentials are required to cancel this mandate',
    );
  }
}
