var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var CashfreeAutopayService_1;
import { BadGatewayException, BadRequestException, ConflictException, Injectable, Logger, NotFoundException, ServiceUnavailableException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../../../platform/database/index.js';
import { dateKeyInTimeZone } from '../../../common/time/property-date.js';
import { CashfreeAdapter, CashfreeApiError, cashfreePaise, } from '../infrastructure/cashfree.adapter.js';
import { autopayAuthorizationExpiresAt, autopayInviteLifetimeMs, } from '../domain/autopay-authorization.js';
import { BillingService } from './billing.service.js';
import { PaymentsService } from './payments.service.js';
import { RentSplitsService } from './rent-splits.service.js';
const open = ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'];
const ongoing = [
    'CREATED',
    'PENDING',
    'AUTHENTICATED',
    'ACTIVE',
    'PAUSED',
];
const terminal = ['REVOKED', 'COMPLETED', 'EXPIRED'];
const bankNoticeMs = 86_400_000;
function chargeSchedule(date) {
    return date.toISOString().slice(0, 10) + 'T12:00:00+05:30';
}
function missingResource(error, code) {
    return (error instanceof CashfreeApiError &&
        (error.providerStatus === 404 || error.providerCode === code));
}
const mandateStatus = new Map([
    ['INITIALIZED', 'CREATED'],
    ['BANK_APPROVAL_PENDING', 'PENDING'],
    ['ACTIVE', 'ACTIVE'],
    ['ON_HOLD', 'PAUSED'],
    ['PAUSED', 'PAUSED'],
    ['COMPLETED', 'COMPLETED'],
    ['EXPIRED', 'EXPIRED'],
    ['LINK_EXPIRED', 'EXPIRED'],
    ['CARD_EXPIRED', 'EXPIRED'],
    ['CANCELLED', 'REVOKED'],
    ['CUSTOMER_CANCELLED', 'REVOKED'],
]);
let CashfreeAutopayService = CashfreeAutopayService_1 = class CashfreeAutopayService {
    prisma;
    config;
    gateway;
    splits;
    payments;
    billing;
    logger = new Logger(CashfreeAutopayService_1.name);
    constructor(prisma, config, gateway, splits, payments, billing) {
        this.prisma = prisma;
        this.config = config;
        this.gateway = gateway;
        this.splits = splits;
        this.payments = payments;
        this.billing = billing;
    }
    enabled() {
        return (this.gateway.isConfigured() &&
            this.config.get('CASHFREE_AUTOPAY_ENABLED') &&
            this.config.get('CASHFREE_AUTOPAY_CHECKOUT_URL'));
    }
    fetch(id) {
        return this.gateway.request('/subscriptions/' + encodeURIComponent(id));
    }
    async create(dto, orgId, actor) {
        if (!this.enabled())
            throw new ServiceUnavailableException('Cashfree AutoPay is unavailable. Use a payment link for rent.');
        const now = new Date();
        const cutoff = new Date(now.getTime() + autopayInviteLifetimeMs);
        const { saved, tenant, vendorId } = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${dto.tenantId}::uuid AND organization_id=${orgId}::uuid FOR UPDATE`;
            const tenant = await tx.resident.findFirst({
                where: { id: dto.tenantId, organizationId: orgId },
                include: { property: true, room: true },
            });
            if (!tenant)
                throw new NotFoundException('Tenant not found');
            if (!tenant.email)
                throw new BadRequestException('Add a valid tenant email before requesting Cashfree AutoPay.');
            if (!['ACTIVE', 'NOTICE_PERIOD'].includes(tenant.status) ||
                tenant.rentalFrequencyMonths !== 1 ||
                tenant.monthlyRent !== dto.rentAmount ||
                (dto.unitId && dto.unitId !== tenant.roomId))
                throw new ConflictException('AutoPay requires the current monthly rent and assigned room for an active resident');
            const existing = await tx.tenantMandate.findFirst({
                where: { tenantId: tenant.id, status: { in: [...ongoing] } },
            });
            if (existing &&
                (existing.cancellationRequestedAt ||
                    !existing.cashfreeSubscriptionId ||
                    existing.gatewayStatusAt ||
                    existing.status !== 'CREATED' ||
                    existing.propertyId !== tenant.propertyId ||
                    existing.rentAmount !== dto.rentAmount ||
                    existing.tenureMonths !== dto.tenureMonths ||
                    existing.billingDay !== dto.billingDay ||
                    existing.mandateChannel !== dto.mandateChannel))
                throw new ConflictException('This tenant already has an active or pending mandate');
            const quote = await this.splits.quote(tx, orgId, tenant.propertyId, dto.rentAmount);
            const scaled = quote.ownerAmount * 10000;
            if (scaled % dto.rentAmount)
                throw new ConflictException('Cashfree cannot represent this owner split exactly for AutoPay. Use a payment link.');
            const ownerBasisPoints = scaled / dto.rentAmount;
            if (ownerBasisPoints < 1 || ownerBasisPoints > 10000)
                throw new ConflictException('This split is unavailable for AutoPay. Use a payment link.');
            if (existing) {
                if (existing.landlordPayoutAccountId !== quote.payoutAccountId ||
                    existing.cashfreeOwnerBasisPoints !== ownerBasisPoints)
                    throw new ConflictException('The owner split changed. Review the pending mandate before continuing.');
                return { saved: existing, tenant, vendorId: quote.vendorId };
            }
            const [year, month, day] = dateKeyInTimeZone(cutoff, 'Asia/Kolkata')
                .split('-')
                .map(Number);
            const first = new Date(Date.UTC(year, month - (day <= dto.billingDay ? 1 : 0), dto.billingDay));
            const expires = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + dto.tenureMonths, dto.billingDay));
            const token = randomBytes(32).toString('base64url');
            const shortUrl = new URL(this.config.get('CASHFREE_AUTOPAY_CHECKOUT_URL'));
            shortUrl.hash = 'invite=' + token;
            const id = randomUUID();
            const subscriptionId = 'pg_' + id.replaceAll('-', '');
            const saved = await tx.tenantMandate.create({
                data: {
                    id,
                    organizationId: orgId,
                    tenantId: tenant.id,
                    propertyId: tenant.propertyId,
                    unitId: tenant.roomId,
                    bedId: tenant.bedId,
                    landlordPayoutAccountId: quote.payoutAccountId,
                    cashfreeSubscriptionId: subscriptionId,
                    cashfreeInviteHash: createHash('sha256')
                        .update(token)
                        .digest('hex'),
                    cashfreeOwnerBasisPoints: ownerBasisPoints,
                    cashfreeEndsAt: expires,
                    shortUrl: shortUrl.href,
                    rentAmount: dto.rentAmount,
                    billingDay: dto.billingDay,
                    tenureMonths: dto.tenureMonths,
                    totalCount: dto.tenureMonths,
                    nextChargeDate: first,
                    mandateChannel: dto.mandateChannel,
                    createdAt: now,
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId: actor,
                    action: 'cashfree.mandate.requested',
                    entityType: 'TenantMandate',
                    entityId: id,
                    metadata: {
                        subscriptionId,
                        ownerBasisPoints,
                        rentAmount: dto.rentAmount,
                        billingDay: dto.billingDay,
                    },
                },
            });
            return { saved, tenant, vendorId: quote.vendorId };
        });
        const sessionExpiry = autopayAuthorizationExpiresAt(saved.createdAt);
        const subscriptionId = saved.cashfreeSubscriptionId;
        const ownerBasisPoints = saved.cashfreeOwnerBasisPoints;
        if (sessionExpiry <= new Date()) {
            throw new ConflictException('The AutoPay invitation expired. Cancel the old setup before starting a new one.');
        }
        const returnUrl = new URL(saved.shortUrl);
        returnUrl.search = '';
        returnUrl.hash = '';
        try {
            await this.prisma.$transaction(async (tx) => {
                await tx.$queryRaw `SELECT id FROM tenant_mandates WHERE id=${saved.id}::uuid FOR UPDATE`;
                const current = await tx.tenantMandate.findUnique({
                    where: { id: saved.id },
                });
                if (current?.status !== 'CREATED' || current.cancellationRequestedAt)
                    throw new ConflictException('This AutoPay setup changed. Refresh its status.');
                if (current.gatewayStatusAt)
                    return;
                const subscription = await this.gateway
                    .request('/subscriptions', {
                    key: saved.id,
                    body: {
                        subscription_id: subscriptionId,
                        customer_details: {
                            customer_name: [tenant.firstName, tenant.lastName]
                                .filter(Boolean)
                                .join(' '),
                            customer_phone: tenant.mobile.slice(-10),
                            customer_email: tenant.email,
                        },
                        plan_details: {
                            plan_name: 'PGInfo monthly rent',
                            plan_type: 'ON_DEMAND',
                            plan_currency: 'INR',
                            plan_max_amount: saved.rentAmount / 100,
                        },
                        authorization_details: {
                            authorization_amount: saved.mandateChannel === 'EMANDATE' ? 0 : 1,
                            authorization_amount_refund: true,
                            payment_methods: [
                                { UPI: 'upi', EMANDATE: 'enach', CARD: 'card' }[saved.mandateChannel],
                            ],
                        },
                        subscription_meta: {
                            return_url: returnUrl.href,
                            session_id_expiry: sessionExpiry.toISOString(),
                        },
                        subscription_expiry_time: saved.cashfreeEndsAt.toISOString(),
                        subscription_payment_splits: [
                            { vendor_id: vendorId, percentage: ownerBasisPoints / 100 },
                        ],
                    },
                })
                    .catch(async (error) => {
                    if (!(error instanceof CashfreeApiError) ||
                        ![400, 409].includes(error.providerStatus))
                        throw error;
                    return this.fetch(subscriptionId).catch(() => {
                        throw error;
                    });
                });
                if (subscription.subscription_id !== subscriptionId ||
                    !subscription.subscription_session_id ||
                    !subscription.subscription_payment_splits?.some((split) => split.vendor_id === vendorId &&
                        Math.round(split.percentage * 100) === ownerBasisPoints))
                    throw new BadGatewayException('Cashfree did not confirm the expected mandate and vendor split');
                const confirmed = await tx.tenantMandate.updateMany({
                    where: {
                        id: saved.id,
                        status: 'CREATED',
                        gatewayStatusAt: null,
                        cancellationRequestedAt: null,
                    },
                    data: { gatewayStatusAt: new Date() },
                });
                if (!confirmed.count)
                    throw new ConflictException('The mandate changed during setup. Check its current status.');
            }, { timeout: 25_000 });
        }
        catch (error) {
            if (error instanceof CashfreeApiError &&
                error.providerCode === 'profile_inactive') {
                await this.prisma.tenantMandate.updateMany({
                    where: {
                        id: saved.id,
                        status: 'CREATED',
                        gatewayStatusAt: null,
                        cancellationRequestedAt: null,
                    },
                    data: {
                        status: 'EXPIRED',
                        nextChargeDate: null,
                        failureReason: 'Cashfree Subscriptions profile is inactive',
                    },
                });
                throw new ServiceUnavailableException('Cashfree Subscriptions is inactive. Ask Cashfree to activate the merchant profile, or collect with a payment link.');
            }
            throw error;
        }
        return { saved, tenant };
    }
    async checkout(token) {
        const row = await this.prisma.tenantMandate.findUnique({
            where: {
                cashfreeInviteHash: createHash('sha256').update(token).digest('hex'),
            },
            select: {
                cashfreeSubscriptionId: true,
                gatewayStatusAt: true,
                createdAt: true,
                status: true,
                propertyId: true,
                cancellationRequestedAt: true,
                mandateChannel: true,
                tenureMonths: true,
                cashfreeEndsAt: true,
                tenant: {
                    select: {
                        status: true,
                        propertyId: true,
                        monthlyRent: true,
                        rentalFrequencyMonths: true,
                    },
                },
                rentAmount: true,
                billingDay: true,
                property: { select: { name: true } },
            },
        });
        if (!row?.cashfreeSubscriptionId || !row.gatewayStatusAt || !this.enabled())
            throw new NotFoundException('AutoPay invitation unavailable');
        if (row.tenant &&
            (!['ACTIVE', 'NOTICE_PERIOD'].includes(row.tenant.status) ||
                row.tenant.propertyId !== row.propertyId ||
                row.tenant.monthlyRent !== row.rentAmount ||
                row.tenant.rentalFrequencyMonths !== 1))
            throw new NotFoundException('AutoPay invitation unavailable');
        const subscription = await this.fetch(row.cashfreeSubscriptionId);
        if (subscription.subscription_id !== row.cashfreeSubscriptionId)
            throw new BadGatewayException('Cashfree responded with a different subscription');
        return {
            mode: this.config.get('CASHFREE_ENVIRONMENT'),
            status: row.cancellationRequestedAt && row.status !== 'REVOKED'
                ? 'CANCELLATION_PENDING'
                : subscription.subscription_status,
            session: row.status === 'CREATED' &&
                !row.cancellationRequestedAt &&
                autopayAuthorizationExpiresAt(row.createdAt).getTime() > Date.now() &&
                subscription.subscription_status === 'INITIALIZED'
                ? (subscription.subscription_session_id ?? null)
                : null,
            rentAmount: row.rentAmount,
            billingDay: row.billingDay,
            mandateChannel: row.mandateChannel,
            tenureMonths: row.tenureMonths,
            mandateEndsAt: row.cashfreeEndsAt,
            property: row.property.name,
        };
    }
    async synchronize(id) {
        const row = await this.prisma.tenantMandate.findUnique({
            where: { cashfreeSubscriptionId: id },
        });
        if (!row || terminal.includes(row.status))
            return;
        let remote;
        try {
            remote = await this.fetch(id);
        }
        catch (error) {
            if (!row.gatewayStatusAt &&
                !row.cancellationRequestedAt &&
                missingResource(error, 'subscription_not_found') &&
                autopayAuthorizationExpiresAt(row.createdAt).getTime() <= Date.now()) {
                await this.prisma.tenantMandate.updateMany({
                    where: {
                        id: row.id,
                        status: 'CREATED',
                        gatewayStatusAt: null,
                        cancellationRequestedAt: null,
                    },
                    data: { status: 'EXPIRED', nextChargeDate: null },
                });
                return;
            }
            throw error;
        }
        const status = mandateStatus.get(remote.subscription_status);
        if (remote.subscription_id !== id ||
            !status ||
            (!row.gatewayStatusAt && !terminal.includes(status)))
            return;
        if (!terminal.includes(status) &&
            (row.cancellationRequestedAt ||
                (row.status === 'PAUSED' && row.failureReason)))
            return;
        await this.prisma.tenantMandate.updateMany({
            where: {
                id: row.id,
                gatewayStatusAt: row.gatewayStatusAt,
                nextChargeDate: row.nextChargeDate,
                cancellationRequestedAt: row.cancellationRequestedAt,
                status: { notIn: ['REVOKED', 'COMPLETED', 'EXPIRED'] },
            },
            data: {
                status,
                gatewayStatusAt: new Date(),
                ...(status === 'ACTIVE' && !row.startedAt
                    ? { startedAt: new Date() }
                    : {}),
                ...(terminal.includes(status)
                    ? {
                        nextChargeDate: null,
                        shortUrl: null,
                        collectionMode: 'MANUAL_COLLECTION',
                    }
                    : {}),
                ...(status === 'REVOKED' ? { cancelledAt: new Date() } : {}),
            },
        });
    }
    async cancel(row) {
        const providerId = row.cashfreeSubscriptionId;
        try {
            const path = '/subscriptions/' + encodeURIComponent(providerId);
            let result = await this.gateway
                .request(path + '/manage', {
                key: row.id,
                body: { action: 'CANCEL' },
            })
                .catch(() => this.fetch(providerId));
            if (![
                'CANCELLED',
                'CUSTOMER_CANCELLED',
                'EXPIRED',
                'LINK_EXPIRED',
                'CARD_EXPIRED',
                'COMPLETED',
            ].includes(result.subscription_status)) {
                result = await this.fetch(providerId);
            }
            if (result.subscription_id !== providerId ||
                !terminal.includes(mandateStatus.get(result.subscription_status) ?? ''))
                throw new ServiceUnavailableException('Cashfree has not confirmed mandate cancellation');
        }
        catch (error) {
            if (row.gatewayStatusAt ||
                !missingResource(error, 'subscription_not_found'))
                throw error;
        }
        const pending = await this.prisma.payment.findMany({
            where: { cashfreeMandateId: row.id, status: 'PENDING' },
            select: { id: true },
        });
        for (const payment of pending) {
            const path = '/subscriptions/' +
                encodeURIComponent(providerId) +
                '/payments/' +
                payment.id;
            try {
                const current = await this.gateway.request(path);
                if (current.subscription_id === providerId &&
                    current.payment_id === payment.id &&
                    current.payment_type === 'CHARGE' &&
                    ['INITIALIZED', 'PENDING', 'SCHEDULED'].includes(current.payment_status)) {
                    await this.gateway.request(path + '/manage', {
                        body: {
                            action: 'CANCEL',
                            subscription_id: providerId,
                            payment_id: payment.id,
                        },
                    });
                }
            }
            catch (error) {
                if (!missingResource(error, 'payment_not_found')) {
                    this.logger.warn('Cashfree could not cancel pending AutoPay payment ' + payment.id);
                }
            }
            await this.reconcileCharge(payment.id).catch(() => {
                this.logger.warn('Cashfree AutoPay payment needs reconciliation ' + payment.id);
            });
        }
    }
    async reconcileCharge(id, maySchedule = true) {
        const row = await this.prisma.payment.findUnique({
            where: { id },
            include: { cashfreeMandate: true },
        });
        if (!row?.cashfreeMandate?.cashfreeSubscriptionId ||
            row.cashfreePaymentId ||
            !row.cashfreeChargeDate)
            return;
        const subscription = row.cashfreeMandate.cashfreeSubscriptionId;
        let charge;
        try {
            charge = await this.gateway.request('/subscriptions/' +
                encodeURIComponent(subscription) +
                '/payments/' +
                id);
        }
        catch (error) {
            if (!missingResource(error, 'payment_not_found') ||
                row.cashfreeChargeSentAt)
                throw error;
            if (!maySchedule)
                return;
            const scheduledAt = chargeSchedule(row.cashfreeChargeDate);
            charge = await this.prisma.$transaction(async (tx) => {
                await tx.$queryRaw `SELECT id FROM residents WHERE id=${row.residentId}::uuid FOR UPDATE`;
                await tx.$queryRaw `SELECT id FROM tenant_mandates WHERE id=${row.cashfreeMandateId}::uuid FOR UPDATE`;
                const current = await tx.payment.findUniqueOrThrow({
                    where: { id },
                    include: {
                        cashfreeMandate: true,
                        billingRecord: true,
                        resident: true,
                    },
                });
                if (current.status !== 'PENDING' || current.cashfreeChargeSentAt)
                    return;
                const { cashfreeMandate: mandate, billingRecord: bill, resident, } = current;
                if (!this.enabled() ||
                    !mandate ||
                    mandate.status !== 'ACTIVE' ||
                    mandate.cancellationRequestedAt ||
                    Date.parse(scheduledAt) - Date.now() < bankNoticeMs ||
                    !bill ||
                    !open.some((status) => status === bill.status) ||
                    bill.amount - bill.paidAmount !== current.amount ||
                    !['ACTIVE', 'NOTICE_PERIOD'].includes(resident.status) ||
                    resident.propertyId !== mandate.propertyId ||
                    resident.monthlyRent !== mandate.rentAmount ||
                    resident.rentalFrequencyMonths !== 1 ||
                    (resident.moveOutDate &&
                        resident.moveOutDate <= row.cashfreeChargeDate)) {
                    await tx.payment.update({
                        where: { id },
                        data: { status: 'FAILED', version: { increment: 1 } },
                    });
                    return;
                }
                const scheduled = await this.gateway.request('/subscriptions/pay', {
                    key: id,
                    body: {
                        subscription_id: subscription,
                        payment_id: id,
                        payment_type: 'CHARGE',
                        payment_amount: current.amount / 100,
                        payment_schedule_date: scheduledAt,
                        payment_remarks: 'PGInfo monthly rent',
                    },
                });
                if (scheduled.subscription_id === subscription &&
                    scheduled.payment_id === id &&
                    scheduled.payment_type === 'CHARGE') {
                    await tx.payment.update({
                        where: { id },
                        data: { cashfreeChargeSentAt: new Date() },
                    });
                }
                return scheduled;
            }, { timeout: 15_000 });
        }
        if (!charge)
            return;
        if (charge.subscription_id !== subscription ||
            charge.payment_id !== id ||
            charge.payment_type !== 'CHARGE')
            throw new BadGatewayException('Cashfree returned an unexpected subscription payment');
        await this.prisma.payment.updateMany({
            where: { id, cashfreeChargeSentAt: null },
            data: { cashfreeChargeSentAt: new Date() },
        });
        if (['FAILED', 'CANCELLED'].includes(charge.payment_status)) {
            await this.prisma.payment.updateMany({
                where: { id, status: 'PENDING' },
                data: { status: 'FAILED', version: { increment: 1 } },
            });
        }
        else if (charge.payment_status === 'SUCCESS') {
            if (!charge.cf_order_id ||
                !charge.cf_payment_id ||
                (charge.payment_currency && charge.payment_currency !== 'INR'))
                throw new BadGatewayException('Cashfree has not supplied subscription capture references');
            await this.payments.captureOnlinePayment({
                cashfreeIntentId: id,
                orderId: String(charge.cf_order_id),
                gatewayPaymentId: String(charge.cf_payment_id),
                amount: cashfreePaise(charge.payment_amount),
                currency: 'INR',
                channel: 'AUTOPAY',
            });
            await this.prisma.$transaction(async (tx) => {
                const mandateId = row.cashfreeMandate.id;
                await tx.$queryRaw `SELECT id FROM tenant_mandates WHERE id=${mandateId}::uuid FOR UPDATE`;
                const paidCount = await tx.payment.count({
                    where: {
                        cashfreeMandateId: mandateId,
                        cashfreePaymentId: { not: null },
                        status: { in: ['CONFIRMED', 'REFUNDED'] },
                    },
                });
                await tx.tenantMandate.update({
                    where: { id: mandateId },
                    data: { paidCount },
                });
            });
        }
    }
    async run() {
        if (!this.enabled())
            return;
        const today = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
        const horizon = new Date(today + 'T00:00:00Z');
        horizon.setUTCDate(horizon.getUTCDate() + 2);
        let after;
        for (;;) {
            const batch = await this.prisma.tenantMandate.findMany({
                where: {
                    id: { gt: after },
                    cashfreeSubscriptionId: { not: null },
                    status: { in: [...ongoing] },
                    cancellationRequestedAt: null,
                    OR: [
                        { nextChargeDate: { lte: horizon } },
                        { cashfreeEndsAt: { lt: new Date() } },
                        {
                            status: 'CREATED',
                            createdAt: {
                                lte: new Date(Date.now() - autopayInviteLifetimeMs),
                            },
                        },
                    ],
                },
                orderBy: { id: 'asc' },
                take: 50,
                select: {
                    id: true,
                    cashfreeSubscriptionId: true,
                    organizationId: true,
                    tenantId: true,
                    propertyId: true,
                    nextChargeDate: true,
                },
            });
            if (!batch.length)
                break;
            for (const row of batch) {
                try {
                    await this.synchronize(row.cashfreeSubscriptionId);
                    const cycle = row.nextChargeDate;
                    if (cycle && cycle.toISOString().slice(0, 10) > today) {
                        const resident = await this.prisma.tenantMandate.findFirst({
                            where: {
                                id: row.id,
                                status: 'ACTIVE',
                                cancellationRequestedAt: null,
                                tenant: {
                                    propertyId: row.propertyId,
                                    status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
                                },
                            },
                            select: { id: true },
                        });
                        if (resident)
                            await this.billing.generateMonthlyDues({
                                propertyId: row.propertyId,
                                billingYear: cycle.getUTCFullYear(),
                                billingMonth: cycle.getUTCMonth() + 1,
                            }, row.organizationId, undefined, row.tenantId);
                    }
                    const chargeId = await this.reserve(row.id);
                    if (chargeId)
                        await this.reconcileCharge(chargeId);
                }
                catch {
                    this.logger.warn('Cashfree AutoPay needs review for mandate ' + row.id);
                }
            }
            after = batch.at(-1).id;
        }
    }
    async reserve(id) {
        return this.prisma.$transaction(async (tx) => {
            const before = await tx.tenantMandate.findUniqueOrThrow({
                where: { id },
                select: { tenantId: true },
            });
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${before.tenantId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM tenant_mandates WHERE id=${id}::uuid FOR UPDATE`;
            const mandate = await tx.tenantMandate.findUniqueOrThrow({
                where: { id },
                include: { tenant: true, landlordPayoutAccount: true },
            });
            const date = mandate.nextChargeDate;
            if (mandate.status !== 'ACTIVE' ||
                mandate.cancellationRequestedAt ||
                !date)
                return;
            const { tenant } = mandate;
            const month = date.getUTCMonth();
            const year = date.getUTCFullYear();
            const upcoming = new Date(Date.UTC(year, month + 1, mandate.billingDay));
            const nextChargeDate = mandate.cashfreeEndsAt && upcoming < mandate.cashfreeEndsAt
                ? upcoming
                : null;
            const advance = () => tx.tenantMandate.update({
                where: { id },
                data: { nextChargeDate },
            });
            if (!['ACTIVE', 'NOTICE_PERIOD'].includes(tenant.status) ||
                tenant.propertyId !== mandate.propertyId ||
                tenant.monthlyRent !== mandate.rentAmount ||
                tenant.rentalFrequencyMonths !== 1 ||
                (tenant.moveOutDate && tenant.moveOutDate <= date)) {
                await tx.tenantMandate.update({
                    where: { id },
                    data: {
                        status: 'PAUSED',
                        failureReason: 'Tenancy or rent changed. Review the mandate.',
                        nextChargeDate: null,
                    },
                });
                return;
            }
            if (Date.parse(chargeSchedule(date)) - Date.now() < bankNoticeMs) {
                await advance();
                return;
            }
            if (await tx.payment.findFirst({
                where: {
                    residentId: tenant.id,
                    status: 'PENDING',
                    OR: [
                        {
                            paymentLinkExpiresAt: { gt: new Date() },
                            mode: { in: ['CASHFREE', 'RAZORPAY'] },
                        },
                        { cashfreeMandateId: { not: null } },
                    ],
                },
                select: { id: true },
            }))
                return;
            const bill = await tx.billingRecord.findUnique({
                where: {
                    residentId_type_billingMonth_billingYear: {
                        residentId: tenant.id,
                        type: 'RENT',
                        billingMonth: month + 1,
                        billingYear: year,
                    },
                },
            });
            if (!bill ||
                bill.propertyId !== mandate.propertyId ||
                !open.some((status) => status === bill.status) ||
                bill.amount - bill.paidAmount !== mandate.rentAmount ||
                (bill.periodStart && bill.periodStart > date))
                return;
            const quote = await this.splits.quote(tx, mandate.organizationId, mandate.propertyId, mandate.rentAmount);
            if (quote.payoutAccountId !== mandate.landlordPayoutAccountId ||
                quote.vendorId !== mandate.landlordPayoutAccount?.cashfreeVendorId ||
                quote.ownerAmount * 10000 !==
                    mandate.rentAmount * (mandate.cashfreeOwnerBasisPoints ?? 0)) {
                await tx.tenantMandate.update({
                    where: { id },
                    data: {
                        status: 'PAUSED',
                        failureReason: 'Commission or settlement account changed. Set up a new mandate.',
                        nextChargeDate: null,
                    },
                });
                return;
            }
            const payment = await tx.payment.create({
                data: {
                    organizationId: mandate.organizationId,
                    residentId: mandate.tenantId,
                    billingRecordId: bill.id,
                    capturePropertyId: mandate.propertyId,
                    collectionDate: date,
                    cashfreeMandateId: id,
                    cashfreeChargeDate: date,
                    amount: mandate.rentAmount,
                    mode: 'CASHFREE',
                    status: 'PENDING',
                    notes: 'Cashfree rent AutoPay',
                    cashfreeSplit: { create: quote },
                },
            });
            await advance();
            return payment.id;
        });
    }
};
CashfreeAutopayService = CashfreeAutopayService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        ConfigService,
        CashfreeAdapter,
        RentSplitsService,
        PaymentsService,
        BillingService])
], CashfreeAutopayService);
export { CashfreeAutopayService };
//# sourceMappingURL=cashfree-autopay.service.js.map