import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { TenancyTemplatesService } from '../modules/communications/application/tenancy-templates.service.js';
import { AnnouncementsService } from '../modules/communications/application/announcements.service.js';

import {
  COMMUNICATIONS_QUEUE,
  type SendRentRemindersJobData,
} from '../modules/communications/domain/communications-queue.js';

export interface SendAnnouncementJobData {
  announcementId: string;
  organizationId: string;
  userId: string;
}

@Processor(COMMUNICATIONS_QUEUE)
export class CommunicationsProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  private readonly logger = new Logger(CommunicationsProcessor.name);

  constructor(
    private readonly announcementsService: AnnouncementsService,
    private readonly tenancyTemplates: TenancyTemplatesService,
    @InjectQueue(COMMUNICATIONS_QUEUE) private readonly queue: Queue,
  ) {
    super();
  }

  async onApplicationBootstrap() {
    await this.queue.upsertJobScheduler(
      'whatsapp-tenancy-templates',
      { pattern: '0 10 * * *', tz: 'Asia/Kolkata' },
      { name: 'send-tenancy-templates' },
    );
  }

  async process(
    job: Job<SendAnnouncementJobData | SendRentRemindersJobData>,
  ): Promise<unknown> {
    this.logger.log(
      `Processing background communication job: ${job.name} (ID: ${job.id})`,
    );

    switch (job.name) {
      case 'deployment-smoke-test':
        return true;
      case 'send-tenancy-templates':
        return this.tenancyTemplates.run();
      case 'send-announcement': {
        const data = job.data as SendAnnouncementJobData;
        return this.announcementsService.send(
          data.announcementId,
          data.organizationId,
          data.userId,
        );
      }
      case 'send-rent-reminders': {
        const data = job.data as SendRentRemindersJobData;
        return this.announcementsService.sendRentReminders(
          {
            propertyId: data.propertyId,
            residentId: data.residentId,
            residentIds: data.residentIds,
            channel: data.channel,
            kind: data.kind,
          },
          data.organizationId,
          data.userId,
        );
      }
      default:
        this.logger.warn(`Unknown job name: ${job.name}`);
        return null;
    }
  }
}
