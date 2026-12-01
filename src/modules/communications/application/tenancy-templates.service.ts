import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { EnvConfig } from '../../../config/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { dateKeyInTimeZone } from '../../../common/time/property-date.js';
import {
  WHATSAPP_ADAPTER,
  type WhatsAppAdapter,
} from '../domain/notification.interfaces.js';
import {
  rentTemplateAmount,
  rentTemplateDate,
  rentTemplateText,
} from '../domain/rent-templates.js';

type Template = 'welcome_tenant' | 'lease_expiry_reminder' | 'vacancy_alert';
const templates: Template[] = [
  'welcome_tenant',
  'lease_expiry_reminder',
  'vacancy_alert',
];
type Candidate = {
  id: string;
  organization_id: string;
  property_id: string;
  first_name: string;
  monthly_rent: number;
  notice_period_days: number;
  starts: Date;
  ends: Date | null;
  vacating: Date | null;
  room_number: string | null;
  bed_number: string | null;
  property: string;
  owner: string;
  tenant_phone: string;
  property_phone: string | null;
};

@Injectable()
export class TenancyTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvConfig, true>,
    @Inject(WHATSAPP_ADAPTER) private readonly whatsapp: WhatsAppAdapter,
  ) {}

  async run() {
    if (!this.config.get('META_WHATSAPP_TENANCY_TEMPLATES_ENABLED')) return;
    const today = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
    for (const template of templates) {
      let after: string | undefined;
      for (;;) {
        const candidates: Candidate[] = await this.candidates(
          template,
          today,
          after,
        );
        if (!candidates.length) break;
        for (const candidate of candidates)
          await this.deliver(template, candidate);
        after = candidates.at(-1)!.id;
      }
    }
  }

  private candidates(template: Template, today: string, after?: string) {
    const start = Prisma.sql`COALESCE(r.move_in_date, r.joining_date)`;
    const end = Prisma.sql`(${start} + make_interval(months => r.agreement_period_months))::date`;
    const predicate = {
      welcome_tenant: Prisma.sql`r.status = 'ACTIVE' AND r.send_whatsapp_reminder AND ${start} BETWEEN ${today}::date - 1 AND ${today}::date`,
      lease_expiry_reminder: Prisma.sql`r.status = 'ACTIVE' AND r.send_whatsapp_reminder AND r.agreement_period_months > 0 AND r.notice_period_days > 0 AND ${end} BETWEEN ${today}::date AND ${today}::date + r.notice_period_days`,
      vacancy_alert: Prisma.sql`r.status = 'NOTICE_PERIOD' AND b.id IS NOT NULL AND p.contact_phone IS NOT NULL AND r.expected_vacating_date BETWEEN ${today}::date AND ${today}::date + 1`,
    }[template];
    return this.prisma.$queryRaw<Candidate[]>`
      SELECT r.id, r.organization_id, r.property_id, r.first_name, r.monthly_rent, r.notice_period_days,
        ${start} AS starts, ${end} AS ends, r.expected_vacating_date AS vacating, rm.room_number, b.bed_number,
        p.name AS property, COALESCE(p.owner_name, o.name) AS owner, COALESCE(NULLIF(r.whatsapp_number, ''), r.mobile) AS tenant_phone,
        p.contact_phone AS property_phone
      FROM residents r JOIN properties p ON p.id = r.property_id
      JOIN organizations o ON o.id = r.organization_id
      LEFT JOIN rooms rm ON rm.id = r.room_id LEFT JOIN beds b ON b.id = r.bed_id
      WHERE o.is_active AND p.status = 'ACTIVE' AND (${predicate})
        ${after ? Prisma.sql`AND r.id > ${after}::uuid` : Prisma.empty}
      ORDER BY r.id LIMIT 100
    `;
  }

  private async deliver(template: Template, row: Candidate) {
    const date =
      template === 'welcome_tenant'
        ? row.starts
        : template === 'lease_expiry_reminder'
          ? row.ends
          : row.vacating;
    const to =
      template === 'vacancy_alert' ? row.property_phone : row.tenant_phone;
    if (!date || !to) return;
    const dateLabel = rentTemplateDate(date);
    const room = row.room_number ?? 'Unassigned';
    const bed = row.bed_number ?? 'Unassigned';
    let body: string[];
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
    } else if (template === 'lease_expiry_reminder') {
      body = [
        row.first_name,
        row.property,
        dateLabel,
        String(row.notice_period_days),
        row.owner,
      ];
    } else {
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
    const eventId =
      'whatsapp:' +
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
    if (!claim.count) return;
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
}
