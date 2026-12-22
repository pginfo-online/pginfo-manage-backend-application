import { RoomsService } from '../application/rooms.service.js';
import { type CreateRoomDto, type UpdateRoomDto, type CreateBedDto, type UpdateBedDto, type QueryRoomsDto } from './dto/room.dto.js';
export declare class RoomsController {
    private readonly roomsService;
    constructor(roomsService: RoomsService);
    createRoom(propertyId: string, dto: CreateRoomDto, orgId: string, userId: string): Promise<{
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            rentAmount: number | null;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    }>;
    findRooms(propertyId: string, orgId: string): Promise<({
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    })[] | import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    }>>;
    floors(propertyId: string, orgId: string): Promise<string[]>;
    getOrganizationInventory(orgId: string): Promise<any>;
    findOrgRoomsPage(query: QueryRoomsDto, orgId: string): Promise<({
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    })[] | import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    }>>;
    findRoomsPage(propertyId: string, query: QueryRoomsDto, orgId: string): Promise<({
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    })[] | import("../../../common/pagination/index.js").PaginatedResponse<{
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    } & {
        beds: {
            bedNumber: string;
        }[];
    }>>;
    findOneRoom(id: string, orgId: string): Promise<{
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        beds: ({
            residents: {
                id: string;
                status: import("@prisma/client").$Enums.ResidentStatus;
                mobile: string;
                firstName: string;
                lastName: string | null;
                monthlyRent: number;
                joiningDate: Date;
            }[];
            bookings: {
                id: string;
                status: import("@prisma/client").$Enums.BookingStatus;
                guestName: string;
                guestMobile: string;
                expectedMoveIn: Date;
            }[];
        } & {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            createdAt: Date;
            updatedAt: Date;
            organizationId: string;
            roomId: string;
            rentAmount: number | null;
            remarks: string | null;
            isDisabledForRent: boolean;
            bedNumber: string;
        })[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    }>;
    updateRoom(id: string, dto: UpdateRoomDto, orgId: string, userId: string): Promise<{
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    }>;
    getInventoryStats(propertyId: string, orgId: string): Promise<any>;
    toggleDisableRent(id: string, orgId: string, userId: string): Promise<{
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    }>;
    togglePublish(id: string, orgId: string, userId: string): Promise<{
        beds: {
            id: string;
            status: import("@prisma/client").$Enums.BedStatus;
            isDisabledForRent: boolean;
            bedNumber: string;
        }[];
    } & {
        id: string;
        status: import("@prisma/client").$Enums.RoomStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        description: string | null;
        gender: string;
        amenities: string[];
        isVerified: boolean;
        propertyId: string;
        images: string[];
        isPublished: boolean;
        sharingType: import("@prisma/client").$Enums.SharingType;
        floor: string;
        roomNumber: string;
        rentAmount: number;
        typeTags: string[];
        availableFrom: Date | null;
        unitType: string;
        remarks: string | null;
        lockInPeriod: string | null;
        dailyStayMinPaise: number | null;
        dailyStayMaxPaise: number | null;
        areaSqft: number | null;
        isDisabledForRent: boolean;
    }>;
    archiveRoom(id: string, orgId: string, userId: string): Promise<{
        success: boolean;
        message: string;
    }>;
    addBed(roomId: string, dto: CreateBedDto, orgId: string, userId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.BedStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        roomId: string;
        rentAmount: number | null;
        remarks: string | null;
        isDisabledForRent: boolean;
        bedNumber: string;
    }>;
    updateBed(id: string, dto: UpdateBedDto, orgId: string, userId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.BedStatus;
        createdAt: Date;
        updatedAt: Date;
        organizationId: string;
        roomId: string;
        rentAmount: number | null;
        remarks: string | null;
        isDisabledForRent: boolean;
        bedNumber: string;
    }>;
    archiveBed(id: string, orgId: string, userId: string): Promise<{
        success: boolean;
        message: string;
    }>;
}
