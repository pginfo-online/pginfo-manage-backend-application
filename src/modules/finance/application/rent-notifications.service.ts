import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../platform/database/index.js';
import type { EnvConfig } from '../../../config/index.js';
import {
  WHATSAPP_ADAPTER,
  type WhatsAppAdapter,
} from '../../communications/domain/notification.interfaces.js';
import {
  rentTemplateAmount,
  rentTemplateDate,
  rentTemplateText,
} from '../../communications/domain/rent-templates.js';

@Injectable()
export class RentNotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvConfig, true>,
    @Inject(WHATSAPP_ADAPTER) private readonly whatsapp: WhatsAppAdapter,
  ) {}

  async sendLink(
    input: { paymentId: string; paymentLink: string; amount: number },
    orgId: string,
    actor: string,
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: input.paymentId,
        organizationId: orgId,
        mode: 'CASHFREE',
        status: 'PENDING',
        paymentLinkExpiresAt: { gt: new Date() },
        paymentLinkUrl: input.paymentLink,
        amount: input.amount,
      },
      include: {
        resident: {
          include: {
            property: { select: { name: true } },
            room: { select: { roomNumber: true } },
          },
        },
      },
    });
    if (!payment) throw new NotFoundException('Active Cashfree link not found');
    const resident = payment.resident;
    if (!resident.sendWhatsappReminder)
      return {
        success: false,
        error: 'WhatsApp reminders are disabled for this tenant',
      };
    const prefix = this.config.get('META_WHATSAPP_PAYMENT_LINK_BUTTON_PREFIX');
    if (
      !prefix ||
      !input.paymentLink.startsWith(prefix) ||
      input.paymentLink.length === prefix.length
    )
      return {
        success: false,
        error:
          'The WhatsApp payment link template is unavailable. Share the link manually or send a balance reminder.',
      };
    const [bill, org] = await Promise.all([
      this.prisma.billingRecord.findFirst({
        where: {
          organizationId: orgId,
          residentId: resident.id,
          propertyId: payment.capturePropertyId ?? resident.propertyId,
          status: { in: ['ISSUED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] },
        },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        select: { dueDate: true },
      }),
      this.prisma.organization.findUniqueOrThrow({
        where: { id: orgId },
        select: { name: true },
      }),
    ]);
    const delivery = await this.whatsapp.send({
      to: resident.whatsappNumber || resident.mobile,
      message: 'Your PGInfo rent payment link is ' + input.paymentLink,
      templateName: 'rent_payment_link',
      templateLanguage: 'en_US',
      bodyParameters: [
        resident.firstName,
        resident.property.name,
        resident.room?.roomNumber ?? 'Unassigned',
        rentTemplateAmount(input.amount),
        bill ? rentTemplateDate(bill.dueDate) : 'Due now',
        org.name,
      ].map(rentTemplateText),
      urlButtonParameter: input.paymentLink.slice(prefix.length),
    });
    const result = delivery.messageId?.startsWith('sim_')
      ? { ...delivery, success: false, error: 'WhatsApp is in simulation mode' }
      : delivery;
    await this.prisma.auditLog.create({
      data: {
        organizationId: orgId,
        userId: actor,
        entityType: 'Payment',
        entityId: payment.id,
        action: 'cashfree.whatsapp.payment_link',
        metadata: {
          accepted: result.success,
          messageId: result.messageId ?? null,
          error: result.error ?? null,
        },
      },
    });
    return result;
  }

  async sendPaymentStage(input: {
    paymentId: string;
    templateName: 'rent_autopay_failed_fallback' | 'rent_refund_confirmation';
    key: string;
    values: string[] | (() => Promise<string[]>);
  }) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: input.paymentId },
      select: {
        organizationId: true,
        resident: {
          select: {
            firstName: true,
            mobile: true,
            whatsappNumber: true,
            sendWhatsappReminder: true,
            property: { select: { name: true } },
          },
        },
      },
    });
    if (!payment?.resident.sendWhatsappReminder) return;
    const eventId = 'whatsapp:' + input.templateName + ':' + input.key;
    const claimed = await this.prisma.webhookEvent.createMany({
      data: [
        {
          eventId,
          eventType: input.templateName.toUpperCase(),
          status: 'PENDING',
          payload: {
            paymentId: input.paymentId,
            organizationId: payment.organizationId,
          },
        },
      ],
      skipDuplicates: true,
    });
    if (!claimed.count) return;
    const resident = payment.resident;
    const values =
      typeof input.values === 'function' ? await input.values() : input.values;
    const parameters = (
      input.templateName === 'rent_autopay_failed_fallback'
        ? [
            resident.firstName,
            values[0] ?? 'Rent Due',
            resident.property.name,
            values[1] ?? 'Autopay debit declined',
            values[2] ?? 'Contact your property manager',
          ]
        : [resident.firstName, resident.property.name, ...values]
    ).map((value) => rentTemplateText(value) || '-');
    const result = await this.whatsapp.send({
      to: resident.whatsappNumber || resident.mobile,
      templateName: input.templateName,
      templateLanguage: 'en',
      bodyParameters: parameters,
      message: parameters.join(' · '),
    });
    await this.prisma.webhookEvent.update({
      where: { eventId },
      data: {
        status: result.success ? 'SUCCESS' : 'FAILED',
        error: result.error,
        processedAt: new Date(),
        payload: {
          paymentId: input.paymentId,
          organizationId: payment.organizationId,
          messageId: result.messageId,
        },
      },
    });
  }

  async confirm(id: string) {
    const claim = await this.prisma.payment.updateMany({
      where: {
        id,
        mode: 'CASHFREE',
        status: 'CONFIRMED',
        cashfreeConfirmationAt: null,
      },
      data: { cashfreeConfirmationAt: new Date() },
    });
    if (!claim.count) return;
    const payment = await this.prisma.payment.findUniqueOrThrow({
      where: { id },
      include: {
        resident: {
          include: {
            property: { select: { name: true } },
            room: { select: { roomNumber: true } },
          },
        },
      },
    });
    const resident = payment.resident;
    if (!resident.sendWhatsappReminder) return;
    const org = await this.prisma.organization.findUniqueOrThrow({
      where: { id: payment.organizationId },
      select: { name: true },
    });
    const property =
      payment.capturePropertyId === resident.propertyId
        ? resident.property
        : await this.prisma.property.findFirst({
            where: {
              id: payment.capturePropertyId ?? resident.propertyId,
              organizationId: payment.organizationId,
            },
            select: { name: true },
          });
    const receipt = `RCP-${payment.createdAt.getUTCFullYear()}-${id.slice(0, 8).toUpperCase()}`;
    const result = await this.whatsapp.send({
      to: resident.whatsappNumber || resident.mobile,
      message: 'Your rent payment was received. Receipt ' + receipt,
      templateName: 'payment_confirmation',
      templateLanguage: 'en',
      bodyParameters: [
        resident.firstName,
        property?.name ?? 'Accommodation',
        payment.capturePropertyId === resident.propertyId
          ? (resident.room?.roomNumber ?? 'Unassigned')
          : 'Previous room',
        rentTemplateAmount(payment.amount),
        'Cashfree',
        rentTemplateDate(payment.capturedAt ?? payment.createdAt),
        receipt,
        org.name,
      ].map(rentTemplateText),
    });
    await this.prisma.auditLog.create({
      data: {
        organizationId: payment.organizationId,
        entityType: 'Payment',
        entityId: id,
        action: 'cashfree.whatsapp.payment_confirmation',
        metadata: {
          accepted: result.success,
          messageId: result.messageId ?? null,
          error: result.error ?? null,
        },
      },
    });
  }
}
