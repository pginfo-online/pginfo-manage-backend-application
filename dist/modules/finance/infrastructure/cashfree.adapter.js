var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, BadGatewayException, ServiceUnavailableException, UnprocessableEntityException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
export class CashfreeApiError extends BadGatewayException {
    providerStatus;
    vendorMissing;
    providerCode;
    constructor(providerStatus, vendorMissing = false, providerCode) {
        super('Cashfree declined the request (HTTP ' + providerStatus + ')');
        this.providerStatus = providerStatus;
        this.vendorMissing = vendorMissing;
        this.providerCode = providerCode;
    }
}
let CashfreeAdapter = class CashfreeAdapter {
    config;
    constructor(config) {
        this.config = config;
    }
    isConfigured() {
        return Boolean(this.config.get('CASHFREE_KEY_ID') &&
            this.config.get('CASHFREE_KEY_SECRET') &&
            this.config.get('CASHFREE_ENVIRONMENT'));
    }
    isLinkConfigured() {
        return (this.isConfigured() && Boolean(this.config.get('CASHFREE_WEBHOOK_URL')));
    }
    verifyWebhook(raw, timestamp, signature) {
        const secret = this.config.get('CASHFREE_KEY_SECRET');
        if (!this.isConfigured() || !/^\d{13}$/.test(timestamp))
            return false;
        const expected = createHmac('sha256', secret)
            .update(timestamp)
            .update(raw)
            .digest();
        const provided = Buffer.from(signature, 'base64');
        return (provided.length === expected.length &&
            provided.toString('base64') === signature &&
            timingSafeEqual(provided, expected));
    }
    async request(path, options = {}) {
        if (!this.isConfigured())
            throw new ServiceUnavailableException('Cashfree payment collection is not configured');
        const base = this.config.get('CASHFREE_ENVIRONMENT') === 'production'
            ? 'https://api.cashfree.com/pg'
            : 'https://sandbox.cashfree.com/pg';
        const vendorRequestId = path.startsWith('/easy-split/vendors')
            ? randomUUID()
            : undefined;
        let response;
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
                body: options.body === undefined ? undefined : JSON.stringify(options.body),
            });
        }
        catch {
            throw new BadGatewayException('Cashfree did not respond');
        }
        if (!response.ok) {
            const error = await response
                .json()
                .catch(() => null);
            const providerCode = typeof error?.code === 'string' &&
                /^[a-zA-Z0-9_.-]{1,100}$/.test(error.code)
                ? error.code
                : undefined;
            if (vendorRequestId && [400, 422].includes(response.status)) {
                const message = typeof error?.message === 'string' ? error.message.trim() : '';
                if (path === '/easy-split/vendors') {
                    throw this.vendorOnboardingError(providerCode, message, vendorRequestId);
                }
                throw new CashfreeApiError(response.status, /^vendor does not exist[.!]?$/i.test(message), providerCode);
            }
            throw new CashfreeApiError(response.status, false, providerCode);
        }
        try {
            return (await response.json());
        }
        catch {
            throw new BadGatewayException('Cashfree returned an invalid response');
        }
    }
    vendorOnboardingError(code, message, requestId) {
        const reference = ' Cashfree request ID ' + requestId + '.';
        if (code === 'kyc_details.business_type_missing' ||
            code === 'kyc_details.business_type_invalid' ||
            /^\[?(?:kyc_details\.)?business[_ ]type\b/i.test(message)) {
            return new UnprocessableEntityException('Cashfree requires a valid line of business. For PG rent, select Real Estate, Housing, Rentals.' +
                reference);
        }
        if (code === 'kyc_details.pan_missing' ||
            /^\[?(?:invalid PAN|please enter valid PAN|kyc_details\.pan:)/i.test(message)) {
            return new UnprocessableEntityException('Cashfree could not verify the PAN. Check the vendor’s registered PAN.' +
                reference);
        }
        if (/^\[?(?:invalid GST|please enter valid GST|kyc_details\.gst:)/i.test(message)) {
            return new UnprocessableEntityException('Cashfree rejected the GSTIN. Use the GSTIN registered to the vendor’s PAN.' +
                reference);
        }
        if (code === 'name_missing' ||
            /^\[?(?:invalid name|invalid account holder name)/i.test(message)) {
            return new UnprocessableEntityException('Cashfree rejected the vendor name or account holder name. Check the names in Bank.' +
                reference);
        }
        if (code === 'email_invalid' ||
            code === 'email_missing' ||
            /^\[?(?:invalid phone number|enter valid phone number)/i.test(message)) {
            return new UnprocessableEntityException('Cashfree rejected the vendor’s contact details. Check the email and mobile number in Bank.' +
                reference);
        }
        return new BadGatewayException('Cashfree rejected the vendor onboarding request.' + reference);
    }
    createLink(input) {
        const notify = this.config.get('CASHFREE_WEBHOOK_URL');
        if (!notify)
            throw new ServiceUnavailableException('Cashfree payment webhook URL is not configured');
        return this.request('/links', {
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
    createOrder(input) {
        return this.request('/orders', {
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
    getOrder(id) {
        return this.request('/orders/' + encodeURIComponent(id));
    }
    terminateOrder(id) {
        return this.request('/orders/' + encodeURIComponent(id), {
            method: 'PATCH',
            body: { order_status: 'TERMINATED' },
        });
    }
    getLink(id) {
        return this.request('/links/' + encodeURIComponent(id));
    }
    getLinkOrders(id) {
        return this.request('/links/' + encodeURIComponent(id) + '/orders?status=PAID');
    }
    getPayments(orderId) {
        return this.request('/orders/' + encodeURIComponent(orderId) + '/payments');
    }
    getVendorOrder(orderId) {
        return this.request('/easy-split/orders/' + encodeURIComponent(orderId));
    }
    getVendorSettlementEntries(settlementId) {
        return this.request('/recon/vendor', {
            body: {
                pagination: { limit: 100 },
                filters: { settlement_id: settlementId },
            },
        });
    }
    getVendor(vendorId) {
        return this.request('/easy-split/vendors/' + encodeURIComponent(vendorId));
    }
    createVendor(accountId, body) {
        const uuid = createHmac('sha256', this.config.get('CASHFREE_KEY_SECRET'))
            .update('pginfo:cashfree:vendor:' + accountId + ':')
            .update(JSON.stringify(body))
            .digest()
            .subarray(0, 16);
        uuid[6] = (uuid[6] & 0x0f) | 0x40;
        uuid[8] = (uuid[8] & 0x3f) | 0x80;
        const hex = uuid.toString('hex');
        const key = [
            hex.slice(0, 8),
            hex.slice(8, 12),
            hex.slice(12, 16),
            hex.slice(16, 20),
            hex.slice(20),
        ].join('-');
        return this.request('/easy-split/vendors', { key, body });
    }
    getRefunds(orderId) {
        return this.request('/orders/' + encodeURIComponent(orderId) + '/refunds');
    }
    createRefund(orderId, id, amount, vendorId, ownerAmount) {
        return this.request('/orders/' + encodeURIComponent(orderId) + '/refunds', {
            key: id,
            body: {
                refund_id: id,
                refund_amount: amount / 100,
                refund_note: 'PGInfo rent refund',
                refund_splits: ownerAmount
                    ? [{ vendor_id: vendorId, amount: ownerAmount / 100 }]
                    : [],
            },
        });
    }
};
CashfreeAdapter = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], CashfreeAdapter);
export { CashfreeAdapter };
export function cashfreePaise(value) {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
    if (!match)
        throw new BadGatewayException('Cashfree returned an invalid amount');
    const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
    if (!Number.isSafeInteger(amount) || amount > 2147483647)
        throw new BadGatewayException('Cashfree returned an out-of-range amount');
    return amount;
}
//# sourceMappingURL=cashfree.adapter.js.map