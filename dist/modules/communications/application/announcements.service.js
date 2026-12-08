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
var AnnouncementsService_1;
import { Injectable, Logger, Inject, BadRequestException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { rentReminderPrefix, rentReminderToken, } from '../../finance/domain/rent-reminder-link.js';
import { PrismaService } from '../../../platform/database/index.js';
import { NotFoundError } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { Monetary } from '../../finance/domain/monetary.js';
import { autopayInviteLifetimeMs } from '../../finance/domain/autopay-authorization.js';
import { buildAutopayInvite } from '../../finance/domain/autopay-invite.js';
import { EMAIL_ADAPTER, WHATSAPP_ADAPTER, } from '../domain/notification.interfaces.js';
import { dateKeyInTimeZone } from '../../../common/time/property-date.js';
import { rentTemplateAmount, rentTemplateDate, rentTemplateText, } from '../domain/rent-templates.js';
let AnnouncementsService = AnnouncementsService_1 = class AnnouncementsService {
    prisma;
    emailAdapter;
    whatsappAdapter;
    config;
    logger = new Logger(AnnouncementsService_1.name);
    constructor(prisma, emailAdapter, whatsappAdapter, config) {
        this.prisma = prisma;
        this.emailAdapter = emailAdapter;
        this.whatsappAdapter = whatsappAdapter;
        this.config = config;
    }
    async create(dto, orgId, userId) {
        if (dto.scope === 'PROPERTY') {
            if (!dto.propertyId) {
                throw new BadRequestException('propertyId is required when scope is PROPERTY');
            }
            const property = await this.prisma.property.findFirst({
                where: { id: dto.propertyId, organizationId: orgId },
            });
            if (!property) {
                throw new NotFoundError('Property', dto.propertyId);
            }
        }
        const status = dto.scheduledAt && dto.scheduledAt > new Date() ? 'SCHEDULED' : 'DRAFT';
        const announcement = await this.prisma.announcement.create({
            data: {
                organizationId: orgId,
                propertyId: dto.scope === 'PROPERTY' ? dto.propertyId : null,
                scope: dto.scope,
                title: dto.title,
                body: dto.body,
                status,
                scheduledAt: dto.scheduledAt,
                createdBy: userId,
            },
            include: {
                property: { select: { id: true, name: true } },
            },
        });
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: 'announcement.create',
                entityType: 'Announcement',
                entityId: announcement.id,
                metadata: { title: dto.title, scope: dto.scope },
            },
        });
        return announcement;
    }
    async findAll(orgId, query) {
        const where = {
            organizationId: orgId,
            ...(query.propertyId ? { propertyId: query.propertyId } : {}),
            ...(query.status ? { status: query.status } : {}),
        };
        const [total, announcements] = await Promise.all([
            this.prisma.announcement.count({ where }),
            this.prisma.announcement.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    property: { select: { id: true, name: true } },
                },
            }),
        ]);
        return buildOffsetResponse(announcements, total, query.page, query.limit);
    }
    async findById(id, orgId) {
        const announcement = await this.prisma.announcement.findFirst({
            where: { id, organizationId: orgId },
            include: {
                property: { select: { id: true, name: true } },
            },
        });
        if (!announcement) {
            throw new NotFoundError('Announcement', id);
        }
        return announcement;
    }
    async send(id, orgId, userId) {
        const announcement = await this.prisma.announcement.findFirst({
            where: { id, organizationId: orgId },
            include: { property: true },
        });
        if (!announcement) {
            throw new NotFoundError('Announcement', id);
        }
        const whereResident = {
            organizationId: orgId,
            status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
            ...(announcement.propertyId
                ? { propertyId: announcement.propertyId }
                : {}),
        };
        const residents = await this.prisma.resident.findMany({
            where: whereResident,
            select: {
                id: true,
                firstName: true,
                email: true,
                mobile: true,
                whatsappNumber: true,
                sendWhatsappReminder: true,
            },
        });
        await this.prisma.announcement.update({
            where: { id },
            data: { status: 'SENDING' },
        });
        let sentCount = 0;
        let failedCount = 0;
        let lastWhatsappError = null;
        const noticeTarget = rentTemplateText(announcement.property?.name || 'All Residents') ||
            'PGInfo';
        const noticeBody = rentTemplateText(`${announcement.title} — ${announcement.body}`) ||
            announcement.title;
        for (const resident of residents) {
            try {
                const phone = resident.whatsappNumber || resident.mobile;
                if (phone && resident.sendWhatsappReminder !== false) {
                    const res = await this.whatsappAdapter.send({
                        to: phone,
                        templateName: 'property_announcement',
                        templateLanguage: 'en',
                        bodyParameters: [noticeTarget, noticeBody],
                        message: `PGInfo notice for ${noticeTarget}: ${noticeBody}.`,
                    });
                    if (res.success)
                        sentCount++;
                    else {
                        failedCount++;
                        lastWhatsappError ??= res.error ?? 'WhatsApp announcement rejected';
                    }
                }
                if (resident.email) {
                    await this.emailAdapter.send({
                        to: resident.email,
                        subject: `📢 Announcement: ${announcement.title}`,
                        html: `<h3>Dear ${resident.firstName},</h3><p>${announcement.body.replace(/\n/g, '<br/>')}</p><br/><p>Best regards,<br/>Property Management</p>`,
                    });
                }
            }
            catch (err) {
                this.logger.error(`Failed to send announcement to resident ${resident.id}: ${err.message}`);
                failedCount++;
            }
        }
        const updated = await this.prisma.announcement.update({
            where: { id },
            data: {
                status: 'SENT',
                sentAt: new Date(),
            },
        });
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: 'announcement.sent',
                entityType: 'Announcement',
                entityId: id,
                metadata: {
                    recipientsCount: residents.length,
                    sentCount,
                    failedCount,
                    lastWhatsappError,
                },
            },
        });
        return {
            announcement: updated,
            deliveryStats: {
                recipientsTotal: residents.length,
                sentCount,
                failedCount,
                lastWhatsappError,
            },
        };
    }
    async whatsappReminderHistory(orgId, residentId) {
        return this.prisma.$queryRaw `
      WITH messages AS (
        SELECT CASE WHEN a.action = 'communications.autopay_reminders_sent' THEN 'autopay'
                    ELSE 'rent' END AS kind,
               a.created_at AS requested_at,
               reminder->>'messageId' AS message_id
        FROM audit_logs a
        CROSS JOIN LATERAL jsonb_array_elements(
          COALESCE(a.metadata->'whatsappDeliveries', '[]'::jsonb)
        ) AS reminder
        WHERE a.organization_id = ${orgId}::uuid
          AND a.action IN ('communications.autopay_reminders_sent', 'communications.rent_reminders_sent')
          AND a.metadata->'whatsappDeliveries' @> jsonb_build_array(jsonb_build_object('residentId', ${residentId}::text))
          AND reminder->>'residentId' = ${residentId}
        UNION ALL
        SELECT 'payment_link', a.created_at, a.metadata->>'messageId'
        FROM payments p
        JOIN audit_logs a ON a.entity_id = p.id::text AND a.entity_type = 'Payment'
          AND a.organization_id = p.organization_id
        WHERE p.organization_id = ${orgId}::uuid AND p.resident_id = ${residentId}::uuid
          AND a.action = 'cashfree.whatsapp.payment_link'
          AND a.metadata->>'accepted' = 'true'
          AND NULLIF(a.metadata->>'messageId', '') IS NOT NULL
          AND left(a.metadata->>'messageId', 4) <> 'sim_'
      )
      SELECT m.kind, m.requested_at AS "requestedAt",
             COALESCE(d.status, 'accepted') AS status,
             d.status_at AS "statusAt", d.failure_code AS "failureCode"
      FROM messages m
      LEFT JOIN whatsapp_deliveries d ON d.message_id = m.message_id
      ORDER BY m.requested_at DESC
      LIMIT 20
    `;
    }
    async sendRentReminders(dto, orgId, userId) {
        const where = {
            organizationId: orgId,
            id: dto.residentIds ? { in: dto.residentIds } : dto.residentId,
            propertyId: dto.propertyId,
            status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
            ...(dto.kind === 'autopay'
                ? {
                    mandates: { none: { collectionMode: 'AUTOPAY', status: 'ACTIVE' } },
                }
                : {}),
        };
        const failedResidentIds = [];
        let remindersSent = 0;
        let failedCount = 0;
        let missingMandates = 0;
        let noDuesCount = 0;
        let whatsappUnconfirmed = 0;
        const whatsapp = { accepted: 0, failed: 0, skipped: 0 };
        const email = { accepted: 0, failed: 0, skipped: 0 };
        const whatsappDeliveries = [];
        let whatsappMessageId = null;
        let whatsappError = null;
        let totalRemindedPaise = 0;
        const hostedPrefix = rentReminderPrefix(this.config.get('CASHFREE_WEBHOOK_URL'));
        const requestedAt = new Date();
        const localDates = new Map();
        let after;
        for (;;) {
            const residents = await this.prisma.resident.findMany({
                where: {
                    ...where,
                    id: dto.residentIds
                        ? { in: dto.residentIds, ...(after ? { gt: after } : {}) }
                        : (dto.residentId ?? (after ? { gt: after } : undefined)),
                },
                select: {
                    id: true,
                    firstName: true,
                    mobile: true,
                    whatsappNumber: true,
                    sendWhatsappReminder: true,
                    email: true,
                    propertyId: true,
                    property: { select: { name: true, ownerName: true, timezone: true } },
                    room: { select: { roomNumber: true } },
                },
                orderBy: { id: 'asc' },
                take: 100,
            });
            if (!residents.length)
                break;
            const pendingMandates = dto.kind === 'autopay'
                ? await this.prisma.tenantMandate.findMany({
                    where: {
                        organizationId: orgId,
                        tenantId: { in: residents.map((resident) => resident.id) },
                        collectionMode: 'AUTOPAY',
                        status: { in: ['CREATED', 'PENDING'] },
                        shortUrl: { not: null },
                        cancellationRequestedAt: null,
                        OR: [
                            { cashfreeSubscriptionId: null },
                            {
                                status: 'CREATED',
                                gatewayStatusAt: { not: null },
                                createdAt: {
                                    gt: new Date(Date.now() - autopayInviteLifetimeMs),
                                },
                            },
                        ],
                    },
                    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                    distinct: ['tenantId'],
                    select: {
                        tenantId: true,
                        propertyId: true,
                        shortUrl: true,
                        rentAmount: true,
                        billingDay: true,
                        property: { select: { name: true } },
                        unit: { select: { roomNumber: true } },
                    },
                })
                : [];
            const mandateByResident = new Map(pendingMandates.map((mandate) => [mandate.tenantId, mandate]));
            const balances = dto.kind === 'autopay'
                ? []
                : await this.prisma.billingRecord.groupBy({
                    by: ['residentId'],
                    where: {
                        organizationId: orgId,
                        propertyId: dto.propertyId,
                        residentId: { in: residents.map((resident) => resident.id) },
                        status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
                    },
                    _sum: { amount: true, paidAmount: true },
                    _min: { dueDate: true },
                });
            const dueByResident = new Map(balances.map((entry) => [
                entry.residentId,
                (entry._sum.amount ?? 0) - (entry._sum.paidAmount ?? 0),
            ]));
            const dueDateByResident = new Map(balances.map((entry) => [entry.residentId, entry._min?.dueDate]));
            for (let start = 0; start < residents.length; start += 10) {
                await Promise.all(residents.slice(start, start + 10).map(async (resident) => {
                    const due = dueByResident.get(resident.id) ?? 0;
                    if (dto.kind !== 'autopay' && due <= 0) {
                        noDuesCount++;
                        if (dto.channel !== 'EMAIL')
                            whatsapp.skipped++;
                        if (dto.channel !== 'WHATSAPP')
                            email.skipped++;
                        return;
                    }
                    const autopay = dto.kind === 'autopay';
                    const mandate = mandateByResident.get(resident.id);
                    const invite = mandate?.shortUrl && mandate.propertyId === resident.propertyId
                        ? buildAutopayInvite({ ...resident, property: mandate.property }, mandate.unit?.roomNumber ?? 'N/A', mandate.rentAmount, mandate.billingDay, mandate.shortUrl)
                        : null;
                    if (autopay && !invite)
                        missingMandates++;
                    const dueDate = dueDateByResident.get(resident.id);
                    const timezone = resident.property?.timezone ?? 'Asia/Kolkata';
                    let today = localDates.get(timezone);
                    if (!today) {
                        today = dateKeyInTimeZone(requestedAt, timezone);
                        localDates.set(timezone, today);
                    }
                    const overdueDays = dueDate
                        ? Math.max(0, Math.floor((Date.parse(today) - dueDate.getTime()) / 86400_000))
                        : 0;
                    const approvedPrefix = this.config.get(overdueDays
                        ? 'META_WHATSAPP_RENT_OVERDUE_BUTTON_PREFIX'
                        : 'META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX');
                    const buttonMismatch = Boolean(approvedPrefix && approvedPrefix !== hostedPrefix);
                    const jwtSecret = this.config.get('JWT_SECRET');
                    const rentTemplate = {
                        templateName: overdueDays ? 'rent_overdue' : 'rent_reminder',
                        ...(!buttonMismatch && jwtSecret
                            ? {
                                urlButtonParameter: rentReminderToken(orgId, resident.id, resident.propertyId, jwtSecret),
                            }
                            : {}),
                        templateLanguage: 'en',
                        bodyParameters: [
                            resident.firstName || 'Tenant',
                            resident.property?.name ?? 'Accommodation',
                            resident.room?.roomNumber ?? 'Unassigned',
                            rentTemplateAmount(due),
                            dueDate
                                ? rentTemplateDate(dueDate)
                                : rentTemplateDate(new Date(today)),
                            ...(overdueDays ? [String(overdueDays)] : []),
                            resident.property?.ownerName ||
                                resident.property?.name ||
                                'PGInfo',
                        ].map((value) => rentTemplateText(value) || '-'),
                    };
                    const sendRentWhatsApp = async () => {
                        const primary = await this.whatsappAdapter.send({
                            to: resident.whatsappNumber || resident.mobile,
                            message,
                            ...whatsappTemplate,
                        });
                        if (!autopay &&
                            !primary.success &&
                            !primary.acceptanceUnknown &&
                            primary.error &&
                            /(?:code 131008|code 132000|code 132001|code 132012)/.test(primary.error)) {
                            const fallback = await this.whatsappAdapter.send({
                                to: resident.whatsappNumber || resident.mobile,
                                message,
                                templateName: 'rent_due_reminder',
                                templateLanguage: 'en',
                                bodyParameters: [
                                    rentTemplateText(resident.firstName || 'Tenant') || 'Tenant',
                                    Monetary.formatINR(due),
                                    rentTemplateText(resident.property?.name ?? 'Accommodation') ||
                                        'PGInfo',
                                ],
                            });
                            if (fallback.success)
                                return fallback;
                        }
                        return primary;
                    };
                    const whatsappTemplate = autopay
                        ? {
                            templateName: invite?.template,
                            templateParams: invite?.templateParams,
                        }
                        : rentTemplate;
                    const subject = autopay
                        ? 'Set up rent Autopay'
                        : 'Rent payment reminder';
                    const message = invite?.message ??
                        (autopay
                            ? 'Please contact your property manager to set up Autopay for your rent.'
                            : 'Your outstanding balance is ' +
                                Monetary.formatINR(due) +
                                '. Please clear your dues.');
                    const html = '<p>' +
                        message
                            .replaceAll('&', '&amp;')
                            .replaceAll('<', '&lt;')
                            .replaceAll('>', '&gt;') +
                        '</p>';
                    const [whatsappResult, emailResult] = await Promise.allSettled([
                        dto.channel !== 'EMAIL' &&
                            resident.sendWhatsappReminder &&
                            (!autopay || invite)
                            ? !autopay && buttonMismatch
                                ? Promise.resolve({
                                    success: false,
                                    acceptanceUnknown: false,
                                    error: 'The approved WhatsApp Pay button does not use the PGInfo reminder URL',
                                    messageId: undefined,
                                })
                                : sendRentWhatsApp()
                            : undefined,
                        dto.channel !== 'WHATSAPP' && resident.email
                            ? this.emailAdapter.send({ to: resident.email, subject, html })
                            : undefined,
                    ]);
                    let accepted = false;
                    let failed = false;
                    let acceptanceUnknown = false;
                    for (const [result, stats, requested] of [
                        [whatsappResult, whatsapp, dto.channel !== 'EMAIL'],
                        [emailResult, email, dto.channel !== 'WHATSAPP'],
                    ]) {
                        if (!requested)
                            continue;
                        const delivery = result.status === 'fulfilled' ? result.value : undefined;
                        if (result.status === 'fulfilled' &&
                            (!delivery || delivery.messageId?.startsWith('sim_'))) {
                            stats.skipped++;
                        }
                        else if (delivery?.success) {
                            stats.accepted++;
                            accepted = true;
                            if (stats === whatsapp && delivery.messageId) {
                                whatsappDeliveries.push({
                                    residentId: resident.id,
                                    messageId: delivery.messageId,
                                });
                                if (dto.residentId)
                                    whatsappMessageId = delivery.messageId;
                            }
                        }
                        else {
                            stats.failed++;
                            failed = true;
                            if (stats === whatsapp) {
                                acceptanceUnknown =
                                    result.status === 'rejected' ||
                                        Boolean(delivery?.acceptanceUnknown);
                                if (acceptanceUnknown)
                                    whatsappUnconfirmed++;
                                const error = delivery?.error ?? 'WhatsApp provider request failed';
                                whatsappError ??= whatsappTemplate.templateName
                                    ? `${error} for template ${whatsappTemplate.templateName}`
                                    : error;
                            }
                        }
                    }
                    if (accepted) {
                        remindersSent++;
                        totalRemindedPaise += due;
                    }
                    if (failed) {
                        failedCount++;
                        if (dto.residentIds && !accepted && !acceptanceUnknown)
                            failedResidentIds.push(resident.id);
                    }
                }));
            }
            if (dto.residentId || residents.length < 100)
                break;
            after = residents.at(-1).id;
        }
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: dto.kind === 'autopay'
                    ? 'communications.autopay_reminders_sent'
                    : 'communications.rent_reminders_sent',
                entityType: dto.residentId ? 'Resident' : undefined,
                entityId: dto.residentId,
                metadata: {
                    remindersSent,
                    failedCount,
                    totalRemindedPaise,
                    channel: dto.channel,
                    whatsapp,
                    email,
                    missingMandates,
                    noDuesCount,
                    whatsappUnconfirmed,
                    whatsappMessageId,
                    whatsappDeliveries,
                    whatsappError,
                },
            },
        });
        return {
            remindersSent,
            failedCount,
            whatsapp,
            email,
            missingMandates,
            noDuesCount,
            whatsappUnconfirmed,
            whatsappMessageId,
            whatsappError,
            failedResidentIds,
            totalRemindedPaise,
            totalRemindedFormatted: Monetary.formatINR(totalRemindedPaise),
        };
    }
};
AnnouncementsService = AnnouncementsService_1 = __decorate([
    Injectable(),
    __param(1, Inject(EMAIL_ADAPTER)),
    __param(2, Inject(WHATSAPP_ADAPTER)),
    __metadata("design:paramtypes", [PrismaService, Object, Object, ConfigService])
], AnnouncementsService);
export { AnnouncementsService };
//# sourceMappingURL=announcements.service.js.map