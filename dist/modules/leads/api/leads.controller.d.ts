import { LeadsService } from '../application/leads.service.js';
import { type CreateLeadDto, type UpdateLeadDto, type QueryLeadsDto, type LeadStatsQueryDto } from './dto/lead.dto.js';
export declare class LeadsController {
    private readonly leadsService;
    constructor(leadsService: LeadsService);
    create(dto: CreateLeadDto, orgId: string): Promise<{
        property: {
            id: string;
            name: string;
            city: string;
        };
    } & {
        id: string;
        status: import("@prisma/client").$Enums.LeadStatus;
        name: string;
        email: string | null;
        mobile: string;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string;
        source: string | null;
        notes: string | null;
        sharingPreference: string | null;
        budget: number | null;
        visitScheduledAt: Date | null;
    } & {
        alternatePhone: string | null;
        visitType: string | null;
        notes: string | null;
    }>;
    findAll(query: QueryLeadsDto, orgId: string): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            id: string;
            name: string;
            city: string;
        };
    } & {
        id: string;
        status: import("@prisma/client").$Enums.LeadStatus;
        name: string;
        email: string | null;
        mobile: string;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string;
        source: string | null;
        notes: string | null;
        sharingPreference: string | null;
        budget: number | null;
        visitScheduledAt: Date | null;
    } & {
        alternatePhone: string | null;
        visitType: string | null;
        notes: string | null;
    }>>;
    stats(query: LeadStatsQueryDto, orgId: string): Promise<{
        total: number;
        byStatus: {
            [k: string]: number;
        };
        conversionRate: number;
    }>;
    findOne(id: string, orgId: string): Promise<{
        property: {
            id: string;
            name: string;
            city: string;
        };
    } & {
        id: string;
        status: import("@prisma/client").$Enums.LeadStatus;
        name: string;
        email: string | null;
        mobile: string;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string;
        source: string | null;
        notes: string | null;
        sharingPreference: string | null;
        budget: number | null;
        visitScheduledAt: Date | null;
    } & {
        alternatePhone: string | null;
        visitType: string | null;
        notes: string | null;
    }>;
    update(id: string, dto: UpdateLeadDto, orgId: string): Promise<{
        property: {
            id: string;
            name: string;
            city: string;
        };
    } & {
        id: string;
        status: import("@prisma/client").$Enums.LeadStatus;
        name: string;
        email: string | null;
        mobile: string;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        propertyId: string;
        source: string | null;
        notes: string | null;
        sharingPreference: string | null;
        budget: number | null;
        visitScheduledAt: Date | null;
    } & {
        alternatePhone: string | null;
        visitType: string | null;
        notes: string | null;
    }>;
    delete(id: string, orgId: string): Promise<{
        success: boolean;
        message: string;
    }>;
}
