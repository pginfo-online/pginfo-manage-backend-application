var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var CashfreeRentService_1;
import { BadGatewayException, ConflictException, Injectable, Logger, NotFoundException, UnauthorizedException, } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { CashfreeAdapter, CashfreeApiError, cashfreePaise, } from '../infrastructure/cashfree.adapter.js';
import { rentTemplateAmount } from '../../communications/domain/rent-templates.js';
import { MoneyLinksService } from './money-links.service.js';
import { CashfreeAutopayService } from './cashfree-autopay.service.js';
import { RentNotificationsService } from './rent-notifications.service.js';
import { PaymentsService } from './payments.service.js';
const settlementEvents = new Map([
    ['VENDOR_SETTLEMENT_CREATED', 'PROCESSING'],
    ['VENDOR_SETTLEMENT_INITIATED', 'PROCESSING'],
    ['VENDOR_SETTLEMENT_SUCCESS', 'COMPLETED'],
    ['VENDOR_SETTLEMENT_FAILED', 'FAILED'],
    ['VENDOR_SETTLEMENT_REVERSED', 'REVERSED'],
]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const terminalLink = ['CANCELLED', 'EXPIRED'];
const refundReserved = [
    'REQUESTED',
    'PENDING',
    'PENDING_APPROVAL',
    'ONHOLD',
    'SUCCESS',
];
let CashfreeRentService = CashfreeRentService_1 = class CashfreeRentService {
    prisma;
    gateway;
    payments;
    notifications;
    autopay;
    links;
    logger = new Logger(CashfreeRentService_1.name);
    constructor(prisma, gateway, payments, notifications, autopay, links) {
        this.prisma = prisma;
        this.gateway = gateway;
        this.payments = payments;
        this.notifications = notifications;
        this.autopay = autopay;
        this.links = links;
    }
    async handleWebhook(raw, timestamp, signature) {
        if (!this.gateway.verifyWebhook(raw, timestamp, signature))
            throw new UnauthorizedException('Invalid Cashfree webhook signature');
        const event = JSON.parse(raw.toString('utf8'));
        if (typeof event.type !== 'string' || !/^[A-Z_]{3,80}$/.test(event.type))
            throw new UnauthorizedException('Invalid Cashfree event type');
        const eventId = 'cashfree:' + createHash('sha256').update(raw).digest('hex');
        const orderId = event.data?.refund?.order_id ?? event.data?.order?.order_id;
        const linkId = event.data?.link_id;
        const vendorId = event.data?.settlement?.vendor_id;
        const subscriptionId = event.data?.subscription_id ??
            event.data?.subscription_details?.subscription_id;
        await this.prisma.webhookEvent.createMany({
            data: [
                {
                    eventId,
                    eventType: event.type,
                    status: 'PENDING',
                    payload: { orderId, linkId, vendorId, subscriptionId },
                },
            ],
            skipDuplicates: true,
        });
        const previous = await this.prisma.webhookEvent.findUnique({
            where: { eventId },
            select: { status: true },
        });
        if (previous?.status === 'SUCCESS')
            return { received: true };
        try {
            const settlementStatus = settlementEvents.get(event.type);
            if (settlementStatus && event.data?.settlement) {
                const row = event.data.settlement;
                await this.saveSettlement({
                    vendorId: row.vendor_id,
                    settlementId: String(row.settlement_id),
                    status: settlementStatus,
                    amount: cashfreePaise(row.amount_settled ?? row.settlement_amount),
                    utr: row.utr ?? null,
                    at: event.event_time
                        ? new Date(event.event_time)
                        : new Date(Number(timestamp)),
                });
            }
            else if (event.type === 'PAYMENT_LINK_EVENT' &&
                linkId &&
                uuid.test(linkId)) {
                const payment = await this.prisma.payment.findFirst({
                    where: { mode: 'CASHFREE', paymentLinkId: linkId },
                    select: { id: true },
                });
                if (payment)
                    await this.reconcileLink(payment.id);
            }
            else if (event.type === 'PAYMENT_SUCCESS_WEBHOOK' && orderId) {
                const payment = await this.prisma.payment.findFirst({
                    where: {
                        mode: 'CASHFREE',
                        cashfreeOrderId: orderId,
                        paymentLinkId: null,
                        cashfreeMandateId: null,
                    },
                    select: { id: true },
                });
                if (payment)
                    await this.reconcilePayment(payment.id);
            }
            else if (event.type === 'SUBSCRIPTION_REFUND_STATUS' &&
                event.data?.payment_id &&
                uuid.test(event.data.payment_id) &&
                event.data.refund_id) {
                await this.reconcileSubscriptionRefund(event.data.payment_id, event.data.refund_id);
            }
            else if (event.type.startsWith('SUBSCRIPTION_') &&
                subscriptionId?.startsWith('pg_')) {
                await this.autopay.synchronize(subscriptionId);
                const chargeId = event.data?.payment_id;
                if (chargeId &&
                    uuid.test(chargeId) &&
                    event.data?.payment_type === 'CHARGE')
                    await this.reconcilePayment(chargeId);
            }
            else if (orderId && event.type.includes('REFUND')) {
                const payment = await this.prisma.payment.findUnique({
                    where: { cashfreeOrderId: orderId },
                    select: { id: true },
                });
                if (payment)
                    await this.reconcileRefunds(payment.id);
            }
            await this.prisma.webhookEvent.update({
                where: { eventId },
                data: { status: 'SUCCESS', error: null, processedAt: new Date() },
            });
        }
        catch (error) {
            await this.prisma.webhookEvent.updateMany({
                where: { eventId, status: { not: 'SUCCESS' } },
                data: {
                    status: 'FAILED',
                    error: 'Cashfree event requires reconciliation',
                },
            });
            throw error;
        }
        return { received: true };
    }
    async reconcileLink(id) {
        const payment = await this.prisma.payment.findFirst({
            where: { id, mode: 'CASHFREE' },
            include: { cashfreeSplit: true },
        });
        if (!payment?.cashfreeSplit)
            throw new NotFoundException('Cashfree payment not found');
        if (!payment.paymentLinkId)
            return;
        let link;
        try {
            link = await this.gateway.getLink(payment.paymentLinkId);
        }
        catch (error) {
            if (error instanceof CashfreeApiError &&
                error.providerStatus === 404 &&
                payment.paymentLinkExpiresAt &&
                payment.paymentLinkExpiresAt < new Date()) {
                await this.prisma.payment.updateMany({
                    where: { id, status: 'PENDING', paymentLinkUrl: null },
                    data: { status: 'EXPIRED', version: { increment: 1 } },
                });
                return;
            }
            throw error;
        }
        if (link.link_id !== payment.paymentLinkId ||
            link.link_currency !== 'INR' ||
            cashfreePaise(link.link_amount) !== payment.amount)
            throw new BadGatewayException('Cashfree link identity, amount or currency has changed');
        if (link.link_status === 'PAID') {
            const orders = await this.gateway.getLinkOrders(link.link_id);
            const paid = orders.filter((order) => order.order_status === 'PAID');
            if (paid.length !== 1)
                throw new ConflictException('Cashfree link needs reconciliation for its paid orders');
            const orderId = paid[0].order_id;
            await this.captureRentOrder(id, orderId);
        }
        else if (terminalLink.includes(link.link_status)) {
            await this.prisma.payment.updateMany({
                where: { id, status: 'PENDING' },
                data: {
                    status: link.link_status === 'EXPIRED' ? 'EXPIRED' : 'FAILED',
                    version: { increment: 1 },
                },
            });
        }
    }
    async reconcileOrder(id, orderId) {
        const payment = await this.prisma.payment.findUniqueOrThrow({
            where: { id },
        });
        const order = await this.gateway
            .getOrder(orderId)
            .catch((error) => {
            if (error instanceof CashfreeApiError &&
                error.providerStatus === 404 &&
                payment.paymentLinkExpiresAt &&
                payment.paymentLinkExpiresAt <= new Date())
                return null;
            throw error;
        });
        if (order &&
            (order.order_id !== orderId ||
                order.order_currency !== 'INR' ||
                cashfreePaise(order.order_amount) !== payment.amount))
            throw new BadGatewayException('Cashfree order identity, amount or currency has changed');
        if (order?.order_status === 'PAID') {
            await this.captureRentOrder(id, orderId);
        }
        else if (!order ||
            ['EXPIRED', 'TERMINATED'].includes(order.order_status)) {
            await this.prisma.payment.updateMany({
                where: { id, status: 'PENDING' },
                data: {
                    status: order?.order_status === 'TERMINATED' ? 'FAILED' : 'EXPIRED',
                    version: { increment: 1 },
                },
            });
        }
    }
    async captureRentOrder(id, orderId) {
        const attempts = await this.gateway.getPayments(orderId);
        const captured = attempts.filter((attempt) => attempt.order_id === orderId && attempt.payment_status === 'SUCCESS');
        if (captured.length !== 1)
            throw new ConflictException('Cashfree order needs reconciliation for its captured payments');
        const success = captured[0];
        const capturedAt = new Date(success.payment_completion_time ?? success.payment_time);
        if (!String(success.cf_payment_id ?? '') ||
            Number.isNaN(capturedAt.getTime()))
            throw new BadGatewayException('Cashfree did not return the expected capture details');
        const recorded = await this.payments.captureOnlinePayment({
            cashfreeIntentId: id,
            orderId,
            gatewayPaymentId: String(success.cf_payment_id),
            amount: cashfreePaise(success.payment_amount),
            currency: success.payment_currency,
            channel: 'FALLBACK_LINK',
            capturedAt,
        });
        if (recorded?.status === 'CONFIRMED')
            await this.notifications.confirm(recorded.id);
    }
    async reconcilePayment(id) {
        let payment = await this.prisma.payment.findFirst({
            where: { id, mode: 'CASHFREE' },
        });
        if (!payment)
            throw new NotFoundException('Cashfree payment not found');
        if (!payment.cashfreePaymentId) {
            if (payment.cashfreeMandateId)
                await this.autopay.reconcileCharge(id);
            else if (payment.paymentLinkId)
                await this.reconcileLink(id);
            else if (payment.cashfreeOrderId)
                await this.reconcileOrder(id, payment.cashfreeOrderId);
            payment = await this.prisma.payment.findUniqueOrThrow({ where: { id } });
        }
        if (payment.status === 'CONFIRMED')
            await this.notifications.confirm(id);
        if (payment.status === 'FAILED' &&
            payment.cashfreeMandateId &&
            payment.cashfreeChargeSentAt) {
            await this.notifications.sendPaymentStage({
                paymentId: id,
                templateName: 'rent_autopay_failed_fallback',
                key: id,
                values: async () => {
                    const link = await this.links
                        .create(payment.residentId, payment.organizationId)
                        .catch(() => null);
                    return [
                        rentTemplateAmount(payment.amount),
                        'Autopay debit could not be completed',
                        link?.paymentLink ?? 'Contact your property manager',
                    ];
                },
            });
        }
        if (payment.cashfreeOrderId && payment.cashfreePaymentId) {
            const work = [
                this.reconcileSettlement(id, payment.cashfreeOrderId, payment.cashfreePaymentId),
            ];
            if (!payment.cashfreeMandateId)
                work.push(this.reconcileRefunds(id));
            const results = await Promise.allSettled(work);
            const failure = results.find((result) => result.status === 'rejected');
            if (failure)
                throw failure.reason;
        }
    }
    async reconcileSettlement(id, orderId, paymentId) {
        let result;
        try {
            result = await this.gateway.getVendorOrder(orderId);
        }
        catch (error) {
            if (error instanceof CashfreeApiError && error.providerStatus === 404)
                return;
            throw error;
        }
        if (!result.settlement)
            return;
        if (String(result.settlement.cf_payment_id) !== paymentId ||
            result.settlement.order_currency !== 'INR')
            throw new BadGatewayException('Cashfree settlement references a different payment');
        const split = await this.prisma.cashfreeRentSplit.findUniqueOrThrow({
            where: { paymentId: id },
        });
        const vendor = result.vendors?.find((row) => row.vendor_id === split.vendorId);
        const settlementId = vendor?.settlement_id
            ? String(vendor.settlement_id)
            : null;
        if (!vendor || !settlementId)
            return;
        const key = { vendorId: split.vendorId, settlementId };
        const recorded = await this.prisma.cashfreeVendorSettlement.findUnique({
            where: { vendorId_settlementId: key },
        });
        let reconciledAmount = null;
        let checkedReport = false;
        const numericId = Number(settlementId);
        if (!recorded &&
            Number.isSafeInteger(numericId) &&
            numericId > 0 &&
            (!split.reconciledAt ||
                split.reconciledAt < new Date(Date.now() - 60 * 60_000))) {
            try {
                checkedReport = true;
                const report = await this.gateway.getVendorSettlementEntries(numericId);
                const matching = report.data?.find((entry) => entry.merchant_order_id === orderId &&
                    entry.merchant_vendor_id === split.vendorId &&
                    String(entry.settlement_id) === settlementId &&
                    entry.settled &&
                    entry.settlement_utr &&
                    entry.currency === 'INR' &&
                    entry.type === 'transaction');
                if (matching)
                    reconciledAmount = cashfreePaise(matching.amount);
            }
            catch (error) {
                if (!(error instanceof CashfreeApiError) ||
                    ![400, 404].includes(error.providerStatus))
                    throw error;
            }
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT pg_advisory_xact_lock(hashtextextended(${split.vendorId + ':' + settlementId}, 0))::text`;
            const settlement = await tx.cashfreeVendorSettlement.findUnique({
                where: { vendorId_settlementId: key },
            });
            const retained = split.settlementId === settlementId && split.status === 'COMPLETED'
                ? split.settledAmount
                : null;
            const amount = reconciledAmount ?? retained;
            const status = settlement?.status ?? (amount === null ? 'PROCESSING' : 'COMPLETED');
            await tx.cashfreeRentSplit.update({
                where: { paymentId: id },
                data: {
                    settlementId,
                    reconciledAt: settlement || checkedReport ? new Date() : split.reconciledAt,
                    status,
                    settledAmount: status === 'COMPLETED'
                        ? (amount ?? cashfreePaise(vendor.settlement_amount))
                        : null,
                },
            });
        });
    }
    async saveSettlement(input) {
        if (!input.vendorId ||
            !/^\d+$/.test(input.settlementId) ||
            Number.isNaN(input.at.getTime()))
            throw new BadGatewayException('Cashfree settlement information is incomplete');
        if (!(await this.prisma.landlordPayoutAccount.findUnique({
            where: { cashfreeVendorId: input.vendorId },
            select: { id: true },
        })))
            return;
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT pg_advisory_xact_lock(hashtextextended(${input.vendorId + ':' + input.settlementId}, 0))::text`;
            const key = {
                vendorId: input.vendorId,
                settlementId: input.settlementId,
            };
            const prior = await tx.cashfreeVendorSettlement.findUnique({
                where: { vendorId_settlementId: key },
            });
            if (prior &&
                (prior.eventAt > input.at ||
                    (prior.status === 'REVERSED' && input.status !== 'REVERSED') ||
                    (prior.status === 'COMPLETED' &&
                        !['COMPLETED', 'REVERSED'].includes(input.status))))
                return;
            const data = {
                status: input.status,
                amount: input.amount,
                bankReference: input.utr,
                eventAt: input.at,
            };
            await tx.cashfreeVendorSettlement.upsert({
                where: { vendorId_settlementId: key },
                create: { ...key, ...data },
                update: data,
            });
            await tx.cashfreeRentSplit.updateMany({
                where: key,
                data: {
                    status: input.status,
                    ...(input.status === 'COMPLETED' ? {} : { settledAmount: null }),
                    reconciledAt: null,
                },
            });
        });
    }
    async reconcileRefunds(id) {
        const payment = await this.prisma.payment.findFirst({
            where: { id, mode: 'CASHFREE' },
            include: { cashfreeSplit: true },
        });
        if (!payment?.cashfreeSplit ||
            !payment.cashfreeOrderId ||
            !payment.cashfreePaymentId)
            throw new ConflictException('Cashfree capture has not been recorded');
        const rows = await this.gateway.getRefunds(payment.cashfreeOrderId);
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            for (const refund of rows) {
                if (String(refund.cf_payment_id) !== payment.cashfreePaymentId ||
                    refund.refund_currency !== 'INR')
                    continue;
                if (!String(refund.cf_refund_id ?? '') || !refund.refund_status)
                    throw new BadGatewayException('Cashfree did not return the expected refund references');
                const providerId = String(refund.cf_refund_id);
                const amount = cashfreePaise(refund.refund_amount);
                const existing = uuid.test(refund.refund_id)
                    ? await tx.cashfreeRentRefund.findFirst({
                        where: { id: refund.refund_id, paymentId: id },
                    })
                    : null;
                const ownerAmount = refund.refund_splits
                    ?.filter((entry) => entry.vendor_id === payment.cashfreeSplit.vendorId)
                    .reduce((sum, entry) => sum + cashfreePaise(entry.amount), 0) ??
                    existing?.ownerAmount ??
                    null;
                const data = { amount, ownerAmount, status: refund.refund_status };
                if (existing) {
                    if (existing.status !== 'SUCCESS' || data.status === 'SUCCESS')
                        await tx.cashfreeRentRefund.update({
                            where: { id: existing.id },
                            data: { ...data, providerId },
                        });
                }
                else {
                    const prior = await tx.cashfreeRentRefund.findUnique({
                        where: { providerId },
                    });
                    if (!prior || prior.status !== 'SUCCESS' || data.status === 'SUCCESS')
                        await tx.cashfreeRentRefund.upsert({
                            where: { providerId },
                            create: { ...data, paymentId: id, providerId },
                            update: data,
                        });
                }
            }
        });
        await this.applyRefunds(payment, payment.cashfreePaymentId);
    }
    async reconcileSubscriptionRefund(id, refundId) {
        await this.autopay.reconcileCharge(id);
        const payment = await this.prisma.payment.findUnique({
            where: { id },
            include: {
                cashfreeMandate: { select: { cashfreeSubscriptionId: true } },
            },
        });
        const subscription = payment?.cashfreeMandate?.cashfreeSubscriptionId;
        if (!payment || !subscription)
            return;
        if (!payment.cashfreePaymentId)
            throw new ConflictException('Cashfree subscription capture is awaiting reconciliation');
        const refund = await this.gateway.request('/subscriptions/' +
            encodeURIComponent(subscription) +
            '/refunds/' +
            encodeURIComponent(refundId));
        if (refund.refund_id !== refundId ||
            refund.payment_id !== id ||
            String(refund.cf_payment_id) !== payment.cashfreePaymentId)
            throw new BadGatewayException('Cashfree subscription refund has different payment references');
        const providerId = String(refund.cf_refund_id);
        const status = refund.refund_status;
        const amount = cashfreePaise(refund.refund_amount);
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            const prior = await tx.cashfreeRentRefund.findUnique({
                where: { providerId },
            });
            if (prior?.status === 'SUCCESS')
                return;
            await tx.cashfreeRentRefund.upsert({
                where: { providerId },
                create: { paymentId: id, providerId, amount, status },
                update: { amount, status },
            });
        });
        await this.applyRefunds(payment, payment.cashfreePaymentId);
    }
    async applyRefunds(payment, gatewayPaymentId) {
        const successful = await this.prisma.cashfreeRentRefund.findMany({
            where: { paymentId: payment.id, status: 'SUCCESS' },
            select: { id: true, amount: true, providerId: true },
        });
        const total = successful.reduce((sum, row) => sum + row.amount, 0);
        if (!total)
            return;
        await this.payments.reverseGatewayAllocations(payment, gatewayPaymentId, total);
        for (const refund of successful) {
            await this.notifications.sendPaymentStage({
                paymentId: payment.id,
                templateName: 'rent_refund_confirmation',
                key: refund.id,
                values: [
                    rentTemplateAmount(refund.amount),
                    refund.providerId ?? refund.id,
                ],
            });
        }
    }
    async refund(id, input, actor) {
        if (await this.prisma.payment.findFirst({
            where: { id, cashfreeMandateId: { not: null } },
            select: { id: true },
        }))
            throw new ConflictException('Subscription refunds require Cashfree support for vendor adjustments');
        await this.reconcileRefunds(id);
        const { payment, refund } = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            const payment = await tx.payment.findUniqueOrThrow({
                where: { id },
                include: { cashfreeSplit: true },
            });
            const previous = await tx.cashfreeRentRefund.findUnique({
                where: { id: input.idempotencyKey },
            });
            if (previous &&
                (previous.paymentId !== id ||
                    previous.amount !== input.amount ||
                    previous.reason !== input.reason))
                throw new ConflictException('This refund request ID is already in use');
            if (previous)
                return { payment, refund: previous };
            const split = payment.cashfreeSplit;
            const prior = await tx.cashfreeRentRefund.findMany({
                where: { paymentId: id, status: { in: refundReserved } },
                select: { amount: true, ownerAmount: true },
            });
            if (prior.some((row) => row.ownerAmount === null))
                throw new ConflictException('A provider refund is missing its owner adjustment and requires reconciliation');
            const reserved = prior.reduce((sum, row) => sum + row.amount, 0);
            const ownerReserved = prior.reduce((sum, row) => sum + (row.ownerAmount ?? 0), 0);
            if (reserved + input.amount > payment.amount)
                throw new ConflictException('Refund amount exceeds the remaining balance');
            const remainingOwner = split.ownerAmount - ownerReserved;
            const remainingMerchant = payment.amount - reserved - remainingOwner;
            if (remainingOwner < 0 || remainingMerchant < 0)
                throw new ConflictException('The recorded refund allocations require reconciliation');
            const proportion = BigInt(remainingOwner) * BigInt(input.amount);
            const denominator = BigInt(payment.amount - reserved);
            const ownerAmount = Number((proportion + denominator / 2n) / denominator);
            const refund = await tx.cashfreeRentRefund.create({
                data: {
                    id: input.idempotencyKey,
                    paymentId: id,
                    amount: input.amount,
                    ownerAmount,
                    reason: input.reason,
                    status: 'REQUESTED',
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: payment.organizationId,
                    userId: actor,
                    action: 'cashfree.refund.requested',
                    entityType: 'Payment',
                    entityId: id,
                    metadata: { refundId: refund.id, amount: refund.amount, ownerAmount },
                },
            });
            return { payment, refund };
        });
        if (refund.status !== 'REQUESTED')
            return refund;
        const result = await this.gateway.createRefund(payment.cashfreeOrderId, refund.id, refund.amount, payment.cashfreeSplit.vendorId, refund.ownerAmount);
        if (result.refund_id !== refund.id ||
            !String(result.cf_refund_id ?? '') ||
            !result.refund_status ||
            cashfreePaise(result.refund_amount) !== refund.amount ||
            result.refund_currency !== 'INR' ||
            String(result.cf_payment_id) !== payment.cashfreePaymentId)
            throw new BadGatewayException('Cashfree did not confirm the requested refund');
        await this.prisma.cashfreeRentRefund.updateMany({
            where: { id: refund.id, status: 'REQUESTED' },
            data: {
                providerId: String(result.cf_refund_id),
                status: result.refund_status,
            },
        });
        if (result.refund_status === 'SUCCESS')
            await this.reconcileRefunds(id);
        return this.prisma.cashfreeRentRefund.findUniqueOrThrow({
            where: { id: refund.id },
        });
    }
    async applyDisputedCapture(id, reviewer, reason) {
        const payment = await this.prisma.payment.findFirst({
            where: { id, mode: 'CASHFREE', cashfreeMandateId: null },
            include: { cashfreeSplit: true },
        });
        if (!payment?.cashfreeOrderId ||
            !payment.cashfreePaymentId ||
            !payment.cashfreeSplit)
            throw new ConflictException('A confirmed Cashfree order and owner split are required');
        if (payment.status === 'CONFIRMED')
            return { status: payment.status };
        if (payment.status !== 'DISPUTED' ||
            payment.cashfreeSplit.ownerAmount +
                payment.cashfreeSplit.commissionAmount !==
                payment.amount)
            throw new ConflictException('The captured amount does not match the original split');
        const captured = (await this.gateway.getPayments(payment.cashfreeOrderId)).find((attempt) => String(attempt.cf_payment_id) === payment.cashfreePaymentId &&
            attempt.order_id === payment.cashfreeOrderId &&
            attempt.payment_status === 'SUCCESS' &&
            attempt.payment_currency === 'INR' &&
            cashfreePaise(attempt.payment_amount) === payment.amount);
        if (!captured)
            throw new ConflictException('Cashfree did not verify the captured amount');
        await this.reconcileRefunds(id);
        const applied = await this.payments.allocateReviewedCapture(payment, reviewer, reason);
        await this.notifications.confirm(id);
        return { status: applied.status };
    }
    async cancelLink(id, actor) {
        const payment = await this.prisma.payment.findFirst({
            where: {
                id,
                mode: 'CASHFREE',
                status: 'PENDING',
                cashfreeMandateId: null,
                OR: [
                    { paymentLinkId: { not: null } },
                    { cashfreeOrderId: { not: null } },
                ],
            },
        });
        if (!payment)
            throw new NotFoundException('Pending Cashfree checkout not found');
        if (payment.paymentLinkId) {
            await this.gateway.request('/links/' + encodeURIComponent(payment.paymentLinkId) + '/cancel', { method: 'POST' });
            await this.reconcileLink(id);
        }
        else {
            const orderId = payment.cashfreeOrderId;
            const order = await this.gateway
                .terminateOrder(orderId)
                .catch(() => this.gateway.getOrder(orderId));
            if (order.order_id === orderId &&
                order.order_status === 'TERMINATION_REQUESTED')
                return { cancelled: false, status: 'TERMINATION_REQUESTED' };
            await this.reconcileOrder(id, orderId);
        }
        const confirmed = await this.prisma.payment.findUniqueOrThrow({
            where: { id },
            select: { status: true, cashfreePaymentId: true },
        });
        if (!['FAILED', 'EXPIRED'].includes(confirmed.status) ||
            confirmed.cashfreePaymentId)
            throw new ConflictException('Cashfree has not confirmed cancellation of this link');
        await this.prisma.auditLog.create({
            data: {
                organizationId: payment.organizationId,
                userId: actor,
                action: 'cashfree.payment_link.cancelled',
                entityType: 'Payment',
                entityId: id,
            },
        });
        return { cancelled: true };
    }
    async report(query) {
        const where = {
            mode: 'CASHFREE',
            organizationId: query.organizationId,
        };
        const captured = { ...where, cashfreePaymentId: { not: null } };
        const [rows, total, payments, splits, refunds, bankSettlements] = await this.prisma.$transaction([
            this.prisma.payment.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                select: {
                    id: true,
                    status: true,
                    amount: true,
                    notes: true,
                    organizationId: true,
                    createdAt: true,
                    capturedAt: true,
                    cashfreeOrderId: true,
                    cashfreePaymentId: true,
                    cashfreeMandateId: true,
                    paymentLinkId: true,
                    paymentLinkExpiresAt: true,
                    gatewayRefundedAmount: true,
                    resident: { select: { firstName: true } },
                    cashfreeSplit: true,
                    cashfreeRefunds: {
                        select: {
                            id: true,
                            amount: true,
                            ownerAmount: true,
                            status: true,
                            createdAt: true,
                        },
                    },
                },
            }),
            this.prisma.payment.count({ where }),
            this.prisma.payment.groupBy({
                by: ['status'],
                where,
                _count: true,
                _sum: { amount: true, gatewayRefundedAmount: true },
            }),
            this.prisma.cashfreeRentSplit.groupBy({
                by: ['status'],
                where: { payment: captured },
                _count: true,
                _sum: {
                    commissionAmount: true,
                    ownerAmount: true,
                    settledAmount: true,
                },
            }),
            this.prisma.cashfreeRentRefund.groupBy({
                by: ['status'],
                where: { payment: where },
                _count: true,
                _sum: { amount: true, ownerAmount: true },
            }),
            this.prisma.$queryRaw `
        SELECT s.status::text AS status, SUM(s.amount)::float8 AS amount, COUNT(*)::int AS count
        FROM cashfree_vendor_settlements s
        JOIN landlord_payout_accounts a ON a.cashfree_vendor_id = s.vendor_id
        WHERE ${query.organizationId ? Prisma.sql `a.organization_id = ${query.organizationId}::uuid` : Prisma.sql `TRUE`}
        GROUP BY s.status
      `,
        ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
        return {
            ...buildOffsetResponse(rows, total, query.page, query.limit),
            summary: { payments, splits, refunds, bankSettlements },
        };
    }
    async reconcileBatch() {
        if (!this.gateway.isConfigured())
            return;
        const cutoff = new Date(Date.now() - 15 * 60_000);
        const batch = await this.prisma.payment.findMany({
            where: {
                mode: 'CASHFREE',
                cashfreeSplit: { isNot: null },
                OR: [
                    { status: 'PENDING', updatedAt: { lt: cutoff } },
                    {
                        status: 'FAILED',
                        cashfreeMandateId: { not: null },
                        cashfreeChargeSentAt: { not: null },
                        updatedAt: { lt: cutoff },
                        createdAt: { gt: new Date(Date.now() - 7 * 86400_000) },
                    },
                    {
                        status: 'CONFIRMED',
                        cashfreePaymentId: { not: null },
                        cashfreeConfirmationAt: null,
                    },
                    {
                        mode: 'CASHFREE',
                        cashfreeOrderId: { not: null },
                        cashfreeMandateId: null,
                        capturedAt: { gt: new Date(Date.now() - 7 * 86400_000) },
                        updatedAt: { lt: new Date(Date.now() - 12 * 60 * 60_000) },
                    },
                    {
                        cashfreePaymentId: { not: null },
                        updatedAt: { lt: cutoff },
                        cashfreeSplit: {
                            OR: [
                                { status: { in: ['PENDING', 'PROCESSING', 'FAILED'] } },
                                { reconciledAt: null },
                            ],
                        },
                    },
                    {
                        updatedAt: { lt: cutoff },
                        cashfreeRefunds: {
                            some: {
                                status: {
                                    in: ['REQUESTED', 'PENDING', 'PENDING_APPROVAL', 'ONHOLD'],
                                },
                            },
                        },
                    },
                ],
            },
            orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
            select: { id: true },
            take: 80,
        });
        for (let start = 0; start < batch.length; start += 5) {
            await Promise.all(batch.slice(start, start + 5).map(async ({ id }) => {
                try {
                    await this.reconcilePayment(id);
                }
                catch {
                    this.logger.warn('Cashfree reconciliation requires another attempt for payment ' +
                        id);
                }
                finally {
                    await this.prisma.payment.updateMany({
                        where: { id },
                        data: { updatedAt: new Date() },
                    });
                }
            }));
        }
    }
};
CashfreeRentService = CashfreeRentService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        CashfreeAdapter,
        PaymentsService,
        RentNotificationsService,
        CashfreeAutopayService,
        MoneyLinksService])
], CashfreeRentService);
export { CashfreeRentService };
//# sourceMappingURL=cashfree-rent.service.js.map