import type { Queue } from 'bullmq';
import type { z } from 'zod';
import { type SendRentRemindersJobData } from '../domain/communications-queue.js';
import { AnnouncementsService } from '../application/announcements.service.js';
import { queueRentReminderSchema, type CreateAnnouncementDto, type SendRentReminderDto, type QueryAnnouncementsDto } from './dto/announcement.dto.js';
export declare class AnnouncementsController {
    private readonly announcementsService;
    private readonly queue;
    private readonly logger;
    private readonly localBatches;
    constructor(announcementsService: AnnouncementsService, queue: Queue<SendRentRemindersJobData>);
    private hasActiveBullWorker;
    private trackLocalBatch;
    queueRentReminders(dto: z.infer<typeof queueRentReminderSchema>, organizationId: string, userId: string): Promise<{
        requestId: string;
    }>;
    rentReminderBatch(requestId: string, organizationId: string, userId: string): Promise<{
        state: "unknown" | import("bullmq").JobState;
        result: any;
    }>;
    private batchKey;
    create(dto: CreateAnnouncementDto, orgId: string, userId: string): Promise<{
        property: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import("@prisma/client").$Enums.AnnouncementStatus;
        createdAt: Date;
        updatedAt: Date;
        createdBy: string;
        organizationId: string;
        title: string;
        propertyId: string | null;
        body: string;
        scope: import("@prisma/client").$Enums.AnnouncementScope;
        scheduledAt: Date | null;
        sentAt: Date | null;
    }>;
    findAll(query: QueryAnnouncementsDto, orgId: string): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import("@prisma/client").$Enums.AnnouncementStatus;
        createdAt: Date;
        updatedAt: Date;
        createdBy: string;
        organizationId: string;
        title: string;
        propertyId: string | null;
        body: string;
        scope: import("@prisma/client").$Enums.AnnouncementScope;
        scheduledAt: Date | null;
        sentAt: Date | null;
    }>>;
    whatsappReminderHistory(residentId: string, orgId: string): Promise<unknown>;
    findOne(id: string, orgId: string): Promise<{
        property: {
            id: string;
            name: string;
        } | null;
    } & {
        id: string;
        status: import("@prisma/client").$Enums.AnnouncementStatus;
        createdAt: Date;
        updatedAt: Date;
        createdBy: string;
        organizationId: string;
        title: string;
        propertyId: string | null;
        body: string;
        scope: import("@prisma/client").$Enums.AnnouncementScope;
        scheduledAt: Date | null;
        sentAt: Date | null;
    }>;
    send(id: string, orgId: string, userId: string): Promise<{
        announcement: {
            id: string;
            status: import("@prisma/client").$Enums.AnnouncementStatus;
            createdAt: Date;
            updatedAt: Date;
            createdBy: string;
            organizationId: string;
            title: string;
            propertyId: string | null;
            body: string;
            scope: import("@prisma/client").$Enums.AnnouncementScope;
            scheduledAt: Date | null;
            sentAt: Date | null;
        };
        deliveryStats: {
            recipientsTotal: number;
            sentCount: number;
            failedCount: number;
            lastWhatsappError: string | null;
        };
    }>;
    sendRentReminders(dto: SendRentReminderDto, orgId: string, userId: string): Promise<{
        remindersSent: number;
        failedCount: number;
        whatsapp: {
            accepted: number;
            failed: number;
            skipped: number;
        };
        email: {
            accepted: number;
            failed: number;
            skipped: number;
        };
        missingMandates: number;
        noDuesCount: number;
        whatsappUnconfirmed: number;
        whatsappMessageId: null;
        whatsappError: null;
        failedResidentIds: string[];
        totalRemindedPaise: number;
        totalRemindedFormatted: string;
    }>;
}
