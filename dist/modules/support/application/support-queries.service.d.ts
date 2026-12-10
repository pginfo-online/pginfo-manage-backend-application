import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import type { DemoQuery, Pagination, ResourceQuery, TicketQuery } from '../domain/support.schemas.js';
import { SupportMediaService } from './support-media.service.js';
export declare const personSelect: {
    id: true;
    firstName: true;
    lastName: true;
};
export declare const ticketSelect: {
    id: true;
    number: true;
    description: true;
    status: true;
    priority: true;
    resolution: true;
    createdAt: true;
    updatedAt: true;
    resolvedAt: true;
};
export declare const demoSelect: {
    id: true;
    fullName: true;
    contact: true;
    capacity: true;
    scheduledAt: true;
    status: true;
    message: true;
    version: true;
    createdAt: true;
    updatedAt: true;
};
export declare function pageWindow({ page, limit }: Pagination): {
    skip: number;
    take: number;
};
export declare function ticketWhere(query: TicketQuery, requesterId?: string): Prisma.SupportTicketWhereInput;
export declare class SupportQueriesService {
    private readonly db;
    private readonly media;
    constructor(db: PrismaService, media: SupportMediaService);
    private page;
    myTickets(userId: string, query: TicketQuery): Promise<{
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
    adminTickets(query: TicketQuery): Promise<{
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
            requester: {
                id: string;
                firstName: string;
                lastName: string | null;
            };
            assignee: {
                id: string;
                firstName: string;
                lastName: string | null;
            } | null;
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    myTicket(userId: string, id: string): Promise<{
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
    adminTicket(id: string): Promise<{
        number: number;
        id: string;
        status: import("@prisma/client").$Enums.SupportTicketStatus;
        createdAt: Date;
        updatedAt: Date;
        description: string;
        version: number;
        resolution: string | null;
        resolvedAt: Date | null;
        priority: import("@prisma/client").$Enums.SupportPriority;
        reportedUrgent: boolean;
        requester: {
            id: string;
            email: string | null;
            mobile: string | null;
            firstName: string;
            lastName: string | null;
        };
        assignee: {
            id: string;
            firstName: string;
            lastName: string | null;
        } | null;
        attachments: {
            id: string;
            bytes: number;
            filename: string;
            contentType: string;
        }[];
    }>;
    ticketHistory(id: string, query: Pagination): Promise<{
        data: {
            id: string;
            status: import("@prisma/client").$Enums.SupportTicketStatus;
            createdAt: Date;
            changes: Prisma.JsonValue;
            actor: {
                id: string;
                firstName: string;
                lastName: string | null;
            };
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    attachment(id: string, attachmentId: string, requesterId?: string): Promise<{
        url: string;
    }>;
    adminDemos(query: DemoQuery): Promise<{
        data: {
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
        }[];
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
    }>;
    resources(query: ResourceQuery, includeDrafts?: boolean): Promise<{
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
    agents(): Promise<{
        id: string;
        firstName: string;
        lastName: string | null;
    }[]>;
    activity(query: Pagination): Promise<{
        meta: {
            page: number;
            limit: number;
            total: number;
            hasMore: boolean;
            totalPages: number;
        };
        data: {
            actor: {
                id: string;
                firstName: string;
                lastName: string | null;
            } | null;
            id: string;
            createdAt: Date;
            metadata: Prisma.JsonValue;
            action: string;
            entityId: string | null;
        }[];
    }>;
    dashboard(): Promise<{
        tickets: {
            [k: string]: number;
        };
        demos: {
            [k: string]: number;
        };
        unassigned: number;
        urgent: number;
        openedLast7Days: number;
        resolvedLast7Days: number;
    }>;
}
