var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var RazorpayAdapter_1;
import { BadRequestException, BadGatewayException, Injectable, Logger, ServiceUnavailableException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
let RazorpayAdapter = RazorpayAdapter_1 = class RazorpayAdapter {
    config;
    logger = new Logger(RazorpayAdapter_1.name);
    constructor(config) {
        this.config = config;
    }
    async fetchPayment(id) {
        if (!/^pay_[A-Za-z0-9]+$/.test(id))
            throw new Error('Invalid gateway payment ID');
        if (!this.isLiveOrConfigured())
            throw new ServiceUnavailableException('Razorpay credentials are not configured');
        const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`, {
            headers: { Authorization: `Basic ${this.getBasicAuthHeader()}` },
            signal: AbortSignal.timeout(15000),
        });
        if (!response.ok)
            throw new ServiceUnavailableException('Unable to verify payment with the gateway');
        return (await response.json());
    }
    async readGateway(path) {
        if (!this.isLiveOrConfigured())
            throw new ServiceUnavailableException('Razorpay credentials are not configured');
        try {
            const result = await fetch(`https://api.razorpay.com/v1/${path}`, {
                headers: { Authorization: `Basic ${this.getBasicAuthHeader()}` },
                signal: AbortSignal.timeout(10000),
            });
            if (result.ok)
                return (await result.json());
        }
        catch {
        }
        throw new ServiceUnavailableException('Razorpay reconciliation data is unavailable');
    }
    async findPaymentSettlement(paymentId, amount, date) {
        const [year, month, day] = date.split('-');
        const count = 1000;
        for (let skip = 0; skip < count * 20; skip += count) {
            const params = new URLSearchParams({
                year: year,
                month: month,
                day: day,
                count: String(count),
                skip: String(skip),
            });
            const result = await this.readGateway(`settlements/recon/combined?${params}`);
            const entry = result.items.find((row) => row.entity_id === paymentId && row.type === 'payment' && row.settled);
            if (entry) {
                const netAmount = entry.credit - entry.debit;
                if (!/^setl_[A-Za-z0-9]+$/.test(entry.settlement_id) ||
                    entry.currency !== 'INR' ||
                    entry.amount !== amount ||
                    !Number.isSafeInteger(netAmount) ||
                    netAmount < 0 ||
                    netAmount > amount)
                    throw new BadGatewayException('Razorpay settlement figures do not match the recorded payment');
                const settlement = await this.readGateway(`settlements/${entry.settlement_id}`);
                return settlement.status === 'processed' && settlement.utr
                    ? {
                        providerId: entry.settlement_id,
                        bankReference: settlement.utr,
                        netAmount,
                    }
                    : null;
            }
            if (result.items.length < count)
                return null;
        }
        throw new ServiceUnavailableException('The Razorpay settlement report is too large to reconcile in one request');
    }
    fetchSubscription(id) {
        if (!/^sub_[A-Za-z0-9]+$/.test(id))
            throw new BadRequestException('Invalid Razorpay subscription ID');
        return this.readGateway(`subscriptions/${id}`);
    }
    async hasPreviousRouteTransfer(paymentId) {
        if (!/^pay_[A-Za-z0-9]+$/.test(paymentId))
            throw new BadRequestException('Invalid Razorpay payment ID');
        const result = await this.readGateway(`payments/${paymentId}/transfers`);
        return result.items.length > 0;
    }
    getKeyId() {
        return this.config.get('RAZORPAY_KEY_ID') || '';
    }
    getKeySecret() {
        return this.config.get('RAZORPAY_KEY_SECRET') || '';
    }
    getWebhookSecret() {
        return this.config.get('RAZORPAY_WEBHOOK_SECRET') || '';
    }
    isLiveOrConfigured() {
        const keyId = this.getKeyId();
        const keySecret = this.getKeySecret();
        return Boolean(keyId &&
            keySecret &&
            !keyId.startsWith('rzp_test_xxxx') &&
            !keyId.startsWith('rzp_test_mock'));
    }
    getBasicAuthHeader() {
        const keyId = this.getKeyId();
        const keySecret = this.getKeySecret();
        return Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    }
    secureCompare(a, b) {
        if (!/^[a-fA-F0-9]{64}$/.test(a))
            return false;
        try {
            const bufA = Buffer.from(a, 'hex');
            const bufB = Buffer.from(b, 'hex');
            if (bufA.length !== bufB.length) {
                return false;
            }
            return timingSafeEqual(bufA, bufB);
        }
        catch {
            return false;
        }
    }
    verifyWebhookSignature(rawBody, signature) {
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
    async fetchRouteBankVerification(accountId, productId) {
        if (!/^acc_[A-Za-z0-9]+$/.test(accountId) ||
            !/^acc_prd_[A-Za-z0-9]+$/.test(productId))
            throw new BadRequestException('This account needs Route setup before verification can be checked');
        const product = await this.readGateway(`/v2/accounts/${accountId}/products/${productId}`);
        return this.isRouteBankVerified(product);
    }
    isRouteBankVerified(product) {
        return (product?.activation_status === 'activated' &&
            product.active_configuration?.settlement_accounts?.some((account) => account.method === 'bank_account' &&
                account.active === true &&
                account.bank_account?.is_default === true &&
                account.verification_status === 'verified') === true);
    }
    async cancelSubscription(subscriptionId, cancelAtCycleEnd = false) {
        if (this.isLiveOrConfigured()) {
            try {
                const response = await fetch(`https://api.razorpay.com/v1/subscriptions/${subscriptionId}/cancel`, {
                    method: 'POST',
                    signal: AbortSignal.timeout(12000),
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Basic ${this.getBasicAuthHeader()}`,
                    },
                    body: JSON.stringify({
                        cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
                    }),
                });
                if (!response.ok) {
                    this.logger.warn('Legacy subscription cancellation returned HTTP ' + response.status);
                    throw new Error(`Razorpay Cancel error: ${response.statusText}`);
                }
                const data = (await response.json());
                return data;
            }
            catch (err) {
                this.logger.error(`Failed to cancel subscription: ${err.message}`);
                throw err;
            }
        }
        throw new ServiceUnavailableException('Legacy gateway credentials are required to cancel this mandate');
    }
};
RazorpayAdapter = RazorpayAdapter_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], RazorpayAdapter);
export { RazorpayAdapter };
//# sourceMappingURL=razorpay.adapter.js.map