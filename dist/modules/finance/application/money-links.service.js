var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, BadRequestException, BadGatewayException, ConflictException, ServiceUnavailableException, } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../platform/database/index.js';
import { CashfreeAdapter, CashfreeApiError, cashfreePaise, } from '../infrastructure/cashfree.adapter.js';
import { MoneyService } from './money.service.js';
import { RentSplitsService } from './rent-splits.service.js';
let MoneyLinksService = class MoneyLinksService {
    prisma;
    gateway;
    money;
    splits;
    constructor(prisma, gateway, money, splits) {
        this.prisma = prisma;
        this.gateway = gateway;
        this.money = money;
        this.splits = splits;
    }
    async create(residentId, org, user, kind = 'link') {
        if (!this.gateway.isConfigured())
            throw new ServiceUnavailableException('Cashfree rent collection is not configured');
        const context = await this.money.paymentContext(residentId, org);
        if (context.totalDues <= 0)
            throw new BadRequestException('This tenant has no outstanding dues');
        const properties = [
            ...new Set(context.bills.map((bill) => bill.propertyId)),
        ];
        if (properties.length !== 1)
            throw new BadRequestException('Online collection requires outstanding dues for a single property');
        const propertyId = properties[0];
        const payment = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${residentId}::uuid AND organization_id=${org}::uuid FOR UPDATE`;
            const balance = await tx.billingRecord.aggregate({
                where: {
                    residentId,
                    organizationId: org,
                    propertyId,
                    status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                },
                _sum: { amount: true, paidAmount: true },
            });
            if ((balance._sum.amount ?? 0) - (balance._sum.paidAmount ?? 0) !==
                context.totalDues)
                throw new ConflictException('Dues changed. Reload the balance before creating a payment link');
            const pending = await tx.payment.findFirst({
                where: {
                    organizationId: org,
                    residentId,
                    status: 'PENDING',
                    mode: { in: ['CASHFREE', 'RAZORPAY'] },
                    OR: [
                        { paymentLinkExpiresAt: { gt: new Date() } },
                        { cashfreeMandateId: { not: null } },
                    ],
                },
                include: { cashfreeSplit: true },
                orderBy: { createdAt: 'desc' },
            });
            if (pending) {
                if (pending.cashfreeMandateId ||
                    !pending.cashfreeSplit ||
                    pending.amount !== context.totalDues ||
                    pending.capturePropertyId !== propertyId)
                    throw new ConflictException('An earlier payment link is still open for this tenant');
                return pending;
            }
            const quote = await this.splits.quote(tx, org, propertyId, context.totalDues);
            const id = randomUUID();
            const row = await tx.payment.create({
                data: {
                    id,
                    organizationId: org,
                    residentId,
                    capturePropertyId: propertyId,
                    amount: context.totalDues,
                    mode: 'CASHFREE',
                    status: 'PENDING',
                    collectionDate: new Date(),
                    notes: 'Cashfree rent payment link',
                    recordedBy: user,
                    paymentLinkId: id,
                    paymentLinkExpiresAt: new Date(Date.now() + 30 * 60_000),
                    cashfreeSplit: { create: quote },
                },
                include: { cashfreeSplit: true },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: org,
                    userId: user,
                    action: 'cashfree.payment_link.requested',
                    entityType: 'Payment',
                    entityId: id,
                    metadata: {
                        amount: row.amount,
                        commissionAmount: quote.commissionAmount,
                        ownerAmount: quote.ownerAmount,
                    },
                },
            });
            return row;
        });
        const expiresAt = payment.paymentLinkExpiresAt;
        const split = payment.cashfreeSplit;
        const link = payment.paymentLinkUrl
            ? await this.gateway.getLink(payment.id)
            : await this.gateway
                .createLink({
                id: payment.id,
                amount: payment.amount,
                vendorId: split.vendorId,
                ownerAmount: split.ownerAmount,
                name: [context.resident.firstName, context.resident.lastName]
                    .filter(Boolean)
                    .join(' '),
                phone: context.resident.mobile,
                expiresAt,
            })
                .catch((error) => {
                if (!(error instanceof CashfreeApiError) ||
                    ![400, 409].includes(error.providerStatus))
                    throw error;
                return this.gateway.getLink(payment.id).catch(() => {
                    throw error;
                });
            });
        if (link.link_id !== payment.id ||
            link.link_currency !== 'INR' ||
            cashfreePaise(link.link_amount) !== payment.amount ||
            !link.order_splits?.some((entry) => entry.vendor_id === split.vendorId &&
                entry.amount !== undefined &&
                cashfreePaise(entry.amount) === split.ownerAmount)) {
            throw new BadGatewayException('Cashfree did not confirm the expected payment link and owner split');
        }
        if (link.link_status !== 'ACTIVE')
            throw new ConflictException('Cashfree is no longer accepting payments for this link');
        const hosted = URL.parse(link.link_url);
        if (!hosted ||
            hosted.protocol !== 'https:' ||
            hosted.username ||
            hosted.password)
            throw new BadGatewayException('Cashfree returned an invalid payment URL');
        await this.prisma.payment.updateMany({
            where: { id: payment.id, paymentLinkUrl: null },
            data: { paymentLinkUrl: hosted.href },
        });
        if (kind === 'qr' &&
            !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(link.link_qrcode ?? ''))
            throw new BadGatewayException('Cashfree did not provide a payment QR code');
        return {
            paymentId: payment.id,
            paymentLink: hosted.href,
            amount: payment.amount,
            expiresAt,
            ...(kind === 'qr' ? { qrImageUrl: link.link_qrcode } : {}),
        };
    }
};
MoneyLinksService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        CashfreeAdapter,
        MoneyService,
        RentSplitsService])
], MoneyLinksService);
export { MoneyLinksService };
//# sourceMappingURL=money-links.service.js.map