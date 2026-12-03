import { RentSplitsService } from '../application/rent-splits.service.js';
import { CashfreeRentService } from '../application/cashfree-rent.service.js';
import { PayoutsService } from '../application/payouts.service.js';
import { type CashfreeVendorDto, type OnboardOwnerDto, type QueryPayoutAccountsDto } from './dto/payout.dto.js';
export declare class PayoutsController {
    private readonly payoutsService;
    private readonly rentSplits;
    private readonly rent;
    constructor(payoutsService: PayoutsService, rentSplits: RentSplitsService, rent: CashfreeRentService);
    onboardCashfree(id: string, dto: CashfreeVendorDto, orgId: string, userId: string): Promise<{
        id: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
    }>;
    refreshCashfree(id: string, orgId: string, userId: string): Promise<{
        id: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
    }>;
    commission(orgId: string): Promise<{
        policy: {
            type: import("@prisma/client").$Enums.RentCommissionType;
            value: number;
        } | null;
    }>;
    collections(orgId: string, page: number): Promise<{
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
    onboardOwner(dto: OnboardOwnerDto, orgId: string, userId: string): Promise<{
        id: string;
        businessName: string;
        beneficiaryName: string;
        accountNumberMasked: string;
        ifscCode: string;
        status: import("@prisma/client").$Enums.PayoutAccountStatus;
        kycStatus: import("@prisma/client").$Enums.KycStatus;
        businessType: string;
        cashfreeVendorId: string | null;
        alreadyExisted: boolean;
    }>;
    refreshVerification(id: string, orgId: string): Promise<{
        verified: boolean;
    }>;
    listAccounts(query: QueryPayoutAccountsDto, orgId: string): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        user: {
            id: string;
            email: string | null;
            firstName: string;
            lastName: string | null;
        };
        property: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import("@prisma/client").$Enums.PayoutAccountStatus;
        email: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        phone: string;
        propertyId: string | null;
        kycStatus: import("@prisma/client").$Enums.KycStatus;
        businessName: string;
        businessType: string;
        ifscCode: string;
        razorpayAccountId: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
        accountNumberMasked: string;
        beneficiaryName: string;
    }>>;
    getActiveAccount(propertyId: string | undefined, orgId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.PayoutAccountStatus;
        email: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        phone: string;
        propertyId: string | null;
        kycStatus: import("@prisma/client").$Enums.KycStatus;
        businessName: string;
        businessType: string;
        ifscCode: string;
        razorpayAccountId: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
        accountNumberMasked: string;
        beneficiaryName: string;
    }>;
}
