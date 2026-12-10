import type { Request } from 'express';
import type { PlatformAdminContext } from '../../admin/domain/admin-permissions.js';
import { type DemoQuery, type Pagination, type ResourceFields, type ResourceQuery, type TicketQuery, type UpdateDemo, type UpdateResource, type UpdateTicket } from '../domain/support.schemas.js';
import { type SupportUpload } from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';
import { SupportResourcesService } from '../application/support-resources.service.js';
export declare class AdminSupportController {
    private readonly queries;
    private readonly requests;
    private readonly resources;
    constructor(queries: SupportQueriesService, requests: SupportRequestsService, resources: SupportResourcesService);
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
            metadata: import("@prisma/client/runtime/library").JsonValue;
            action: string;
            entityId: string | null;
        }[];
    }>;
    agents(): Promise<{
        id: string;
        firstName: string;
        lastName: string | null;
    }[]>;
    tickets(query: TicketQuery): Promise<{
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
    ticket(id: string): Promise<{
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
    history(id: string, query: Pagination): Promise<{
        data: {
            id: string;
            status: import("@prisma/client").$Enums.SupportTicketStatus;
            createdAt: Date;
            changes: import("@prisma/client/runtime/library").JsonValue;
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
    attachment(id: string, attachmentId: string): Promise<{
        url: string;
    }>;
    updateTicket(id: string, dto: UpdateTicket, admin: PlatformAdminContext, request: Request): Promise<{
        id: string;
        version: number;
    }>;
    demos(query: DemoQuery): Promise<{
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
    updateDemo(id: string, dto: UpdateDemo, admin: PlatformAdminContext, request: Request): Promise<{
        id: string;
        version: number;
    }>;
    listResources(query: ResourceQuery): Promise<{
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
    createResource(dto: ResourceFields, video: SupportUpload | undefined, admin: PlatformAdminContext, request: Request): Promise<{
        id: string;
        version: number;
    }>;
    updateResource(id: string, dto: UpdateResource, video: SupportUpload | undefined, admin: PlatformAdminContext, request: Request): Promise<{
        id: string;
        version: number;
    }>;
    deleteResource(id: string, { version }: {
        version: number;
    }, admin: PlatformAdminContext, request: Request): Promise<{
        id: string;
    }>;
}
