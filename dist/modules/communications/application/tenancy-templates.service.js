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
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { dateKeyInTimeZone } from '../../../common/time/property-date.js';
import { WHATSAPP_ADAPTER, } from '../domain/notification.interfaces.js';
import { rentTemplateAmount, rentTemplateDate, rentTemplateText, } from '../domain/rent-templates.js';
const templates = [
    'welcome_tenant',
    'lease_expiry_reminder',
    'vacancy_alert',
];
let TenancyTemplatesService = class TenancyTemplatesService {
    prisma;
    config;
    whatsapp;
    constructor(prisma, config, whatsapp) {
        this.prisma = prisma;
        this.config = config;
        this.whatsapp = whatsapp;
    }
    async run() {
        if (!this.config.get('META_WHATSAPP_TENANCY_TEMPLATES_ENABLED'))
            return;
        const today = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
        for (const template of templates) {
            let after;
            for (;;) {
                const candidates = await this.candidates(template, today, after);
                if (!candidates.length)
                    break;
                for (const candidate of candidates)
                    await this.deliver(template, candidate);
                after = candidates.at(-1).id;
            }
        }
    }
    candidates(template, today, after) {
        const start = Prisma.sql `COALESCE(r.move_in_date, r.joining_date)`;
        const end = Prisma.sql `(${start} + make_interval(months => r.agreement_period_months))::date`;
        const predicate = {
            welcome_tenant: Prisma.sql `r.status = 'ACTIVE' AND r.send_whatsapp_reminder AND ${start} BETWEEN ${today}::date - 1 AND ${today}::date`,
            lease_expiry_reminder: Prisma.sql `r.status = 'ACTIVE' AND r.send_whatsapp_reminder AND r.agreement_period_months > 0 AND r.notice_period_days > 0 AND ${end} BETWEEN ${today}::date AND ${today}::date + r.notice_period_days`,
            vacancy_alert: Prisma.sql `r.status = 'NOTICE_PERIOD' AND b.id IS NOT NULL AND p.contact_phone IS NOT NULL AND r.expected_vacating_date BETWEEN ${today}::date AND ${today}::date + 1`,
        }[template];
        return this.prisma.$queryRaw `
      SELECT r.id, r.organization_id, r.property_id, r.first_name, r.monthly_rent, r.notice_period_days,
        ${start} AS starts, ${end} AS ends, r.expected_vacating_date AS vacating, rm.room_number, b.bed_number,
        p.name AS property, COALESCE(p.owner_name, o.name) AS owner, COALESCE(NULLIF(r.whatsapp_number, ''), r.mobile) AS tenant_phone,
        p.contact_phone AS property_phone
      FROM residents r JOIN properties p ON p.id = r.property_id
      JOIN organizations o ON o.id = r.organization_id
      LEFT JOIN rooms rm ON rm.id = r.room_id LEFT JOIN beds b ON b.id = r.bed_id
      WHERE o.is_active AND p.status = 'ACTIVE' AND (${predicate})
        ${after ? Prisma.sql `AND r.id > ${after}::uuid` : Prisma.empty}
      ORDER BY r.id LIMIT 100
    `;
    }
    async deliver(template, row) {
        const date = template === 'welcome_tenant'
            ? row.starts
            : template === 'lease_expiry_reminder'
                ? row.ends
                : row.vacating;
        const to = template === 'vacancy_alert' ? row.property_phone : row.tenant_phone;
        if (!date || !to)
            return;
        const dateLabel = rentTemplateDate(date);
        const room = row.room_number ?? 'Unassigned';
        const bed = row.bed_number ?? 'Unassigned';
        let body;
        if (template === 'welcome_tenant') {
            body = [
                row.first_name,
                row.property,
                room,
                bed,
                dateLabel,
                rentTemplateAmount(row.monthly_rent),
                row.owner,
            ];
        }
        else if (template === 'lease_expiry_reminder') {
            body = [
                row.first_name,
                row.property,
                dateLabel,
                String(row.notice_period_days),
                row.owner,
            ];
        }
        else {
            const vacant = await this.prisma.bed.count({
                where: {
                    organizationId: row.organization_id,
                    isDisabledForRent: false,
                    room: {
                        propertyId: row.property_id,
                        isDisabledForRent: false,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                    },
                    OR: [
                        { status: 'AVAILABLE' },
                        {
                            status: 'OCCUPIED',
                            residents: {
                                some: { status: 'NOTICE_PERIOD', expectedVacatingDate: date },
                            },
                        },
                    ],
                },
            });
            body = [
                row.property,
                room,
                bed,
                row.first_name,
                dateLabel,
                String(vacant),
            ];
        }
        const eventId = 'whatsapp:' +
            template +
            ':' +
            row.id +
            ':' +
            date.toISOString().slice(0, 10);
        const claim = await this.prisma.webhookEvent.createMany({
            data: [
                {
                    eventId,
                    eventType: 'WHATSAPP_' + template.toUpperCase(),
                    status: 'PENDING',
                    payload: { residentId: row.id, organizationId: row.organization_id },
                },
            ],
            skipDuplicates: true,
        });
        if (!claim.count)
            return;
        const result = await this.whatsapp.send({
            to,
            templateName: template,
            templateLanguage: 'en',
            bodyParameters: body.map(rentTemplateText),
            message: body.map(rentTemplateText).join(' · '),
        });
        await this.prisma.webhookEvent.update({
            where: { eventId },
            data: {
                status: result.success ? 'SUCCESS' : 'FAILED',
                error: result.error,
                processedAt: new Date(),
                payload: {
                    residentId: row.id,
                    organizationId: row.organization_id,
                    messageId: result.messageId,
                },
            },
        });
    }
};
TenancyTemplatesService = __decorate([
    Injectable(),
    __param(2, Inject(WHATSAPP_ADAPTER)),
    __metadata("design:paramtypes", [PrismaService,
        ConfigService, Object])
], TenancyTemplatesService);
export { TenancyTemplatesService };
//# sourceMappingURL=tenancy-templates.service.js.map