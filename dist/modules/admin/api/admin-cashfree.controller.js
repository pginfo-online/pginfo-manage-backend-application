var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { MandatesService } from '../../finance/application/mandates.service.js';
import { CashfreeRentService } from '../../finance/application/cashfree-rent.service.js';
import { GLOBAL_RENT_COMMISSION, RentSplitsService, } from '../../finance/application/rent-splits.service.js';
import { rentCommissionSchema, } from '../../finance/domain/rent-commission.js';
import { CurrentPlatformAdmin, PlatformAdminGuard, RequirePlatformPermissions, } from '../authorization/admin-authorization.js';
const paging = z.object({
    organizationId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});
const refundSchema = z.object({
    idempotencyKey: z.string().uuid(),
    amount: z.number().int().positive().max(2147483647),
    reason: z.string().trim().min(8).max(240),
});
let AdminCashfreeController = class AdminCashfreeController {
    prisma;
    splits;
    rent;
    mandates;
    constructor(prisma, splits, rent, mandates) {
        this.prisma = prisma;
        this.splits = splits;
        this.rent = rent;
        this.mandates = mandates;
    }
    collections(query) {
        return this.rent.report(query);
    }
    async reconcile(id, actor) {
        await this.rent.reconcilePayment(id);
        await this.prisma.auditLog.create({
            data: {
                userId: actor.userId,
                action: 'cashfree.payment.reconciled',
                entityType: 'Payment',
                entityId: id,
            },
        });
        return { reconciled: true };
    }
    applyCapture(id, input, actor) {
        return this.rent.applyDisputedCapture(id, actor.userId, input.reason);
    }
    cancelLink(id, actor) {
        return this.rent.cancelLink(id, actor.userId);
    }
    async listMandates(query) {
        const where = {
            cashfreeSubscriptionId: { not: null },
            organizationId: query.organizationId,
        };
        const [data, count] = await this.prisma.$transaction([
            this.prisma.tenantMandate.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                select: {
                    id: true,
                    status: true,
                    cashfreeSubscriptionId: true,
                    rentAmount: true,
                    billingDay: true,
                    nextChargeDate: true,
                    failureReason: true,
                    paidCount: true,
                    tenant: { select: { firstName: true } },
                    property: { select: { name: true } },
                },
            }),
            this.prisma.tenantMandate.count({ where }),
        ]);
        return buildOffsetResponse(data, count, query.page, query.limit);
    }
    async cancelMandate(id, actor) {
        const mandate = await this.prisma.tenantMandate.findFirstOrThrow({
            where: { id, cashfreeSubscriptionId: { not: null } },
            select: { organizationId: true },
        });
        const row = await this.mandates.cancelMandate(id, mandate.organizationId, actor.userId);
        return { status: row.status };
    }
    refund(id, input, actor) {
        return this.rent.refund(id, input, actor.userId);
    }
    async commissions(query) {
        const [scope, global] = await Promise.all([
            query.organizationId
                ? this.prisma.rentCommission.findUnique({
                    where: { scope: query.organizationId },
                })
                : null,
            this.splits.commission(),
        ]);
        return { override: scope, global };
    }
    globalRule(policy, actor) {
        return this.splits.saveCommission(GLOBAL_RENT_COMMISSION, policy, actor.userId);
    }
    ownerRule(organizationId, body, actor) {
        return this.splits.saveCommission(organizationId, body.policy, actor.userId);
    }
    async vendors(query) {
        const where = { organizationId: query.organizationId };
        const [data, count] = await this.prisma.$transaction([
            this.prisma.landlordPayoutAccount.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                select: {
                    id: true,
                    organizationId: true,
                    businessName: true,
                    accountNumberMasked: true,
                    cashfreeVendorId: true,
                    cashfreeVendorStatus: true,
                    organization: { select: { name: true } },
                    property: { select: { name: true } },
                },
            }),
            this.prisma.landlordPayoutAccount.count({ where }),
        ]);
        return buildOffsetResponse(data, count, query.page, query.limit);
    }
    async refresh(id, actor) {
        const bank = await this.prisma.landlordPayoutAccount.findUniqueOrThrow({
            where: { id },
            select: { organizationId: true },
        });
        return this.splits.refresh(id, bank.organizationId, actor.userId);
    }
    async webhooks(query) {
        const where = { eventId: { startsWith: 'cashfree:' } };
        const [data, count] = await this.prisma.$transaction([
            this.prisma.webhookEvent.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (query.page - 1) * query.limit,
                take: query.limit,
            }),
            this.prisma.webhookEvent.count({ where }),
        ]);
        return buildOffsetResponse(data, count, query.page, query.limit);
    }
};
__decorate([
    Get('collections'),
    RequirePlatformPermissions('finance.read'),
    __param(0, Query(new ZodValidationPipe(paging))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "collections", null);
__decorate([
    Post('collections/:id/reconcile'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "reconcile", null);
__decorate([
    Post('collections/:id/apply-to-dues'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(z.object({ reason: z.string().trim().min(8).max(240) })))),
    __param(2, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "applyCapture", null);
__decorate([
    Post('collections/:id/cancel-link'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "cancelLink", null);
__decorate([
    Get('mandates'),
    RequirePlatformPermissions('finance.read'),
    __param(0, Query(new ZodValidationPipe(paging))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "listMandates", null);
__decorate([
    Post('mandates/:id/cancel'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "cancelMandate", null);
__decorate([
    Post('collections/:id/refunds'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(refundSchema))),
    __param(2, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "refund", null);
__decorate([
    Get('commissions'),
    RequirePlatformPermissions('finance.read'),
    __param(0, Query(new ZodValidationPipe(paging))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "commissions", null);
__decorate([
    Patch('commissions/global'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Body(new ZodValidationPipe(rentCommissionSchema))),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "globalRule", null);
__decorate([
    Patch('commissions/:organizationId'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('organizationId', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(z.object({ policy: rentCommissionSchema.nullable() })))),
    __param(2, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminCashfreeController.prototype, "ownerRule", null);
__decorate([
    Get('vendors'),
    RequirePlatformPermissions('finance.read'),
    __param(0, Query(new ZodValidationPipe(paging))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "vendors", null);
__decorate([
    Post('vendors/:id/refresh'),
    RequirePlatformPermissions('finance.review'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "refresh", null);
__decorate([
    Get('webhooks'),
    RequirePlatformPermissions('finance.read'),
    __param(0, Query(new ZodValidationPipe(paging))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0]),
    __metadata("design:returntype", Promise)
], AdminCashfreeController.prototype, "webhooks", null);
AdminCashfreeController = __decorate([
    Controller('admin/finance/cashfree'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    __metadata("design:paramtypes", [PrismaService,
        RentSplitsService,
        CashfreeRentService,
        MandatesService])
], AdminCashfreeController);
export { AdminCashfreeController };
//# sourceMappingURL=admin-cashfree.controller.js.map