var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { RazorpayAdapter } from '../infrastructure/razorpay.adapter.js';
import { NotFoundError, UnauthorizedError, ConflictError, } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { dateKeyInTimeZone, resolveDatePresetRange, } from '../../../common/time/property-date.js';
import { paymentPropertyScope } from '../domain/collection-lines.js';
import { Monetary } from '../domain/monetary.js';
import { Prisma } from '@prisma/client';
let PaymentsService = class PaymentsService {
    prisma;
    razorpayAdapter;
    constructor(prisma, razorpayAdapter) {
        this.prisma = prisma;
        this.razorpayAdapter = razorpayAdapter;
    }
    async recordPayment(dto, orgId, userId) {
        const resident = await this.prisma.resident.findFirst({
            where: { id: dto.residentId, organizationId: orgId },
            include: { property: true },
        });
        if (!resident) {
            throw new NotFoundError('Resident', dto.residentId);
        }
        if (dto.idempotencyKey) {
            const existing = await this.prisma.payment.findUnique({
                where: { idempotencyKey: dto.idempotencyKey },
            });
            if (existing) {
                throw new ConflictError('A payment with this idempotency key has already been recorded');
            }
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${resident.id}::uuid FOR UPDATE`;
            const payment = await tx.payment.create({
                data: {
                    organizationId: orgId,
                    residentId: dto.residentId,
                    billingRecordId: dto.billingRecordId,
                    amount: dto.amount,
                    status: 'CONFIRMED',
                    mode: dto.mode,
                    collectionDate: dto.collectionDate,
                    reference: dto.reference,
                    notes: dto.notes,
                    proofUrl: dto.proofUrl,
                    recordedBy: userId,
                    idempotencyKey: dto.idempotencyKey,
                },
            });
            await this.allocatePayment(tx, resident.id, dto.amount, dto.billingRecordId, payment.id);
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'payment.record_offline',
                    entityType: 'Payment',
                    entityId: payment.id,
                    metadata: { amount: dto.amount, mode: dto.mode },
                },
            });
            return this.formatReceipt(payment, resident);
        });
    }
    async allocatePayment(tx, residentId, amount, targetBillingRecordId, paymentId, collectionType = 'MANUAL_COLLECTION', paidAt = new Date(), propertyId) {
        const records = await tx.billingRecord.findMany({
            where: {
                residentId,
                propertyId: propertyId ?? undefined,
                status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
            },
            orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        });
        if (targetBillingRecordId) {
            const targetIndex = records.findIndex((b) => b.id === targetBillingRecordId);
            if (targetIndex < 0)
                throw new ConflictError('The selected charge is not payable for this tenant');
            records.unshift(...records.splice(targetIndex, 1));
        }
        let remaining = amount;
        const updates = [];
        const allocations = [];
        const settled = [];
        for (const bill of records) {
            if (remaining <= 0)
                break;
            const allocated = Math.min(remaining, Math.max(0, bill.amount - bill.paidAmount));
            if (allocated <= 0)
                continue;
            remaining -= allocated;
            const paid = bill.paidAmount + allocated, status = paid === bill.amount ? 'PAID' : 'PARTIALLY_PAID';
            updates.push(Prisma.sql `(${bill.id}::uuid,${bill.version}::int,${paid}::int,${status}::billing_status)`);
            if (paymentId)
                allocations.push({
                    paymentId,
                    billingRecordId: bill.id,
                    amount: allocated,
                    dueBeforePayment: bill.amount - bill.paidAmount,
                });
            if (status === 'PAID')
                settled.push(bill.id);
        }
        if (remaining > 0)
            throw new ConflictError('Payment exceeds outstanding dues; reload the tenant balance');
        if (updates.length) {
            const count = await tx.$executeRaw(Prisma.sql `UPDATE billing_records b SET paid_amount=v.paid,status=v.status,version=b.version+1,updated_at=NOW() FROM (VALUES ${Prisma.join(updates)}) AS v(id,version,paid,status) WHERE b.id=v.id AND b.version=v.version AND b.resident_id=${residentId}::uuid`);
            if (count !== updates.length)
                throw new ConflictError('Dues changed during payment allocation; retry after reloading');
        }
        if (allocations.length)
            await tx.paymentAllocation.createMany({ data: allocations });
        if (settled.length)
            await tx.rentInvoice.updateMany({
                where: {
                    billingRecordId: { in: settled },
                    status: { in: ['PENDING', 'FAILED'] },
                },
                data: {
                    status: 'PAID',
                    paidAt,
                    collectionType,
                },
            });
    }
    async captureOnlinePayment(input) {
        if (!input.orderId &&
            !input.linkId &&
            !input.qrId &&
            !input.cashfreeIntentId)
            return;
        const cashfree = Boolean(input.cashfreeIntentId);
        const capturedAt = input.capturedAt ?? new Date();
        const instrument = input.qrId
            ? { gatewayQrId: input.qrId }
            : input.linkId
                ? { paymentLinkId: input.linkId }
                : { razorpayOrderId: input.orderId };
        const validReference = input.referenceId &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.referenceId);
        const recovery = input.qrId
            ? { gatewayQrId: null, notes: 'Money payment QR' }
            : input.linkId
                ? { paymentLinkId: null, notes: 'Money payment link' }
                : { razorpayOrderId: null, notes: 'Razorpay Checkout' };
        const payment = await this.prisma.payment.findFirst({
            where: cashfree
                ? {
                    mode: 'CASHFREE',
                    id: input.cashfreeIntentId,
                    cashfreeSplit: { isNot: null },
                }
                : {
                    mode: 'RAZORPAY',
                    OR: [
                        instrument,
                        ...(validReference
                            ? [{ id: input.referenceId, ...recovery }]
                            : []),
                    ],
                },
            include: {
                resident: {
                    select: { property: { select: { id: true, timezone: true } } },
                },
            },
        });
        if (!payment)
            return;
        if (!Number.isSafeInteger(input.amount) ||
            input.amount <= 0 ||
            input.currency !== 'INR')
            throw new UnauthorizedError('Captured amount or currency does not match the payment intent');
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${payment.residentId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${payment.id}::uuid FOR UPDATE`;
            const current = await tx.payment.findUniqueOrThrow({
                where: { id: payment.id },
            });
            if ((input.orderId &&
                (cashfree ? current.cashfreeOrderId : current.razorpayOrderId) &&
                (cashfree ? current.cashfreeOrderId : current.razorpayOrderId) !==
                    input.orderId) ||
                (input.linkId &&
                    current.paymentLinkId &&
                    current.paymentLinkId !== input.linkId) ||
                (input.qrId &&
                    current.gatewayQrId &&
                    current.gatewayQrId !== input.qrId))
                throw new UnauthorizedError('Captured instrument does not match the payment intent');
            const previous = await tx.payment.findUnique({
                where: cashfree
                    ? { cashfreePaymentId: input.gatewayPaymentId }
                    : { razorpayPaymentId: input.gatewayPaymentId },
            });
            if (previous) {
                if (cashfree &&
                    previous.id !== current.id &&
                    previous.reference !== current.id)
                    throw new ConflictError('The Cashfree capture already belongs to another payment intent');
                return previous;
            }
            const property = current.capturePropertyId &&
                current.capturePropertyId !== payment.resident?.property.id
                ? await tx.property.findFirst({
                    where: {
                        id: current.capturePropertyId,
                        organizationId: current.organizationId,
                    },
                    select: { timezone: true },
                })
                : payment.resident?.property;
            const timezone = property?.timezone ?? 'Asia/Kolkata';
            const collectionDate = new Date(`${dateKeyInTimeZone(capturedAt, timezone)}T00:00:00.000Z`);
            const capture = {
                capturedAt,
                collectionDate,
                capturePropertyId: current.capturePropertyId ?? payment.resident?.property.id,
                ...(cashfree
                    ? { cashfreePaymentId: input.gatewayPaymentId }
                    : {
                        capturePlatformFee: 0,
                        razorpayPaymentId: input.gatewayPaymentId,
                    }),
            };
            if (current.razorpayPaymentId ||
                current.cashfreePaymentId ||
                ['CONFIRMED', 'DISPUTED', 'REFUNDED'].includes(current.status)) {
                const extra = await tx.payment.create({
                    data: {
                        ...capture,
                        organizationId: current.organizationId,
                        residentId: current.residentId,
                        amount: input.amount,
                        mode: current.mode,
                        status: 'DISPUTED',
                        reference: current.id,
                        notes: 'Additional gateway capture for an already settled payment intent',
                    },
                });
                await tx.auditLog.create({
                    data: {
                        organizationId: current.organizationId,
                        action: 'payment.reconciliation_required',
                        entityType: 'Payment',
                        entityId: extra.id,
                        metadata: { originalPaymentId: current.id, amount: input.amount },
                    },
                });
                return extra;
            }
            const balance = await tx.billingRecord.aggregate({
                where: {
                    organizationId: current.organizationId,
                    residentId: current.residentId,
                    propertyId: capture.capturePropertyId ?? undefined,
                    status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                },
                _sum: { amount: true, paidAmount: true },
            });
            const due = (balance._sum.amount ?? 0) - (balance._sum.paidAmount ?? 0);
            const target = current.billingRecordId
                ? await tx.billingRecord.findFirst({
                    where: {
                        id: current.billingRecordId,
                        residentId: current.residentId,
                        propertyId: capture.capturePropertyId ?? undefined,
                        organizationId: current.organizationId,
                        status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                    },
                })
                : null;
            const status = input.amount !== current.amount ||
                due < current.amount ||
                (current.billingRecordId &&
                    (!target || target.amount - target.paidAmount < current.amount))
                ? 'DISPUTED'
                : 'CONFIRMED';
            if (status === 'CONFIRMED')
                await this.allocatePayment(tx, current.residentId, current.amount, current.billingRecordId, current.id, input.channel ??
                    (input.linkId ? 'FALLBACK_LINK' : 'MANUAL_COLLECTION'), capturedAt, capture.capturePropertyId);
            const updated = await tx.payment.update({
                where: { id: current.id, version: current.version },
                data: {
                    status,
                    ...capture,
                    amount: input.amount,
                    ...(input.orderId
                        ? cashfree
                            ? { cashfreeOrderId: input.orderId }
                            : { razorpayOrderId: input.orderId }
                        : {}),
                    ...(input.linkId ? { paymentLinkId: input.linkId } : {}),
                    ...(input.qrId ? { gatewayQrId: input.qrId } : {}),
                    version: { increment: 1 },
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: current.organizationId,
                    action: status === 'DISPUTED'
                        ? 'payment.reconciliation_required'
                        : 'payment.gateway_captured',
                    entityType: 'Payment',
                    entityId: current.id,
                    metadata: {
                        gatewayPaymentId: input.gatewayPaymentId,
                        amount: input.amount,
                        expectedAmount: current.amount,
                    },
                },
            });
            return updated;
        });
    }
    async applyDisputedCapture(id, reviewerId, reason) {
        const payment = await this.prisma.payment.findFirst({
            where: { id, mode: 'RAZORPAY', razorpayPaymentId: { not: null } },
        });
        if (!payment)
            throw new NotFoundError('Captured payment', id);
        if (payment.status === 'CONFIRMED')
            return payment;
        const gateway = await this.razorpayAdapter.fetchPayment(payment.razorpayPaymentId);
        if (gateway.status !== 'captured' ||
            gateway.amount !== payment.amount ||
            gateway.currency !== 'INR' ||
            gateway.amount_refunded !== 0)
            throw new ConflictError('The gateway payment is not eligible for due allocation');
        return this.allocateReviewedCapture(payment, reviewerId, reason);
    }
    async allocateReviewedCapture(payment, reviewerId, reason) {
        const { id } = payment;
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${payment.residentId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            const current = await tx.payment.findUniqueOrThrow({
                where: { id },
                include: { _count: { select: { allocations: true } } },
            });
            if (current.status === 'CONFIRMED')
                return current;
            if (current.status !== 'DISPUTED' ||
                current.gatewayRefundedAmount > 0 ||
                current.amount !== payment.amount ||
                current._count.allocations > 0 ||
                !current.capturePropertyId)
                throw new ConflictError('The payment cannot be applied to current dues');
            const collectionType = current.cashfreeMandateId
                ? 'AUTOPAY'
                : current.paymentLinkId
                    ? 'FALLBACK_LINK'
                    : 'MANUAL_COLLECTION';
            await this.allocatePayment(tx, current.residentId, current.amount, current.billingRecordId, id, collectionType, current.capturedAt ?? current.collectionDate, current.capturePropertyId);
            const updated = await tx.payment.update({
                where: { id, version: current.version },
                data: { status: 'CONFIRMED', version: { increment: 1 } },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: current.organizationId,
                    userId: reviewerId,
                    entityType: 'Payment',
                    entityId: id,
                    action: 'platform_collection.applied_to_dues',
                    metadata: { reason, amount: current.amount },
                },
            });
            return updated;
        });
    }
    async syncGatewayRefund(gatewayPaymentId) {
        const payment = await this.prisma.payment.findUnique({
            where: { razorpayPaymentId: gatewayPaymentId },
        });
        if (!payment) {
            throw new ConflictError('Gateway capture has not been recorded yet');
        }
        const gateway = await this.razorpayAdapter.fetchPayment(gatewayPaymentId);
        const refunded = gateway.amount_refunded;
        if (gateway.currency !== 'INR' ||
            gateway.amount !== payment.amount ||
            refunded === undefined ||
            !Number.isSafeInteger(refunded) ||
            refunded <= 0 ||
            refunded > payment.amount)
            throw new ConflictError('Gateway refund balance is not ready for reconciliation');
        return this.reverseGatewayAllocations(payment, gatewayPaymentId, refunded);
    }
    async reverseAllocationsInTx(tx, current, reverseAmount) {
        let remaining = reverseAmount;
        for (const allocation of current.allocations) {
            if (!remaining)
                break;
            const reversed = Math.min(allocation.amount - allocation.refundedAmount, remaining);
            if (!reversed)
                continue;
            const bill = await tx.billingRecord.findUniqueOrThrow({
                where: { id: allocation.billingRecordId },
            });
            if (bill.paidAmount < reversed || bill.status === 'CANCELLED') {
                throw new ConflictError('Billing record changed and requires refund reconciliation');
            }
            const paidAmount = bill.paidAmount - reversed;
            await tx.billingRecord.update({
                where: { id: bill.id, version: bill.version },
                data: {
                    paidAmount,
                    status: paidAmount > 0 ? 'PARTIALLY_PAID' : 'DUE',
                    version: { increment: 1 },
                },
            });
            await tx.rentInvoice.updateMany({
                where: { billingRecordId: bill.id, status: 'PAID' },
                data: { status: 'PENDING', paidAt: null },
            });
            await tx.paymentAllocation.update({
                where: {
                    paymentId_billingRecordId: {
                        paymentId: current.id,
                        billingRecordId: bill.id,
                    },
                },
                data: { refundedAmount: { increment: reversed } },
            });
            remaining -= reversed;
        }
    }
    async reverseGatewayAllocations(payment, gatewayPaymentId, refunded) {
        if (!Number.isSafeInteger(refunded) ||
            refunded <= 0 ||
            refunded > payment.amount)
            throw new ConflictError('Gateway refund balance is outside the original payment amount');
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${payment.residentId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${payment.id}::uuid FOR UPDATE`;
            const current = await tx.payment.findUniqueOrThrow({
                where: { id: payment.id },
                include: { allocations: { orderBy: { billingRecordId: 'desc' } } },
            });
            if (refunded <= current.gatewayRefundedAmount)
                return;
            const allocated = current.allocations.reduce((sum, item) => sum + item.amount, 0);
            const canReverse = current.status === 'CONFIRMED' && allocated === current.amount;
            if (canReverse) {
                await this.reverseAllocationsInTx(tx, current, refunded - current.gatewayRefundedAmount);
            }
            await tx.payment.update({
                where: { id: payment.id },
                data: {
                    gatewayRefundedAmount: refunded,
                    status: refunded === current.amount &&
                        (canReverse || current.status === 'DISPUTED')
                        ? 'REFUNDED'
                        : canReverse
                            ? 'CONFIRMED'
                            : 'DISPUTED',
                    version: { increment: 1 },
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: current.organizationId,
                    action: 'payment.gateway_refunded',
                    entityType: 'Payment',
                    entityId: current.id,
                    metadata: {
                        gatewayPaymentId,
                        refunded,
                        priorRefunded: current.gatewayRefundedAmount,
                        allocationReversed: canReverse,
                    },
                },
            });
        });
    }
    assertOfflineEditable(payment) {
        if (payment.mode === 'CASHFREE' ||
            payment.mode === 'RAZORPAY' ||
            payment.cashfreePaymentId ||
            payment.razorpayPaymentId ||
            payment.paymentLinkId ||
            payment.cashfreeOrderId) {
            throw new ConflictError('Online gateway payments cannot be modified or deleted manually');
        }
    }
    async refundOfflinePayment(id, orgId, userId, reason) {
        return this.prisma.$transaction(async (tx) => {
            const target = await tx.payment.findFirst({
                where: { id, organizationId: orgId },
                select: { id: true, residentId: true },
            });
            if (!target)
                throw new NotFoundError('Payment', id);
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${target.residentId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            const current = await tx.payment.findUniqueOrThrow({
                where: { id },
                include: { allocations: { orderBy: { billingRecordId: 'desc' } } },
            });
            this.assertOfflineEditable(current);
            if (current.status !== 'CONFIRMED') {
                throw new ConflictError('Only confirmed payments can be refunded');
            }
            if (current.allocations.length > 0) {
                await this.reverseAllocationsInTx(tx, current, current.amount);
            }
            const noteText = reason
                ? [current.notes, `Refunded: ${reason}`].filter(Boolean).join(' · ')
                : current.notes;
            const updated = await tx.payment.update({
                where: { id, version: current.version },
                data: {
                    status: 'REFUNDED',
                    gatewayRefundedAmount: current.amount,
                    notes: noteText,
                    version: { increment: 1 },
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'payment.refund_offline',
                    entityType: 'Payment',
                    entityId: id,
                    metadata: { amount: current.amount, reason: reason ?? null },
                },
            });
            return updated;
        });
    }
    async updateOfflinePayment(id, dto, orgId, userId) {
        return this.prisma.$transaction(async (tx) => {
            const current = await tx.payment.findFirst({
                where: { id, organizationId: orgId },
            });
            if (!current)
                throw new NotFoundError('Payment', id);
            this.assertOfflineEditable(current);
            if (current.status !== 'CONFIRMED') {
                throw new ConflictError('Only confirmed payments can be edited');
            }
            const updated = await tx.payment.update({
                where: { id, version: current.version },
                data: {
                    ...(dto.mode !== undefined ? { mode: dto.mode } : {}),
                    ...(dto.collectionDate !== undefined
                        ? { collectionDate: dto.collectionDate }
                        : {}),
                    ...(dto.reference !== undefined ? { reference: dto.reference } : {}),
                    ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
                    version: { increment: 1 },
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'payment.update_offline',
                    entityType: 'Payment',
                    entityId: id,
                    metadata: {
                        mode: updated.mode,
                        collectionDate: updated.collectionDate.toISOString().slice(0, 10),
                    },
                },
            });
            return updated;
        });
    }
    async deleteOfflinePayment(id, orgId, userId) {
        return this.prisma.$transaction(async (tx) => {
            const target = await tx.payment.findFirst({
                where: { id, organizationId: orgId },
                select: { id: true, residentId: true },
            });
            if (!target)
                throw new NotFoundError('Payment', id);
            await tx.$queryRaw `SELECT id FROM residents WHERE id=${target.residentId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM payments WHERE id=${id}::uuid FOR UPDATE`;
            const current = await tx.payment.findUniqueOrThrow({
                where: { id },
                include: { allocations: { orderBy: { billingRecordId: 'desc' } } },
            });
            this.assertOfflineEditable(current);
            if (current.status === 'CONFIRMED' && current.allocations.length > 0) {
                await this.reverseAllocationsInTx(tx, current, current.amount);
            }
            await tx.payment.delete({ where: { id } });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'payment.delete_offline',
                    entityType: 'Payment',
                    entityId: id,
                    metadata: { amount: current.amount, mode: current.mode },
                },
            });
            return { success: true };
        });
    }
    async filterOptions(orgId) {
        const [properties, members] = await Promise.all([
            this.prisma.property.findMany({
                where: { organizationId: orgId, status: { not: 'ARCHIVED' } },
                select: { id: true, name: true, type: true },
                orderBy: [{ name: 'asc' }],
            }),
            this.prisma.organizationMember.findMany({
                where: { organizationId: orgId, isActive: true },
                select: {
                    role: true,
                    user: { select: { id: true, firstName: true, lastName: true } },
                },
                orderBy: [{ user: { firstName: 'asc' } }, { joinedAt: 'asc' }],
            }),
        ]);
        return {
            properties,
            collectedBy: members.map((m) => ({
                id: m.user.id,
                name: [m.user.firstName, m.user.lastName].filter(Boolean).join(' '),
                role: m.role,
            })),
        };
    }
    formatReceipt(payment, resident) {
        const receiptNumber = `RCP-${payment.createdAt.getUTCFullYear()}-${payment.id.slice(0, 8).toUpperCase()}`;
        return {
            receiptNumber,
            paymentId: payment.id,
            amountPaise: payment.amount,
            amountRupees: Monetary.toRupees(payment.amount),
            amountFormatted: Monetary.formatINR(payment.amount),
            mode: payment.mode,
            collectionDate: payment.collectionDate,
            reference: payment.cashfreePaymentId ??
                payment.razorpayPaymentId ??
                payment.reference ??
                null,
            refundedAmountPaise: payment.gatewayRefundedAmount ?? 0,
            refundedAmountFormatted: Monetary.formatINR(payment.gatewayRefundedAmount ?? 0),
            allocations: payment.allocations?.map(({ amount, dueBeforePayment, billingRecord }) => ({
                type: billingRecord.type,
                description: billingRecord.description,
                amountPaise: amount,
                amountFormatted: Monetary.formatINR(amount),
                duePaise: dueBeforePayment ?? null,
                balancePaise: dueBeforePayment == null ? null : dueBeforePayment - amount,
            })) ?? [],
            resident: {
                id: resident.id,
                name: `${resident.firstName} ${resident.lastName ?? ''}`.trim(),
                mobile: resident.mobile,
                property: resident.property?.name ?? 'Accommodation',
            },
            issuedAt: payment.capturedAt ?? payment.createdAt,
        };
    }
    sortOrderBy(sortBy, dir) {
        switch (sortBy) {
            case 'DATE_ASC':
                return [{ collectionDate: 'asc' }, { id: 'asc' }];
            case 'DATE_DESC':
                return [{ collectionDate: 'desc' }, { id: 'desc' }];
            case 'AMOUNT_DESC':
                return [{ amount: 'desc' }, { id: 'desc' }];
            case 'AMOUNT_ASC':
                return [{ amount: 'asc' }, { id: 'asc' }];
            case 'ROOM':
                return [
                    { resident: { room: { roomNumber: 'asc' } } },
                    { collectionDate: 'desc' },
                    { id: 'desc' },
                ];
            case 'DUE_DESC':
                return [
                    { billingRecord: { dueDate: 'desc' } },
                    { collectionDate: 'desc' },
                    { id: 'desc' },
                ];
            case 'DUE_ASC':
                return [
                    { billingRecord: { dueDate: 'asc' } },
                    { collectionDate: 'asc' },
                    { id: 'asc' },
                ];
            case 'amount':
                return [{ amount: dir }, { id: 'desc' }];
            case 'tenant':
                return [{ resident: { firstName: dir } }, { id: 'desc' }];
            default:
                return [{ collectionDate: dir }, { id: 'desc' }];
        }
    }
    async findAll(orgId, query) {
        const collectedRange = resolveDatePresetRange(query.datePreset, query.startDate, query.endDate);
        const dueRange = resolveDatePresetRange(query.dueDatePreset, query.dueStartDate, query.dueEndDate);
        const modeList = [
            ...(query.modes
                ? query.modes
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                : []),
            ...(query.mode ? [query.mode] : []),
        ];
        const typeList = [
            ...(query.collectionTypes
                ? query.collectionTypes
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                : []),
            ...(query.collectionType ? [query.collectionType] : []),
        ];
        const andConditions = [];
        if (collectedRange.from || collectedRange.to) {
            andConditions.push({
                collectionDate: {
                    ...(collectedRange.from ? { gte: collectedRange.from } : {}),
                    ...(collectedRange.to ? { lte: collectedRange.to } : {}),
                },
            });
        }
        if (dueRange.from || dueRange.to) {
            const dueDateFilter = {
                ...(dueRange.from ? { gte: dueRange.from } : {}),
                ...(dueRange.to ? { lte: dueRange.to } : {}),
            };
            andConditions.push({
                OR: [
                    { billingRecord: { dueDate: dueDateFilter } },
                    { allocations: { some: { billingRecord: { dueDate: dueDateFilter } } } },
                ],
            });
        }
        if (typeList.length > 0) {
            andConditions.push({
                OR: [
                    { billingRecord: { type: { in: typeList } } },
                    {
                        allocations: {
                            some: { billingRecord: { type: { in: typeList } } },
                        },
                    },
                ],
            });
        }
        if (query.tenantType === 'ACTIVE') {
            andConditions.push({
                resident: { status: { in: ['ACTIVE', 'NOTICE_PERIOD'] } },
            });
        }
        else if (query.tenantType === 'BOOKING') {
            andConditions.push({ resident: { status: 'PENDING_MOVE_IN' } });
        }
        if (query.search) {
            andConditions.push({
                resident: {
                    AND: query.search.split(/\s+/).map((term) => ({
                        OR: [
                            { firstName: { contains: term, mode: 'insensitive' } },
                            { lastName: { contains: term, mode: 'insensitive' } },
                            { mobile: { contains: term } },
                            {
                                room: {
                                    roomNumber: { contains: term, mode: 'insensitive' },
                                },
                            },
                        ],
                    })),
                },
            });
        }
        const where = {
            organizationId: orgId,
            ...(query.residentId ? { residentId: query.residentId } : {}),
            ...(query.status ? { status: query.status } : {}),
            ...(modeList.length > 0 ? { mode: { in: modeList } } : {}),
            ...(query.collectedBy ? { recordedBy: query.collectedBy } : {}),
            ...paymentPropertyScope(query.propertyId),
            ...(andConditions.length > 0 ? { AND: andConditions } : {}),
        };
        const dir = query.sortOrder === 'asc' ? 'asc' : 'desc';
        const orderBy = this.sortOrderBy(query.sortBy, dir);
        const [total, payments] = await Promise.all([
            this.prisma.payment.count({ where }),
            this.prisma.payment.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy,
                omit: { razorpaySignature: true, idempotencyKey: true },
                include: {
                    billingRecord: { select: { propertyId: true, dueDate: true, type: true } },
                    resident: {
                        select: {
                            id: true,
                            propertyId: true,
                            firstName: true,
                            lastName: true,
                            mobile: true,
                            whatsappNumber: true,
                            status: true,
                            monthlyRent: true,
                            rentalFrequencyMonths: true,
                            securityDeposit: true,
                            joiningDate: true,
                            moveOutDate: true,
                            expectedVacatingDate: true,
                            idProofUrl: true,
                            agreementUrl: true,
                            sendWhatsappReminder: true,
                            room: { select: { roomNumber: true } },
                            bed: { select: { bedNumber: true } },
                            property: { select: { name: true } },
                        },
                    },
                },
            }),
        ]);
        const capturedProperties = [
            ...new Set(payments.flatMap((payment) => {
                const propertyId = payment.capturePropertyId ?? payment.billingRecord?.propertyId;
                return propertyId && propertyId !== payment.resident.propertyId
                    ? [propertyId]
                    : [];
            })),
        ];
        const recorderIds = [
            ...new Set(payments.flatMap((p) => (p.recordedBy ? [p.recordedBy] : []))),
        ];
        const residentIds = [...new Set(payments.map((p) => p.residentId))];
        const [historical, recorders, openDues] = await Promise.all([
            capturedProperties.length
                ? this.prisma.property.findMany({
                    where: { organizationId: orgId, id: { in: capturedProperties } },
                    select: { id: true, name: true },
                })
                : Promise.resolve([]),
            recorderIds.length
                ? this.prisma.organizationMember.findMany({
                    where: { organizationId: orgId, userId: { in: recorderIds } },
                    select: {
                        userId: true,
                        role: true,
                        user: { select: { firstName: true, lastName: true } },
                    },
                })
                : Promise.resolve([]),
            residentIds.length
                ? this.prisma.billingRecord.groupBy({
                    by: ['residentId'],
                    where: {
                        organizationId: orgId,
                        residentId: { in: residentIds },
                        status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                    },
                    _sum: { amount: true, paidAmount: true },
                })
                : Promise.resolve([]),
        ]);
        const byId = new Map(historical.map((property) => [property.id, property.name]));
        const recorderMap = new Map(recorders.map((m) => [
            m.userId,
            {
                name: [m.user.firstName, m.user.lastName].filter(Boolean).join(' '),
                role: m.role,
            },
        ]));
        const duesMap = new Map(openDues.map((d) => [
            d.residentId,
            Math.max(0, (d._sum.amount ?? 0) - (d._sum.paidAmount ?? 0)),
        ]));
        const formatted = payments.map(({ billingRecord, ...p }) => {
            const rec = p.recordedBy ? recorderMap.get(p.recordedBy) : undefined;
            return {
                ...p,
                dueDate: billingRecord?.dueDate ?? null,
                billingType: billingRecord?.type ?? null,
                collectedByName: rec?.name ?? null,
                collectedByRole: rec?.role ?? null,
                resident: {
                    ...p.resident,
                    dues: duesMap.get(p.residentId) ?? 0,
                },
                collectionProperty: byId.get(p.capturePropertyId ?? billingRecord?.propertyId ?? '') ??
                    p.resident.property?.name,
                amountRupees: Monetary.toRupees(p.amount),
                amountFormatted: Monetary.formatINR(p.amount),
                netAmountPaise: p.amount - p.gatewayRefundedAmount,
            };
        });
        return buildOffsetResponse(formatted, total, query.page, query.limit);
    }
    async getReceipt(paymentId, orgId) {
        const payment = await this.prisma.payment.findFirst({
            where: { id: paymentId, organizationId: orgId, status: 'CONFIRMED' },
            include: {
                billingRecord: {
                    select: { propertyId: true, type: true, description: true },
                },
                allocations: {
                    orderBy: { billingRecordId: 'asc' },
                    select: {
                        amount: true,
                        dueBeforePayment: true,
                        billingRecord: { select: { type: true, description: true } },
                    },
                },
                resident: {
                    include: {
                        property: true,
                        room: true,
                        bed: true,
                    },
                },
            },
        });
        if (!payment) {
            throw new NotFoundError('Confirmed Payment', paymentId);
        }
        const propertyId = payment.capturePropertyId ?? payment.billingRecord?.propertyId;
        const historicalProperty = propertyId && propertyId !== payment.resident.propertyId
            ? await this.prisma.property.findFirst({
                where: { id: propertyId, organizationId: orgId },
            })
            : null;
        const isCurrentProperty = !propertyId || propertyId === payment.resident.propertyId;
        const property = isCurrentProperty
            ? payment.resident.property
            : historicalProperty;
        const receipt = this.formatReceipt({
            ...payment,
            allocations: payment.allocations.length || !payment.billingRecord
                ? payment.allocations
                : [
                    {
                        amount: payment.amount,
                        billingRecord: payment.billingRecord,
                    },
                ],
        }, { ...payment.resident, property });
        return {
            ...receipt,
            recordedManually: Boolean(payment.recordedBy),
            billing: {
                timezone: property?.timezone ?? 'Asia/Kolkata',
                address: [
                    property?.addressLine1,
                    property?.addressLine2,
                    property?.city,
                    property?.state,
                    property?.pincode,
                ]
                    .filter(Boolean)
                    .join(', '),
                manager: property?.ownerName ?? null,
                phone: property?.contactPhone ?? null,
                unit: isCurrentProperty
                    ? [payment.resident.room?.roomNumber, payment.resident.bed?.bedNumber]
                        .filter(Boolean)
                        .join(' / ')
                    : null,
                fixedRentPaise: isCurrentProperty ? payment.resident.monthlyRent : null,
            },
        };
    }
};
PaymentsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        RazorpayAdapter])
], PaymentsService);
export { PaymentsService };
//# sourceMappingURL=payments.service.js.map