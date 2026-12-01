import { BullModule } from '@nestjs/bullmq';
import { COMMUNICATIONS_QUEUE } from './domain/communications-queue.js';
import { Module } from '@nestjs/common';
import { WhatsAppWebhookController } from './api/whatsapp-webhook.controller.js';
import { AnnouncementsController } from './api/announcements.controller.js';
import { TenancyTemplatesService } from './application/tenancy-templates.service.js';
import { AnnouncementsService } from './application/announcements.service.js';
import {
  EMAIL_ADAPTER,
  WHATSAPP_ADAPTER,
} from './domain/notification.interfaces.js';
import { ResendEmailAdapter } from './infrastructure/email.adapter.js';
import { WhatsAppHttpAdapter } from './infrastructure/whatsapp.adapter.js';

@Module({
  imports: [BullModule.registerQueue({ name: COMMUNICATIONS_QUEUE })],
  controllers: [AnnouncementsController, WhatsAppWebhookController],
  providers: [
    AnnouncementsService,
    TenancyTemplatesService,
    {
      provide: EMAIL_ADAPTER,
      useClass: ResendEmailAdapter,
    },
    {
      provide: WHATSAPP_ADAPTER,
      useClass: WhatsAppHttpAdapter,
    },
  ],
  exports: [
    BullModule,
    AnnouncementsService,
    TenancyTemplatesService,
    EMAIL_ADAPTER,
    WHATSAPP_ADAPTER,
  ],
})
export class CommunicationsModule {}
