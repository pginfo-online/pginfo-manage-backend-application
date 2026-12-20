var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, BadRequestException, BadGatewayException, ConflictException, ServiceUnavailableException, NotFoundException, } from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import QRCode from 'qrcode';
import { PrismaService } from '../../../platform/database/index.js';
import { CashfreeAdapter, CashfreeApiError, cashfreePaise, } from '../infrastructure/cashfree.adapter.js';
import { readRentReminderToken } from '../domain/rent-reminder-link.js';
import { MoneyService } from './money.service.js';
import { RentSplitsService } from './rent-splits.service.js';
let MoneyLinksService = class MoneyLinksService {
    prisma;
    gateway;
    money;
    splits;
    config;
    constructor(prisma, gateway, money, splits, config) {
        this.prisma = prisma;
        this.gateway = gateway;
        this.money = money;
        this.splits = splits;
        this.config = config;
    }
    async create(residentId, org, user, kind = 'link', reminderProperty) {
        if (!this.gateway.isLinkConfigured())
            throw new ServiceUnavailableException('Cashfree rent collection is not configured');
        const orderCheckout = this.config.get('CASHFREE_RENT_CHECKOUT_MODE') === 'order';
        if (orderCheckout && !this.config.get('CASHFREE_RENT_CHECKOUT_URL'))
            throw new ServiceUnavailableException('Cashfree checkout URL is not configured');
        const context = await this.money.paymentContext(residentId, org);
        if (context.totalDues <= 0)
            throw new BadRequestException('This tenant has no outstanding dues');
        const properties = [
            ...new Set(context.bills.map((bill) => bill.propertyId)),
        ];
        if (properties.length !== 1)
            throw new BadRequestException('Online collection requires outstanding dues for a single property');
        const propertyId = properties[0];
        if (reminderProperty && propertyId !== reminderProperty)
            throw new NotFoundException('Rent reminder unavailable');
        const payment = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${residentId}::uuid AND organization_id=${org}::uuid FOR UPDATE`;
            if (reminderProperty &&
                !(await tx.resident.findFirst({
                    where: {
                        id: residentId,
                        organizationId: org,
                        propertyId: reminderProperty,
                        status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
                    },
                    select: { id: true },
                })))
                throw new NotFoundException('Rent reminder unavailable');
            const balance = await tx.billingRecord.aggregate({
                where: {
                    residentId,
                    organizationId: org,
                    propertyId,
                    status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                    amount: { gt: tx.billingRecord.fields.paidAmount },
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
            const shortCheckout = kind === 'qr' ||
                (await tx.tenantMandate.findFirst({
                    where: {
                        organizationId: org,
                        tenantId: residentId,
                        collectionMode: 'AUTOPAY',
                        status: {
                            in: ['CREATED', 'AUTHENTICATED', 'ACTIVE', 'PENDING', 'PAUSED'],
                        },
                    },
                    select: { id: true },
                }));
            const lifetimeMinutes = shortCheckout ? 30 : 24 * 60;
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
                    ...(orderCheckout ? { cashfreeOrderId: id } : { paymentLinkId: id }),
                    paymentLinkExpiresAt: new Date(Date.now() + lifetimeMinutes * 60_000),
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
        if (expiresAt <= new Date())
            throw new ConflictException('This link has expired. Generate a new link.');
        const split = payment.cashfreeSplit;
        const contact = {
            name: [context.resident.firstName, context.resident.lastName]
                .filter(Boolean)
                .join(' '),
            phone: context.resident.mobile,
            expiresAt,
        };
        if (!payment.paymentLinkId && payment.cashfreeOrderId) {
            const checkout = new URL(this.config.get('CASHFREE_RENT_CHECKOUT_URL'));
            checkout.hash = '';
            const order = payment.paymentLinkUrl
                ? await this.gateway.getOrder(payment.cashfreeOrderId)
                : await this.gateway
                    .createOrder({
                    id: payment.cashfreeOrderId,
                    residentId,
                    amount: payment.amount,
                    vendorId: split.vendorId,
                    ownerAmount: split.ownerAmount,
                    checkoutUrl: checkout.href,
                    ...contact,
                })
                    .catch((error) => {
                    if (!(error instanceof CashfreeApiError) ||
                        ![400, 409].includes(error.providerStatus))
                        throw error;
                    return this.gateway
                        .getOrder(payment.cashfreeOrderId)
                        .catch(() => {
                        throw error;
                    });
                });
            this.verifyOrder(order, payment.cashfreeOrderId, payment.amount, split);
            if (order.order_status !== 'ACTIVE' || !order.payment_session_id)
                throw new ConflictException('Cashfree is no longer accepting payments for this checkout');
            checkout.hash = 'invite=' + payment.id + '.' + this.sign(payment.id);
            return this.saveCheckout(payment, checkout.href, expiresAt, kind);
        }
        const link = payment.paymentLinkUrl
            ? await this.gateway.getLink(payment.id)
            : await this.gateway
                .createLink({
                id: payment.id,
                amount: payment.amount,
                vendorId: split.vendorId,
                ownerAmount: split.ownerAmount,
                ...contact,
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
        return this.saveCheckout(payment, hosted.href, expiresAt, kind);
    }
    async saveCheckout(payment, url, expiresAt, kind) {
        if (expiresAt <= new Date())
            throw new ConflictException('This link has expired. Generate a new link.');
        const saved = await this.prisma.payment.updateMany({
            where: { id: payment.id, status: 'PENDING' },
            data: { paymentLinkUrl: url },
        });
        if (!saved.count)
            throw new ConflictException('Checkout is no longer pending. Reload the tenant balance.');
        return {
            paymentId: payment.id,
            paymentLink: url,
            amount: payment.amount,
            expiresAt,
            ...(kind === 'qr'
                ? {
                    qrImageUrl: await QRCode.toDataURL(url, {
                        width: 400,
                        margin: 4,
                        errorCorrectionLevel: 'M',
                    }),
                }
                : {}),
        };
    }
    async openReminder(token) {
        const scope = readRentReminderToken(token, this.config.get('JWT_SECRET'));
        if (!scope)
            throw new NotFoundException('Rent reminder expired or unavailable');
        const { residentId, organizationId, propertyId } = scope;
        const resident = await this.prisma.resident.findFirst({
            where: {
                id: residentId,
                organizationId,
                propertyId,
                status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
            },
            select: { id: true },
        });
        if (!resident)
            throw new NotFoundException('Rent reminder expired or unavailable');
        const { paymentLink } = await this.create(residentId, organizationId, undefined, 'link', propertyId);
        return { paymentLink };
    }
    sign(paymentId) {
        return createHmac('sha256', this.config.get('JWT_SECRET'))
            .update('pginfo:cashfree:checkout:' + paymentId)
            .digest('base64url');
    }
    async checkout(token) {
        const [id, signature] = token.split('.');
        if (!id ||
            !signature ||
            !timingSafeEqual(Buffer.from(signature), Buffer.from(this.sign(id))))
            throw new NotFoundException('Payment checkout unavailable');
        const payment = await this.prisma.payment.findFirst({
            where: {
                id,
                mode: 'CASHFREE',
                cashfreeOrderId: { not: null },
                paymentLinkId: null,
                cashfreeMandateId: null,
                paymentLinkUrl: { not: null },
            },
            select: {
                status: true,
                amount: true,
                cashfreeOrderId: true,
                paymentLinkExpiresAt: true,
                residentId: true,
                organizationId: true,
                capturePropertyId: true,
                cashfreeSplit: true,
            },
        });
        if (!payment?.cashfreeOrderId || !payment.cashfreeSplit)
            throw new NotFoundException('Payment checkout unavailable');
        const result = {
            mode: this.config.get('CASHFREE_ENVIRONMENT'),
            rentAmount: payment.amount,
        };
        if (payment.status === 'CONFIRMED')
            return { ...result, status: 'PAID', session: null };
        if (payment.status !== 'PENDING' ||
            !payment.paymentLinkExpiresAt ||
            payment.paymentLinkExpiresAt <= new Date())
            return { ...result, status: 'EXPIRED', session: null };
        const order = await this.gateway.getOrder(payment.cashfreeOrderId);
        this.verifyOrder(order, payment.cashfreeOrderId, payment.amount, payment.cashfreeSplit);
        if (order.order_status === 'ACTIVE') {
            const balance = await this.prisma.billingRecord.aggregate({
                where: {
                    residentId: payment.residentId,
                    organizationId: payment.organizationId,
                    propertyId: payment.capturePropertyId ?? undefined,
                    status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                    amount: { gt: this.prisma.billingRecord.fields.paidAmount },
                },
                _sum: { amount: true, paidAmount: true },
            });
            if ((balance._sum.amount ?? 0) - (balance._sum.paidAmount ?? 0) !==
                payment.amount)
                return { ...result, status: 'BALANCE_CHANGED', session: null };
        }
        return {
            ...result,
            status: order.order_status,
            session: order.order_status === 'ACTIVE'
                ? (order.payment_session_id ?? null)
                : null,
        };
    }
    verifyOrder(order, id, amount, split) {
        if (order.order_id !== id ||
            order.order_currency !== 'INR' ||
            cashfreePaise(order.order_amount) !== amount ||
            !order.order_splits?.some((entry) => entry.vendor_id === split.vendorId &&
                entry.amount !== undefined &&
                cashfreePaise(entry.amount) === split.ownerAmount))
            throw new BadGatewayException('Cashfree did not confirm the expected checkout and owner split');
    }
};
MoneyLinksService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        CashfreeAdapter,
        MoneyService,
        RentSplitsService,
        ConfigService])
], MoneyLinksService);
export { MoneyLinksService };
//# sourceMappingURL=money-links.service.js.map