import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/index.js';
export declare class RazorpayAdapter {
    private readonly config;
    private readonly logger;
    constructor(config: ConfigService<EnvConfig, true>);
    fetchPayment(id: string): Promise<{
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
        amount_refunded?: number;
    }>;
    private readGateway;
    findPaymentSettlement(paymentId: string, amount: number, date: string): Promise<{
        providerId: string;
        bankReference: string;
        netAmount: number;
    } | null>;
    fetchSubscription(id: string): Promise<{
        id: string;
        status: string;
    }>;
    hasPreviousRouteTransfer(paymentId: string): Promise<boolean>;
    private getKeyId;
    private getKeySecret;
    private getWebhookSecret;
    private isLiveOrConfigured;
    private getBasicAuthHeader;
    private secureCompare;
    verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean;
    fetchRouteBankVerification(accountId: string, productId: string): Promise<boolean>;
    private isRouteBankVerified;
    cancelSubscription(subscriptionId: string, cancelAtCycleEnd?: boolean): Promise<{
        id: string;
        status: string;
    }>;
}
