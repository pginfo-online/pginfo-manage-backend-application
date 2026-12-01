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
var MandatesService_1;
import { Injectable, Logger, Inject, Optional, ServiceUnavailableException, } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { RazorpayAdapter } from '../infrastructure/razorpay.adapter.js';
import { NotFoundError, ConflictError, } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { CashfreeAutopayService } from './cashfree-autopay.service.js';
import { Monetary } from '../domain/monetary.js';
import { buildAutopayInvite } from '../domain/autopay-invite.js';
import { WHATSAPP_ADAPTER, } from '../../communications/domain/notification.interfaces.js';
let MandatesService = MandatesService_1 = class MandatesService {
    prisma;
    razorpayAdapter;
    whatsappAdapter;
    cashfree;
    logger = new Logger(MandatesService_1.name);
    constructor(prisma, razorpayAdapter, whatsappAdapter, cashfree) {
        this.prisma = prisma;
        this.razorpayAdapter = razorpayAdapter;
        this.whatsappAdapter = whatsappAdapter;
        this.cashfree = cashfree;
    }
    async createMandate(dto, orgId, userId) {
        const { saved: mandate, tenant } = await this.cashfree.create(dto, orgId, userId);
        const authorizationUrl = mandate.shortUrl;
        const whatsappPayload = buildAutopayInvite(tenant, tenant.room?.roomNumber ?? 'N/A', mandate.rentAmount, mandate.billingDay, authorizationUrl);
        const notification = dto.sendWhatsAppNotification && tenant.sendWhatsappReminder
            ? await this.sendInvite(whatsappPayload)
            : {
                notificationSent: false,
                notificationError: null,
                notificationMessageId: null,
            };
        return {
            mandateId: mandate.id,
            subscriptionId: mandate.cashfreeSubscriptionId,
            status: mandate.status,
            shortUrl: authorizationUrl,
            rentAmountPaise: mandate.rentAmount,
            rentAmountRupees: Monetary.toRupees(mandate.rentAmount),
            billingDay: mandate.billingDay,
            tenureMonths: mandate.tenureMonths,
            nextChargeDate: mandate.nextChargeDate,
            whatsappPayload,
            ...notification,
        };
    }
    async resendInvite(id, orgId, userId) {
        const mandate = await this.prisma.tenantMandate.findFirst({
            where: { id, organizationId: orgId },
            include: {
                tenant: {
                    select: {
                        firstName: true,
                        mobile: true,
                        whatsappNumber: true,
                        sendWhatsappReminder: true,
                        status: true,
                        propertyId: true,
                    },
                },
                property: { select: { name: true } },
                unit: { select: { roomNumber: true } },
            },
        });
        if (!mandate)
            throw new NotFoundError('Tenant mandate', id);
        if (!['CREATED', 'PENDING'].includes(mandate.status) ||
            mandate.collectionMode !== 'AUTOPAY' ||
            !mandate.shortUrl ||
            (mandate.cashfreeSubscriptionId && !mandate.gatewayStatusAt) ||
            ['MOVED_OUT', 'ARCHIVED'].includes(mandate.tenant.status) ||
            mandate.tenant.propertyId !== mandate.propertyId) {
            throw new ConflictError('This mandate is no longer awaiting authorization');
        }
        const payload = buildAutopayInvite({ ...mandate.tenant, property: mandate.property }, mandate.unit?.roomNumber ?? 'N/A', mandate.rentAmount, mandate.billingDay, mandate.shortUrl);
        const result = mandate.tenant.sendWhatsappReminder === false
            ? {
                notificationSent: false,
                notificationError: 'This tenant has disabled WhatsApp reminders',
                notificationMessageId: null,
            }
            : await this.sendInvite(payload);
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                entityType: 'TenantMandate',
                entityId: id,
                action: 'rent.mandate_invite_resent',
                metadata: result,
            },
        });
        return result;
    }
    async sendInvite(payload) {
        try {
            const result = await this.whatsappAdapter?.send({
                to: payload.to,
                message: payload.message,
                templateName: payload.template,
                templateParams: payload.templateParams,
            });
            return {
                notificationSent: result?.success ?? false,
                notificationError: result?.success
                    ? null
                    : (result?.error ?? 'WhatsApp provider is unavailable'),
                notificationMessageId: result?.messageId ?? null,
            };
        }
        catch {
            this.logger.warn('Failed to send WhatsApp mandate invite');
            return {
                notificationSent: false,
                notificationError: 'WhatsApp provider request failed',
                notificationMessageId: null,
            };
        }
    }
    async getMandate(id, orgId) {
        const mandate = await this.prisma.tenantMandate.findFirst({
            where: { id, organizationId: orgId },
            include: {
                tenant: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        mobile: true,
                        email: true,
                    },
                },
                property: { select: { id: true, name: true } },
                unit: { select: { id: true, roomNumber: true } },
                landlordPayoutAccount: {
                    select: {
                        id: true,
                        razorpayAccountId: true,
                        businessName: true,
                        beneficiaryName: true,
                    },
                },
                invoices: {
                    orderBy: { createdAt: 'desc' },
                    take: 12,
                },
            },
        });
        if (!mandate) {
            throw new NotFoundError('TenantMandate', id);
        }
        return mandate;
    }
    async queryMandates(query, orgId) {
        const where = {
            organizationId: orgId,
            ...(query.tenantId ? { tenantId: query.tenantId } : {}),
            ...(query.propertyId ? { propertyId: query.propertyId } : {}),
            ...(query.unitId ? { unitId: query.unitId } : {}),
            ...(query.status ? { status: query.status } : {}),
            ...(query.collectionMode ? { collectionMode: query.collectionMode } : {}),
        };
        const offset = (query.page - 1) * query.limit;
        const [mandates, total] = await Promise.all([
            this.prisma.tenantMandate.findMany({
                where,
                skip: offset,
                take: query.limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    tenant: {
                        select: { id: true, firstName: true, lastName: true, mobile: true },
                    },
                    property: { select: { id: true, name: true } },
                    unit: { select: { id: true, roomNumber: true } },
                },
            }),
            this.prisma.tenantMandate.count({ where }),
        ]);
        return buildOffsetResponse(mandates, total, query.page, query.limit);
    }
    async cancelMandate(id, orgId, userId) {
        const mandate = await this.prisma.tenantMandate.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!mandate) {
            throw new NotFoundError('TenantMandate', id);
        }
        if (mandate.status === 'REVOKED')
            return mandate;
        if (['COMPLETED', 'EXPIRED'].includes(mandate.status))
            throw new ConflictError('This mandate has already ended');
        if (mandate.cashfreeSubscriptionId) {
            await this.cashfree.cancel(mandate);
        }
        else if (mandate.razorpaySubscriptionId) {
            const gateway = await this.razorpayAdapter
                .cancelSubscription(mandate.razorpaySubscriptionId, false)
                .catch(() => this.razorpayAdapter.fetchSubscription(mandate.razorpaySubscriptionId));
            if (gateway.status !== 'cancelled')
                throw new ServiceUnavailableException('The legacy payment provider has not confirmed cancellation');
        }
        else {
            throw new ConflictError('This mandate is missing its provider reference');
        }
        const updated = await this.prisma.tenantMandate.update({
            where: { id },
            data: {
                status: 'REVOKED',
                collectionMode: 'MANUAL_COLLECTION',
                cancelledAt: new Date(),
                gatewayStatusAt: new Date(),
                nextChargeDate: null,
            },
        });
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: 'rent.mandate_cancelled',
                entityType: 'TenantMandate',
                entityId: mandate.id,
            },
        });
        return updated;
    }
};
MandatesService = MandatesService_1 = __decorate([
    Injectable(),
    __param(2, Optional()),
    __param(2, Inject(WHATSAPP_ADAPTER)),
    __metadata("design:paramtypes", [PrismaService,
        RazorpayAdapter, Object, CashfreeAutopayService])
], MandatesService);
export { MandatesService };
//# sourceMappingURL=mandates.service.js.map