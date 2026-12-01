var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { calculateRentSplit, } from '../domain/rent-commission.js';
import { CashfreeAdapter, CashfreeApiError, } from '../infrastructure/cashfree.adapter.js';
import { BankAccountCipher } from '../infrastructure/bank-account-cipher.js';
export const GLOBAL_RENT_COMMISSION = 'global';
let RentSplitsService = class RentSplitsService {
    prisma;
    cashfree;
    bankCipher;
    constructor(prisma, cashfree, bankCipher) {
        this.prisma = prisma;
        this.cashfree = cashfree;
        this.bankCipher = bankCipher;
    }
    async commission(orgId, db = this.prisma) {
        const rules = await db.rentCommission.findMany({
            where: {
                scope: {
                    in: orgId
                        ? [orgId, GLOBAL_RENT_COMMISSION]
                        : [GLOBAL_RENT_COMMISSION],
                },
            },
        });
        return (rules.find((row) => row.scope === orgId) ??
            rules.find((row) => row.scope === GLOBAL_RENT_COMMISSION) ??
            null);
    }
    async saveCommission(scope, policy, actor) {
        const orgId = scope === GLOBAL_RENT_COMMISSION ? null : scope;
        return this.prisma.$transaction(async (tx) => {
            if (orgId &&
                !(await tx.organization.findUnique({
                    where: { id: orgId },
                    select: { id: true },
                })))
                throw new NotFoundException('Organization not found');
            const prior = await tx.rentCommission.findUnique({ where: { scope } });
            const updated = policy
                ? await tx.rentCommission.upsert({
                    where: { scope },
                    create: { scope, ...policy },
                    update: policy,
                })
                : await tx.rentCommission
                    .deleteMany({ where: { scope } })
                    .then(() => null);
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId: actor,
                    entityType: 'RentCommission',
                    entityId: scope,
                    action: 'cashfree.commission.updated',
                    metadata: {
                        prior: prior && { type: prior.type, value: prior.value },
                        updated: policy,
                    },
                },
            });
            return updated;
        }, { isolationLevel: 'Serializable' });
    }
    async quote(db, orgId, propertyId, amount) {
        const account = await db.landlordPayoutAccount.findFirst({
            where: {
                organizationId: orgId,
                OR: [{ propertyId }, { propertyId: null }],
                cashfreeVendorId: { not: null },
                cashfreeVendorStatus: 'ACTIVE',
                status: { notIn: ['SUSPENDED', 'REJECTED'] },
            },
            orderBy: [
                { propertyId: { sort: 'desc', nulls: 'last' } },
                { createdAt: 'desc' },
                { id: 'desc' },
            ],
            select: { id: true, cashfreeVendorId: true },
        });
        if (!account?.cashfreeVendorId)
            throw new ConflictException('An active Cashfree settlement account is required. Complete onboarding in Bank.');
        const policy = await this.commission(orgId, db);
        if (!policy)
            throw new ConflictException('A platform administrator must configure the rent commission');
        return {
            payoutAccountId: account.id,
            vendorId: account.cashfreeVendorId,
            commissionType: policy.type,
            commissionValue: policy.value,
            ...calculateRentSplit(amount, policy),
        };
    }
    async onboard(id, orgId, actor, kyc) {
        const account = await this.prisma.landlordPayoutAccount.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!account)
            throw new NotFoundException('Bank account not found');
        if (!account.accountNumberEncrypted ||
            ['SUSPENDED', 'REJECTED'].includes(account.status))
            throw new ConflictException('Submit current bank details before Cashfree onboarding');
        if (account.cashfreeVendorId)
            return this.refresh(id, orgId, actor);
        const vendorId = 'pg_' + id.replaceAll('-', '');
        const fetchOrCreate = async () => {
            try {
                return await this.cashfree.getVendor(vendorId);
            }
            catch (error) {
                if (!(error instanceof CashfreeApiError) ||
                    (error.providerStatus !== 404 && !error.vendorMissing))
                    throw error;
            }
            return this.cashfree.createVendor(id, {
                vendor_id: vendorId,
                status: 'ACTIVE',
                name: kyc.account_type === 'INDIVIDUAL'
                    ? account.beneficiaryName
                    : account.businessName,
                email: account.email,
                phone: account.phone.slice(-10),
                verify_account: true,
                dashboard_access: false,
                bank: {
                    account_number: this.bankCipher.decrypt(account.accountNumberEncrypted, id),
                    account_holder: account.beneficiaryName,
                    ifsc: account.ifscCode,
                },
                kyc_details: kyc,
            });
        };
        const vendor = await fetchOrCreate();
        if (vendor.vendor_id !== vendorId || !vendor.status)
            throw new ConflictException('Cashfree did not return the expected vendor');
        return this.saveVendorStatus(id, orgId, actor, vendorId, vendor.status);
    }
    async refresh(id, orgId, actor) {
        const account = await this.prisma.landlordPayoutAccount.findFirst({
            where: { id, organizationId: orgId },
            select: { cashfreeVendorId: true },
        });
        if (!account)
            throw new NotFoundException('Bank account not found');
        if (!account.cashfreeVendorId)
            throw new ConflictException('Submit Cashfree onboarding first');
        const vendor = await this.cashfree.getVendor(account.cashfreeVendorId);
        if (vendor.vendor_id !== account.cashfreeVendorId || !vendor.status)
            throw new ConflictException('Cashfree did not return the expected vendor');
        return this.saveVendorStatus(id, orgId, actor, vendor.vendor_id, vendor.status);
    }
    saveVendorStatus(id, orgId, actor, vendorId, status) {
        return this.prisma.$transaction(async (tx) => {
            const row = await tx.landlordPayoutAccount.update({
                where: { id, organizationId: orgId },
                data: { cashfreeVendorId: vendorId, cashfreeVendorStatus: status },
                select: {
                    id: true,
                    cashfreeVendorId: true,
                    cashfreeVendorStatus: true,
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId: actor,
                    action: 'cashfree.vendor.synchronized',
                    entityType: 'LandlordPayoutAccount',
                    entityId: id,
                    metadata: { status, vendorId },
                },
            });
            return row;
        });
    }
};
RentSplitsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        CashfreeAdapter,
        BankAccountCipher])
], RentSplitsService);
export { RentSplitsService };
//# sourceMappingURL=rent-splits.service.js.map