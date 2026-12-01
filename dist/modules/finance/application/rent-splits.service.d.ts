import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { type RentCommissionPolicy } from '../domain/rent-commission.js';
import { CashfreeAdapter } from '../infrastructure/cashfree.adapter.js';
import type { CashfreeVendorDto } from '../api/dto/payout.dto.js';
import { BankAccountCipher } from '../infrastructure/bank-account-cipher.js';
export declare const GLOBAL_RENT_COMMISSION = "global";
export declare class RentSplitsService {
    private readonly prisma;
    private readonly cashfree;
    private readonly bankCipher;
    constructor(prisma: PrismaService, cashfree: CashfreeAdapter, bankCipher: BankAccountCipher);
    commission(orgId?: string, db?: Prisma.TransactionClient): Promise<{
        type: import("@prisma/client").$Enums.RentCommissionType;
        value: number;
        updatedAt: Date;
        scope: string;
    } | null>;
    saveCommission(scope: string, policy: RentCommissionPolicy | null, actor: string): Promise<{
        type: import("@prisma/client").$Enums.RentCommissionType;
        value: number;
        updatedAt: Date;
        scope: string;
    } | null>;
    quote(db: Prisma.TransactionClient, orgId: string, propertyId: string, amount: number): Promise<{
        commissionAmount: number;
        ownerAmount: number;
        payoutAccountId: string;
        vendorId: string;
        commissionType: import("@prisma/client").$Enums.RentCommissionType;
        commissionValue: number;
    }>;
    onboard(id: string, orgId: string, actor: string, kyc: CashfreeVendorDto): Promise<{
        id: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
    }>;
    refresh(id: string, orgId: string, actor: string): Promise<{
        id: string;
        cashfreeVendorId: string | null;
        cashfreeVendorStatus: string | null;
    }>;
    private saveVendorStatus;
}
