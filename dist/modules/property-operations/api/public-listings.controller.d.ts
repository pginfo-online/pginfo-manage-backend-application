import { type PublicListingEnquiryDto } from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';
export declare class PublicListingsController {
    private readonly extras;
    constructor(extras: PropertyOpsExtrasService);
    getBySlug(slug: string): Promise<{
        id: string;
        name: string;
        type: import("@prisma/client").$Enums.PropertyType;
        slug: string | null;
        addressLine1: string;
        addressLine2: string | null;
        city: string;
        state: string;
        pincode: string;
        description: string;
        gender: string;
        amenities: string[];
        images: string[];
        coverImage: string;
        startingRentPaise: number | null;
        headline: string;
        highlights: string[];
        preferredTenants: string[];
        sharingTypes: string[];
        nearbyLandmarks: string[];
        physicalToursEnabled: boolean;
        videoToursEnabled: boolean;
        videoTourUrl: string | null;
        contactPhone: string | null;
        whatsappNumber: string | null;
        rules: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | null;
        foodSettings: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | null;
        mealSchedule: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | null;
        rooms: {
            id: string;
            roomNumber: string;
            floor: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            sharingLabel: string;
            rentAmount: number;
            unitType: string;
            gender: string;
            amenities: string[];
            images: string[];
            lockInPeriod: string | null;
            areaSqft: number | null;
            vacantBeds: number;
            totalBeds: number;
        }[];
    }>;
    submitEnquiry(slug: string, dto: PublicListingEnquiryDto): Promise<{
        success: boolean;
        enquiryId: string;
        message: string;
    }>;
}
