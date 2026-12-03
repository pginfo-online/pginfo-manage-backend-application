import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { CashfreeAdapter } from '../infrastructure/cashfree.adapter.js';
import { MoneyLinksService } from './money-links.service.js';
import { CashfreeAutopayService } from './cashfree-autopay.service.js';
import { RentNotificationsService } from './rent-notifications.service.js';
import { PaymentsService } from './payments.service.js';
export declare class CashfreeRentService {
    private readonly prisma;
    private readonly gateway;
    private readonly payments;
    private readonly notifications;
    private readonly autopay;
    private readonly links;
    private readonly logger;
    constructor(prisma: PrismaService, gateway: CashfreeAdapter, payments: PaymentsService, notifications: RentNotificationsService, autopay: CashfreeAutopayService, links: MoneyLinksService);
    handleWebhook(raw: Buffer, timestamp: string, signature: string): Promise<{
        received: boolean;
    }>;
    reconcileLink(id: string): Promise<void>;
    private reconcileOrder;
    private captureRentOrder;
    reconcilePayment(id: string): Promise<void>;
    private reconcileSettlement;
    private saveSettlement;
    reconcileRefunds(id: string): Promise<void>;
    private reconcileSubscriptionRefund;
    private applyRefunds;
    refund(id: string, input: {
        idempotencyKey: string;
        amount: number;
        reason: string;
    }, actor: string): Promise<{
        id: string;
        status: string;
        createdAt: Date;
        amount: number;
        reason: string | null;
        paymentId: string;
        ownerAmount: number | null;
        providerId: string | null;
    }>;
    applyDisputedCapture(id: string, reviewer: string, reason: string): Promise<{
        status: import("@prisma/client").$Enums.PaymentStatus;
    }>;
    cancelLink(id: string, actor: string): Promise<{
        cancelled: boolean;
        status: string;
    } | {
        cancelled: boolean;
        status?: undefined;
    }>;
    report(query: {
        organizationId?: string;
        page: number;
        limit: number;
    }): Promise<{
        summary: {
            payments: (Prisma.PickEnumerable<Prisma.PaymentGroupByOutputType, "status"[]> & {
                _count: number;
                _sum: {
                    amount: number | null;
                    gatewayRefundedAmount: number | null;
                };
            })[];
            splits: (Prisma.PickEnumerable<Prisma.CashfreeRentSplitGroupByOutputType, "status"[]> & {
                _count: number;
                _sum: {
                    commissionAmount: number | null;
                    ownerAmount: number | null;
                    settledAmount: number | null;
                };
            })[];
            refunds: (Prisma.PickEnumerable<Prisma.CashfreeRentRefundGroupByOutputType, "status"[]> & {
                _count: number;
                _sum: {
                    amount: number | null;
                    ownerAmount: number | null;
                };
            })[];
            bankSettlements: {
                status: string;
                amount: number;
                count: number;
            }[];
        };
        data: {
            resident: {
                firstName: string;
            };
            id: string;
            status: import("@prisma/client").$Enums.PaymentStatus;
            createdAt: Date;
            organizationId: string;
            notes: string | null;
            amount: number;
            paymentLinkId: string | null;
            paymentLinkExpiresAt: Date | null;
            cashfreeOrderId: string | null;
            cashfreeMandateId: string | null;
            cashfreePaymentId: string | null;
            capturedAt: Date | null;
            gatewayRefundedAmount: number;
            cashfreeSplit: {
                status: import("@prisma/client").$Enums.RentSettlementStatus;
                paymentId: string;
                payoutAccountId: string;
                vendorId: string;
                commissionType: import("@prisma/client").$Enums.RentCommissionType;
                commissionValue: number;
                commissionAmount: number;
                ownerAmount: number;
                settlementId: string | null;
                settledAmount: number | null;
                reconciledAt: Date | null;
            } | null;
            cashfreeRefunds: {
                id: string;
                status: string;
                createdAt: Date;
                amount: number;
                ownerAmount: number | null;
            }[];
        }[];
        meta: {
            total: number;
            limit: number;
            hasMore: boolean;
            nextCursor?: string;
            page?: number;
            totalPages?: number;
        };
    }>;
    reconcileBatch(): Promise<void>;
}
