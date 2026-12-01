import { WorkerHost } from '@nestjs/bullmq';
import { type OnApplicationBootstrap } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { TenancyTemplatesService } from '../modules/communications/application/tenancy-templates.service.js';
import { AnnouncementsService } from '../modules/communications/application/announcements.service.js';
export declare const COMMUNICATIONS_QUEUE = "communications-queue";
export interface SendAnnouncementJobData {
    announcementId: string;
    organizationId: string;
    userId: string;
}
export interface SendRentRemindersJobData {
    organizationId: string;
    propertyId?: string;
    residentId?: string;
    channel: 'WHATSAPP' | 'EMAIL' | 'BOTH';
    userId: string;
}
export declare class CommunicationsProcessor extends WorkerHost implements OnApplicationBootstrap {
    private readonly announcementsService;
    private readonly tenancyTemplates;
    private readonly queue;
    private readonly logger;
    constructor(announcementsService: AnnouncementsService, tenancyTemplates: TenancyTemplatesService, queue: Queue);
    onApplicationBootstrap(): Promise<void>;
    process(job: Job<SendAnnouncementJobData | SendRentRemindersJobData>): Promise<unknown>;
}
