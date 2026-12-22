import { PrismaService } from '../../../platform/database/index.js';
import type { CreateLeadDto, UpdateLeadDto, QueryLeadsDto, PublicJoinDto } from '../api/dto/lead.dto.js';
export declare class LeadsService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    private encodeLeadNotes;
    private parseLeadMeta;
    private formatLead;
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
    findAll(orgId: string, query: QueryLeadsDto): Promise<import("../../../common/pagination/index.js").PaginatedResponse<{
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
    findById(id: string, orgId: string): Promise<{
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
    stats(orgId: string, propertyId?: string): Promise<{
        total: number;
        byStatus: {
            [k: string]: number;
        };
        conversionRate: number;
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
    getPublicJoinContext(propertyId: string, roomId?: string): Promise<{
        property: {
            id: string;
            name: string;
            type: import("@prisma/client").$Enums.PropertyType;
            address: string;
        };
        selectedRoom: {
            id: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            floor: string;
            roomNumber: string;
            rentAmount: number;
        } | null;
        availableRooms: {
            id: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            floor: string;
            roomNumber: string;
            rentAmount: number;
        }[];
    }>;
    submitPublicJoin(dto: PublicJoinDto): Promise<{
        id: string;
        status: string;
        propertyName: string;
        roomNumber: string | null;
        message: string;
    }>;
}
