import { type CreateDemo, type CreateTicket, type Pagination, type ResourceQuery, type TicketQuery } from '../domain/support.schemas.js';
import { type SupportUpload } from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';
export declare class SupportController {
    private readonly queries;
    private readonly requests;
    constructor(queries: SupportQueriesService, requests: SupportRequestsService);
    resources(query: ResourceQuery): Promise<{
        data: {
            id: string;
            thumbnailUrl: string | null;
            kind: import("@prisma/client").$Enums.SupportResourceKind;
            title: string;
            body: string | null;
            videoUrl: string | null;
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    tickets(userId: string, query: TicketQuery): Promise<{
        data: {
            number: number;
            id: string;
            status: import("@prisma/client").$Enums.SupportTicketStatus;
            createdAt: Date;
            updatedAt: Date;
            description: string;
            resolution: string | null;
            resolvedAt: Date | null;
            priority: import("@prisma/client").$Enums.SupportPriority;
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    ticket(userId: string, id: string): Promise<{
        number: number;
        id: string;
        status: import("@prisma/client").$Enums.SupportTicketStatus;
        createdAt: Date;
        updatedAt: Date;
        description: string;
        resolution: string | null;
        resolvedAt: Date | null;
        priority: import("@prisma/client").$Enums.SupportPriority;
        attachments: {
            id: string;
            bytes: number;
            filename: string;
            contentType: string;
        }[];
        events: {
            id: string;
            status: import("@prisma/client").$Enums.SupportTicketStatus;
            createdAt: Date;
        }[];
    }>;
    attachment(userId: string, id: string, attachmentId: string): Promise<{
        url: string;
    }>;
    createTicket(userId: string, dto: CreateTicket, files?: SupportUpload[]): Promise<Omit<{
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
    notifications(userId: string, query: Pagination): Promise<{
        data: {
            id: string;
            message: string;
            createdAt: Date;
            title: string;
            ticketId: string | null;
            readAt: Date | null;
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    readNotification(userId: string, id: string): Promise<{
        id: string;
    }>;
}
