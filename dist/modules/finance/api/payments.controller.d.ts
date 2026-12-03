import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { PaymentsService } from '../application/payments.service.js';
import { type RecordPaymentDto, type QueryPaymentsDto } from './dto/payment.dto.js';
export declare class PaymentsController {
    private readonly paymentsService;
    constructor(paymentsService: PaymentsService);
    recordPayment(dto: RecordPaymentDto, orgId: string, userId: string): Promise<{
        receiptNumber: string;
        paymentId: string;
        amountPaise: number;
        amountRupees: number;
        amountFormatted: string;
        mode: string;
        collectionDate: Date;
        reference: string | null;
        refundedAmountPaise: number;
        refundedAmountFormatted: string;
        allocations: {
            type: string;
            description: string | null;
            amountPaise: number;
            amountFormatted: string;
            duePaise: number | null;
            balancePaise: number | null;
        }[];
        resident: {
            id: string;
            name: string;
            mobile: string;
            property: string;
        };
        issuedAt: Date;
    }>;
    findAll(query: QueryPaymentsDto, orgId: string): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        collectionProperty: string;
        amountRupees: number;
        amountFormatted: string;
        netAmountPaise: number;
        resident: {
            property: {
                name: string;
            };
            room: {
                roomNumber: string;
            } | null;
            bed: {
                bedNumber: string;
            } | null;
            id: string;
            mobile: string;
            firstName: string;
            lastName: string | null;
            propertyId: string;
        };
        id: string;
        status: import("@prisma/client").$Enums.PaymentStatus;
        mode: import("@prisma/client").$Enums.PaymentMode;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        notes: string | null;
        version: number;
        residentId: string;
        amount: number;
        collectionDate: Date;
        billingRecordId: string | null;
        reference: string | null;
        proofUrl: string | null;
        paymentLinkId: string | null;
        paymentLinkUrl: string | null;
        paymentLinkExpiresAt: Date | null;
        cashfreeOrderId: string | null;
        cashfreeMandateId: string | null;
        cashfreeChargeDate: Date | null;
        cashfreeChargeSentAt: Date | null;
        cashfreeConfirmationAt: Date | null;
        cashfreePaymentId: string | null;
        gatewayQrId: string | null;
        capturedAt: Date | null;
        capturePropertyId: string | null;
        capturePlatformFee: number | null;
        gatewayRefundedAmount: number;
        razorpayOrderId: string | null;
        razorpayPaymentId: string | null;
        recordedBy: string | null;
    }>>;
    getReceiptPdf(id: string, orgId: string, response: Response): Promise<StreamableFile>;
    getReceipt(id: string, orgId: string): Promise<{
        recordedManually: boolean;
        billing: {
            timezone: string;
            address: string;
            manager: string | null;
            phone: string | null;
            unit: string | null;
            fixedRentPaise: number | null;
        };
        receiptNumber: string;
        paymentId: string;
        amountPaise: number;
        amountRupees: number;
        amountFormatted: string;
        mode: string;
        collectionDate: Date;
        reference: string | null;
        refundedAmountPaise: number;
        refundedAmountFormatted: string;
        allocations: {
            type: string;
            description: string | null;
            amountPaise: number;
            amountFormatted: string;
            duePaise: number | null;
            balancePaise: number | null;
        }[];
        resident: {
            id: string;
            name: string;
            mobile: string;
            property: string;
        };
        issuedAt: Date;
    }>;
}
