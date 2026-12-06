import { MandatesService } from '../application/mandates.service.js';
import { type CreateMandateDto, type QueryMandatesDto } from './dto/mandate.dto.js';
export declare class MandatesController {
    private readonly mandatesService;
    constructor(mandatesService: MandatesService);
    createMandate(dto: CreateMandateDto, orgId: string, userId: string): Promise<{
        notificationSent: boolean;
        notificationError: string | null;
        notificationMessageId: string | null;
        mandateId: string;
        subscriptionId: string | null;
        status: import("@prisma/client").$Enums.MandateStatus;
        shortUrl: string;
        rentAmountPaise: number;
        rentAmountRupees: number;
        billingDay: number;
        tenureMonths: number;
        nextChargeDate: Date | null;
        whatsappPayload: {
            to: string;
            message: string;
            template: string;
            templateParams: {
                tenant_name: string;
                property_name: string;
                unit_number: string;
                rent_amount: string;
                billing_day: string;
                auth_url: string;
            };
            authorizationUrl: string;
        };
    }>;
    listMandates(query: QueryMandatesDto, orgId: string): Promise<import("../../../common/pagination/index.js").PaginatedResponse<Omit<{
        property: {
            id: string;
            name: string;
        };
        tenant: {
            id: string;
            mobile: string;
            firstName: string;
            lastName: string | null;
        };
        unit: {
            id: string;
            roomNumber: string;
        } | null;
        cashfreePayments: {
            id: string;
            status: import("@prisma/client").$Enums.PaymentStatus;
            amount: number;
            cashfreeChargeDate: Date | null;
            cashfreeChargeSentAt: Date | null;
            capturedAt: Date | null;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.MandateStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        propertyId: string;
        rentAmount: number;
        bedId: string | null;
        collectionMode: import("@prisma/client").$Enums.MandateCollectionMode;
        tenantId: string;
        unitId: string | null;
        landlordPayoutAccountId: string | null;
        razorpayPlanId: string | null;
        razorpaySubscriptionId: string | null;
        cashfreeSubscriptionId: string | null;
        cashfreeInviteHash: string | null;
        cashfreeEndsAt: Date | null;
        cashfreeOwnerBasisPoints: number | null;
        razorpayCustomerId: string | null;
        razorpayTokenId: string | null;
        mandateChannel: import("@prisma/client").$Enums.MandateChannel;
        bankReference: string | null;
        billingDay: number;
        tenureMonths: number;
        totalCount: number;
        paidCount: number;
        shortUrl: string | null;
        failureReason: string | null;
        retryCount: number;
        startedAt: Date | null;
        gatewayStatusAt: Date | null;
        nextChargeDate: Date | null;
        cancellationRequestedAt: Date | null;
        cancelledAt: Date | null;
    }, "cashfreeInviteHash" | "razorpayTokenId"> & {
        shortUrl: string | null;
        authorizationExpiresAt: Date | null;
    }>>;
    getMandate(id: string, orgId: string): Promise<Omit<{
        property: {
            id: string;
            name: string;
        };
        landlordPayoutAccount: {
            id: string;
            businessName: string;
            razorpayAccountId: string;
            beneficiaryName: string;
        } | null;
        tenant: {
            id: string;
            email: string | null;
            mobile: string;
            firstName: string;
            lastName: string | null;
        };
        unit: {
            id: string;
            roomNumber: string;
        } | null;
        cashfreePayments: {
            id: string;
            status: import("@prisma/client").$Enums.PaymentStatus;
            amount: number;
            cashfreeChargeDate: Date | null;
            cashfreeChargeSentAt: Date | null;
            capturedAt: Date | null;
        }[];
        invoices: {
            id: string;
            status: import("@prisma/client").$Enums.RentInvoiceStatus;
            createdAt: Date;
            updatedAt: Date;
            organizationId: string;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            propertyId: string;
            amount: number;
            billingMonth: number;
            billingYear: number;
            dueDate: Date;
            tenantId: string;
            unitId: string | null;
            failureReason: string | null;
            retryCount: number;
            billingRecordId: string | null;
            razorpayOrderId: string | null;
            razorpayPaymentId: string | null;
            invoiceNumber: string;
            platformFee: number;
            transferAmount: number;
            collectionType: import("@prisma/client").$Enums.RentCollectionType;
            paidAt: Date | null;
            razorpayTransferId: string | null;
            fallbackPaymentUrl: string | null;
            mandateId: string | null;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.MandateStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        propertyId: string;
        rentAmount: number;
        bedId: string | null;
        collectionMode: import("@prisma/client").$Enums.MandateCollectionMode;
        tenantId: string;
        unitId: string | null;
        landlordPayoutAccountId: string | null;
        razorpayPlanId: string | null;
        razorpaySubscriptionId: string | null;
        cashfreeSubscriptionId: string | null;
        cashfreeInviteHash: string | null;
        cashfreeEndsAt: Date | null;
        cashfreeOwnerBasisPoints: number | null;
        razorpayCustomerId: string | null;
        razorpayTokenId: string | null;
        mandateChannel: import("@prisma/client").$Enums.MandateChannel;
        bankReference: string | null;
        billingDay: number;
        tenureMonths: number;
        totalCount: number;
        paidCount: number;
        shortUrl: string | null;
        failureReason: string | null;
        retryCount: number;
        startedAt: Date | null;
        gatewayStatusAt: Date | null;
        nextChargeDate: Date | null;
        cancellationRequestedAt: Date | null;
        cancelledAt: Date | null;
    }, "cashfreeInviteHash" | "razorpayTokenId"> & {
        shortUrl: string | null;
        authorizationExpiresAt: Date | null;
    }>;
    resendInvite(id: string, orgId: string, userId: string): Promise<{
        notificationSent: boolean;
        notificationError: string | null;
        notificationMessageId: string | null;
    }>;
    cancelMandate(id: string, orgId: string, userId: string): Promise<Omit<{
        id: string;
        status: import("@prisma/client").$Enums.MandateStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        propertyId: string;
        rentAmount: number;
        bedId: string | null;
        collectionMode: import("@prisma/client").$Enums.MandateCollectionMode;
        tenantId: string;
        unitId: string | null;
        landlordPayoutAccountId: string | null;
        razorpayPlanId: string | null;
        razorpaySubscriptionId: string | null;
        cashfreeSubscriptionId: string | null;
        cashfreeInviteHash: string | null;
        cashfreeEndsAt: Date | null;
        cashfreeOwnerBasisPoints: number | null;
        razorpayCustomerId: string | null;
        razorpayTokenId: string | null;
        mandateChannel: import("@prisma/client").$Enums.MandateChannel;
        bankReference: string | null;
        billingDay: number;
        tenureMonths: number;
        totalCount: number;
        paidCount: number;
        shortUrl: string | null;
        failureReason: string | null;
        retryCount: number;
        startedAt: Date | null;
        gatewayStatusAt: Date | null;
        nextChargeDate: Date | null;
        cancellationRequestedAt: Date | null;
        cancelledAt: Date | null;
    }, "cashfreeInviteHash" | "razorpayTokenId"> & {
        shortUrl: string | null;
        authorizationExpiresAt: Date | null;
    }>;
    refreshMandate(id: string, orgId: string): Promise<Omit<{
        property: {
            id: string;
            name: string;
        };
        landlordPayoutAccount: {
            id: string;
            businessName: string;
            razorpayAccountId: string;
            beneficiaryName: string;
        } | null;
        tenant: {
            id: string;
            email: string | null;
            mobile: string;
            firstName: string;
            lastName: string | null;
        };
        unit: {
            id: string;
            roomNumber: string;
        } | null;
        cashfreePayments: {
            id: string;
            status: import("@prisma/client").$Enums.PaymentStatus;
            amount: number;
            cashfreeChargeDate: Date | null;
            cashfreeChargeSentAt: Date | null;
            capturedAt: Date | null;
        }[];
        invoices: {
            id: string;
            status: import("@prisma/client").$Enums.RentInvoiceStatus;
            createdAt: Date;
            updatedAt: Date;
            organizationId: string;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
            propertyId: string;
            amount: number;
            billingMonth: number;
            billingYear: number;
            dueDate: Date;
            tenantId: string;
            unitId: string | null;
            failureReason: string | null;
            retryCount: number;
            billingRecordId: string | null;
            razorpayOrderId: string | null;
            razorpayPaymentId: string | null;
            invoiceNumber: string;
            platformFee: number;
            transferAmount: number;
            collectionType: import("@prisma/client").$Enums.RentCollectionType;
            paidAt: Date | null;
            razorpayTransferId: string | null;
            fallbackPaymentUrl: string | null;
            mandateId: string | null;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.MandateStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        propertyId: string;
        rentAmount: number;
        bedId: string | null;
        collectionMode: import("@prisma/client").$Enums.MandateCollectionMode;
        tenantId: string;
        unitId: string | null;
        landlordPayoutAccountId: string | null;
        razorpayPlanId: string | null;
        razorpaySubscriptionId: string | null;
        cashfreeSubscriptionId: string | null;
        cashfreeInviteHash: string | null;
        cashfreeEndsAt: Date | null;
        cashfreeOwnerBasisPoints: number | null;
        razorpayCustomerId: string | null;
        razorpayTokenId: string | null;
        mandateChannel: import("@prisma/client").$Enums.MandateChannel;
        bankReference: string | null;
        billingDay: number;
        tenureMonths: number;
        totalCount: number;
        paidCount: number;
        shortUrl: string | null;
        failureReason: string | null;
        retryCount: number;
        startedAt: Date | null;
        gatewayStatusAt: Date | null;
        nextChargeDate: Date | null;
        cancellationRequestedAt: Date | null;
        cancelledAt: Date | null;
    }, "cashfreeInviteHash" | "razorpayTokenId"> & {
        shortUrl: string | null;
        authorizationExpiresAt: Date | null;
    }>;
}
