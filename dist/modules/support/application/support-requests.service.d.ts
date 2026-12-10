import { PrismaService } from '../../../platform/database/index.js';
import { AdminAuditService, type AdminRequestMetadata } from '../../admin/application/admin-audit.service.js';
import type { CreateDemo, CreateTicket, UpdateDemo, UpdateTicket } from '../domain/support.schemas.js';
import { SupportMediaService, type SupportUpload } from './support-media.service.js';
export declare function assertVersion(expected: number, current: number): void;
export declare class SupportRequestsService {
    private readonly db;
    private readonly audit;
    private readonly media;
    constructor(db: PrismaService, audit: AdminAuditService, media: SupportMediaService);
    createTicket(userId: string, dto: CreateTicket, files: SupportUpload[]): Promise<Omit<{
        number: number;
        id: string;
        status: import("@prisma/client").$Enums.SupportTicketStatus;
        createdAt: Date;
        updatedAt: Date;
        description: string;
        resolution: string | null;
        resolvedAt: Date | null;
        priority: import("@prisma/client").$Enums.SupportPriority;
        requestHash: string;
    }, "requestHash">>;
    updateTicket(id: string, dto: UpdateTicket, actor: string, request: AdminRequestMetadata): Promise<{
        id: string;
        version: number;
    }>;
    createDemo(userId: string, dto: CreateDemo): Promise<Omit<{
        id: string;
        message: string | null;
        status: import("@prisma/client").$Enums.SupportDemoStatus;
        createdAt: Date;
        updatedAt: Date;
        contact: string;
        version: number;
        scheduledAt: Date;
        fullName: string;
        capacity: number;
        requestHash: string;
    }, "requestHash">>;
    updateDemo(id: string, dto: UpdateDemo, actor: string, request: AdminRequestMetadata): Promise<{
        id: string;
        version: number;
    }>;
    readNotification(userId: string, id: string): Promise<{
        id: string;
    }>;
}
