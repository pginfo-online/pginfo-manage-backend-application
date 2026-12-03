import { z } from 'zod';
import { PrismaService } from '../../../platform/database/index.js';
import { MandatesService } from '../../finance/application/mandates.service.js';
import { CashfreeRentService } from '../../finance/application/cashfree-rent.service.js';
import { RentSplitsService } from '../../finance/application/rent-splits.service.js';
import { type RentCommissionPolicy } from '../../finance/domain/rent-commission.js';
import type { PlatformAdminContext } from '../domain/admin-permissions.js';
declare const paging: z.ZodObject<{
    organizationId: z.ZodOptional<z.ZodString>;
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    page: number;
    organizationId?: string | undefined;
}, {
    organizationId?: string | undefined;
    limit?: number | undefined;
    page?: number | undefined;
}>;
declare const refundSchema: z.ZodObject<{
    idempotencyKey: z.ZodString;
    amount: z.ZodNumber;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    amount: number;
    idempotencyKey: string;
    reason: string;
}, {
    amount: number;
    idempotencyKey: string;
    reason: string;
}>;
export declare class AdminCashfreeController {
    private readonly prisma;
    private readonly splits;
    private readonly rent;
    private readonly mandates;
    constructor(prisma: PrismaService, splits: RentSplitsService, rent: CashfreeRentService, mandates: MandatesService);
    collections(query: z.infer<typeof paging>): Promise<{
        summary: {
            payments: (import("@prisma/client").Prisma.PickEnumerable<import("@prisma/client").Prisma.PaymentGroupByOutputType, "status"[]> & {
                _count: number;
                _sum: {
                    amount: number | null;
                    gatewayRefundedAmount: number | null;
                };
            })[];
            splits: (import("@prisma/client").Prisma.PickEnumerable<import("@prisma/client").Prisma.CashfreeRentSplitGroupByOutputType, "status"[]> & {
                _count: number;
                _sum: {
                    commissionAmount: number | null;
                    ownerAmount: number | null;
                    settledAmount: number | null;
                };
            })[];
            refunds: (import("@prisma/client").Prisma.PickEnumerable<import("@prisma/client").Prisma.CashfreeRentRefundGroupByOutputType, "status"[]> & {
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
    reconcile(id: string, actor: PlatformAdminContext): Promise<{
        reconciled: boolean;
    }>;
    applyCapture(id: string, input: {
        reason: string;
    }, actor: PlatformAdminContext): Promise<{
        status: import("@prisma/client").$Enums.PaymentStatus;
    }>;
    cancelLink(id: string, actor: PlatformAdminContext): Promise<{
        cancelled: boolean;
        status: string;
    } | {
        cancelled: boolean;
        status?: undefined;
    }>;
    listMandates(query: z.infer<typeof paging>): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            name: string;
        };
        id: string;
        status: import("@prisma/client").$Enums.MandateStatus;
        rentAmount: number;
        cashfreeSubscriptionId: string | null;
        billingDay: number;
        paidCount: number;
        failureReason: string | null;
        nextChargeDate: Date | null;
        tenant: {
            firstName: string;
        };
    }>>;
    cancelMandate(id: string, actor: PlatformAdminContext): Promise<{
        status: import("@prisma/client").$Enums.MandateStatus;
    }>;
    refund(id: string, input: z.infer<typeof refundSchema>, actor: PlatformAdminContext): Promise<{
        id: string;
        status: string;
        createdAt: Date;
        amount: number;
        reason: string | null;
        paymentId: string;
        ownerAmount: number | null;
        providerId: string | null;
    }>;
    commissions(query: z.infer<typeof paging>): Promise<{
        override: {
            type: import("@prisma/client").$Enums.RentCommissionType;
            value: number;
            updatedAt: Date;
            scope: string;
        } | null;
        global: {
            type: import("@prisma/client").$Enums.RentCommissionType;
            value: number;
            updatedAt: Date;
            scope: string;
        } | null;
    }>;
    globalRule(policy: RentCommissionPolicy, actor: PlatformAdminContext): Promise<{
        type: import("@prisma/client").$Enums.RentCommissionType;
        value: number;
        updatedAt: Date;
        scope: string;
    } | null>;
    ownerRule(organizationId: string, body: {
        policy: RentCommissionPolicy | null;
    }, actor: PlatformAdminContext): Promise<{
        type: import("@prisma/client").$Enums.RentCommissionType;
        value: number;
        updatedAt: Date;
        scope: string;
    } | null>;
    vendors(query: z.infer<typeof paging>): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        organization: {
            name: string;
        };
        property: {
            name: string;
        } | null;
        id: string;
        organizationId: string;
        businessName: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
        accountNumberMasked: string;
    }>>;
    refresh(id: string, actor: PlatformAdminContext): Promise<{
        id: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
    }>;
    webhooks(query: z.infer<typeof paging>): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        error: string | null;
        id: string;
        status: string;
        createdAt: Date;
        eventId: string;
        eventType: string;
        payload: import("@prisma/client/runtime/library").JsonValue;
        processedAt: Date;
    }>>;
}
export {};
