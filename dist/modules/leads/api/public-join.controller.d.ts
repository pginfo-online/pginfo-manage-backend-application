import { LeadsService } from '../application/leads.service.js';
import { type PublicJoinDto } from './dto/lead.dto.js';
export declare class PublicJoinController {
    private readonly leadsService;
    constructor(leadsService: LeadsService);
    getJoinContext(propertyId: string, roomId?: string): Promise<{
        property: {
            id: string;
            name: string;
            type: import("@prisma/client").$Enums.PropertyType;
            address: string;
        };
        selectedRoom: {
            id: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            roomNumber: string;
            floor: string;
            rentAmount: number;
        } | null;
        availableRooms: {
            id: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            roomNumber: string;
            floor: string;
            rentAmount: number;
        }[];
    }>;
    submitJoin(dto: PublicJoinDto): Promise<{
        id: string;
        status: string;
        propertyName: string;
        roomNumber: string | null;
        message: string;
    }>;
}
