import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/index.js';
export type CashfreeId = string | number;
export interface CashfreeLink {
    link_id: string;
    link_url: string;
    link_status: string;
    link_currency: string;
    link_amount: number;
    link_qrcode?: string;
    order_splits?: {
        vendor_id: string;
        amount?: number;
    }[];
}
export interface CashfreeOrder {
    order_id: string;
    order_currency: string;
    order_amount: number;
    order_status: string;
    payment_session_id?: string;
    order_splits?: {
        vendor_id: string;
        amount?: number;
    }[];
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
    refund_splits?: {
        vendor_id: string;
        amount: number;
    }[];
}
export interface CashfreeVendor {
    vendor_id: string;
    status: string;
}
export interface CashfreeVendorOrder {
    settlement?: {
        cf_payment_id: CashfreeId;
        order_currency: string;
    };
    vendors?: {
        vendor_id: string;
        settlement_id?: CashfreeId | null;
        settlement_amount: number;
    }[];
}
export declare class CashfreeApiError extends BadGatewayException {
    readonly providerStatus: number;
    readonly vendorMissing: boolean;
    readonly providerCode?: string | undefined;
    constructor(providerStatus: number, vendorMissing?: boolean, providerCode?: string | undefined);
}
export declare class CashfreeAdapter {
    private readonly config;
    constructor(config: ConfigService<EnvConfig, true>);
    isConfigured(): boolean;
    isLinkConfigured(): boolean;
    verifyWebhook(raw: Buffer, timestamp: string, signature: string): boolean;
    request<T>(path: string, options?: {
        body?: object;
        key?: string;
        method?: 'POST' | 'PUT' | 'PATCH';
    }): Promise<T>;
    private vendorOnboardingError;
    createLink(input: {
        id: string;
        amount: number;
        ownerAmount: number;
        vendorId: string;
        name: string;
        phone: string;
        email?: string | null;
        expiresAt: Date;
    }): Promise<CashfreeLink>;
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
    }): Promise<CashfreeOrder>;
    getOrder(id: string): Promise<CashfreeOrder>;
    terminateOrder(id: string): Promise<CashfreeOrder>;
    getLink(id: string): Promise<CashfreeLink>;
    getLinkOrders(id: string): Promise<{
        order_id: string;
        order_status: string;
    }[]>;
    getPayments(orderId: string): Promise<CashfreePayment[]>;
    getVendorOrder(orderId: string): Promise<CashfreeVendorOrder>;
    getVendorSettlementEntries(settlementId: number): Promise<{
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
    }>;
    getVendor(vendorId: string): Promise<CashfreeVendor>;
    createVendor(accountId: string, body: object): Promise<CashfreeVendor>;
    getRefunds(orderId: string): Promise<CashfreeRefund[]>;
    createRefund(orderId: string, id: string, amount: number, vendorId: string, ownerAmount: number): Promise<CashfreeRefund>;
}
export declare function cashfreePaise(value: number | string): number;
