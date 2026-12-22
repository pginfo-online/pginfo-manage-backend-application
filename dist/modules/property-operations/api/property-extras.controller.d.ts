import { type BulkCleanDto, type FoodSettingsDto, type ListingsOverviewQueryDto, type OccupancyTimelineQueryDto, type SavePropertyListingDto, type TimelineQueryDto, type UpdateCleaningLogDto } from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';
export declare class PropertyExtrasController {
    private readonly extras;
    constructor(extras: PropertyOpsExtrasService);
    getListingsOverview(orgId: string, query: ListingsOverviewQueryDto): Promise<{
        data: {
            id: string;
            name: string;
            type: import("@prisma/client").$Enums.PropertyType;
            city: string;
            state: string;
            addressLine1: string;
            addressLine2: string | null;
            pincode: string;
            gender: string;
            amenities: string[];
            images: string[];
            coverImage: string;
            listingSlug: string;
            isListedPublicly: boolean;
            startingRentPaise: number | null;
            sharingTypes: string[];
            preferredTenants: string[];
            roomCount: number;
            publishedRoomsCount: number;
            vacantBeds: number;
            leadsCount: number;
        }[];
        meta: {
            total: number;
            limit: number;
            hasMore: boolean;
            nextCursor?: string;
            page?: number;
            totalPages?: number;
        };
        kpis: {
            listedProperties: number;
            unlistedProperties: number;
            newLeads: number;
            physicalTours: number;
            videoTours: number;
            callsScheduled: number;
            reservedBeds: number;
            totalCollectionPaise: number;
            totalWishlists: number;
        };
        cities: string[];
    }>;
    getOccupancyTimeline(propertyId: string, orgId: string, query: OccupancyTimelineQueryDto): Promise<{
        property: {
            id: string;
            type: import("@prisma/client").$Enums.PropertyType;
            name: string;
            timezone: string;
        };
        range: {
            startDate: string;
            endDate: string;
        };
        availableFloors: string[];
        summary: {
            totalRooms: number;
            totalBeds: number;
            occupiedBeds: number;
            vacantBeds: number;
            futureBookings: number;
            underNotice: number;
            overbookedBeds: number;
            disabledBeds: number;
        };
        floors: {
            floor: string;
            rooms: Record<string, unknown>[];
        }[];
    }>;
    getTimeline(propertyId: string, orgId: string, query: TimelineQueryDto): Promise<import("../../../common/pagination/index.js").PaginatedResponse<import("../application/property-ops-extras.service.js").TimelineEvent>>;
    getFoodSettings(propertyId: string, orgId: string): Promise<{
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    }>;
    saveFoodSettings(propertyId: string, dto: FoodSettingsDto, orgId: string, userId: string): Promise<{
        type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
        included: boolean;
        monthlyChargePaise: number;
        timings: {
            breakfast: {
                end: string;
                enabled: boolean;
                start: string;
            };
            lunch: {
                end: string;
                enabled: boolean;
                start: string;
            };
            dinner: {
                end: string;
                enabled: boolean;
                start: string;
            };
            snacks: {
                end: string;
                enabled: boolean;
                start: string;
            };
        };
        notes?: string | undefined;
    }>;
    getCleaningChecklist(propertyId: string, orgId: string, floor?: string, status?: string): Promise<{
        summary: {
            total: number;
            clean: number;
            inProgress: number;
            needsCleaning: number;
        };
        floors: string[];
        items: {
            roomId: string;
            roomNumber: string;
            floor: string;
            sharingType: import("@prisma/client").$Enums.SharingType;
            roomStatus: import("@prisma/client").$Enums.RoomStatus;
            status: import("@prisma/client").$Enums.RoomCleaningStatus;
            cleanedBy: string | null;
            notes: string;
            tasks: {
                id: string;
                label: string;
                done: boolean;
            }[];
            lastCleanedAt: string | null;
            updatedAt: string | null;
        }[];
    }>;
    updateCleaningLog(propertyId: string, roomId: string, dto: UpdateCleaningLogDto, orgId: string, userId: string): Promise<{
        id: string;
        status: import("@prisma/client").$Enums.RoomCleaningStatus;
        updatedAt: Date;
        organizationId: string;
        propertyId: string;
        notes: string | null;
        roomId: string;
        cleanedBy: string | null;
        tasks: import("@prisma/client/runtime/library").JsonValue | null;
        lastCleanedAt: Date | null;
    }>;
    bulkMarkClean(propertyId: string, dto: BulkCleanDto, orgId: string, userId: string): Promise<{
        success: boolean;
        updatedCount: number;
    }>;
    getPropertyListing(propertyId: string, orgId: string): Promise<{
        id: string;
        name: string;
        type: import("@prisma/client").$Enums.PropertyType;
        city: string;
        state: string;
        addressLine1: string;
        addressLine2: string | null;
        pincode: string;
        description: string;
        gender: string;
        amenities: string[];
        images: string[];
        coverImage: string | null;
        contactPhone: string;
        rules: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | null;
        foodSettings: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | {
            type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
            included: boolean;
            monthlyChargePaise: number;
            timings: {
                breakfast: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                lunch: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                dinner: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                snacks: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
            };
            notes?: string | undefined;
        };
        isListedPublicly: boolean;
        listingSlug: string;
        listingConfig: {
            website: {
                email?: string | undefined;
                facebook?: string | undefined;
                twitter?: string | undefined;
                instagram?: string | undefined;
                youtube?: string | undefined;
                parking?: boolean | undefined;
                foodIncluded?: boolean | undefined;
                area?: number | undefined;
                location?: string | undefined;
                logo?: string | undefined;
                rules?: string | undefined;
                lockInMonths?: number | undefined;
                displayName?: string | undefined;
                operatingYears?: number | undefined;
                ownerBio?: string | undefined;
                services?: string | undefined;
                furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
                showGender?: boolean | undefined;
                foodAvailable?: boolean | undefined;
                electricityIncluded?: boolean | undefined;
                curfew?: string | undefined;
                depositDays?: number | undefined;
                noticeDays?: number | undefined;
                token?: number | undefined;
                maintenance?: number | undefined;
                frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
                plans?: {
                    rent: number;
                    months: number;
                    deposit?: number | undefined;
                }[] | undefined;
                google?: string | undefined;
                metaTitle?: string | undefined;
                metaDescription?: string | undefined;
                keywords?: string | undefined;
            } | undefined;
            headline: string;
            highlights: string[];
            preferredTenants: string[];
            sharingLabels: string[];
            startingRentPaise: number | null;
            showContactPhone: boolean;
            whatsappNumber: string;
            physicalToursEnabled: boolean;
            videoToursEnabled: boolean;
            videoTourUrl: string;
            nearbyLandmarks: string[];
            wishlistsCount: number;
        };
        rooms: {
            sharingLabel: string;
            vacantBeds: number;
            totalBeds: number;
            id: string;
            images: string[];
            isPublished: boolean;
            sharingType: import("@prisma/client").$Enums.SharingType;
            floor: string;
            roomNumber: string;
            rentAmount: number;
            isDisabledForRent: boolean;
            beds: {
                status: import("@prisma/client").$Enums.BedStatus;
                isDisabledForRent: boolean;
            }[];
        }[];
        enquiries: {
            id: string;
            status: import("@prisma/client").$Enums.LeadStatus;
            name: string;
            email: string | null;
            mobile: string;
            createdAt: Date;
            source: string | null;
            notes: string | null;
            visitScheduledAt: Date | null;
        }[];
    }>;
    savePropertyListing(propertyId: string, dto: SavePropertyListingDto, orgId: string, userId: string): Promise<{
        id: string;
        name: string;
        type: import("@prisma/client").$Enums.PropertyType;
        city: string;
        state: string;
        addressLine1: string;
        addressLine2: string | null;
        pincode: string;
        description: string;
        gender: string;
        amenities: string[];
        images: string[];
        coverImage: string | null;
        contactPhone: string;
        rules: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | null;
        foodSettings: string | number | boolean | import("@prisma/client/runtime/library").JsonObject | import("@prisma/client/runtime/library").JsonArray | {
            type: "VEG" | "NON_VEG" | "BOTH" | "NONE";
            included: boolean;
            monthlyChargePaise: number;
            timings: {
                breakfast: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                lunch: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                dinner: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
                snacks: {
                    end: string;
                    enabled: boolean;
                    start: string;
                };
            };
            notes?: string | undefined;
        };
        isListedPublicly: boolean;
        listingSlug: string;
        listingConfig: {
            website: {
                email?: string | undefined;
                facebook?: string | undefined;
                twitter?: string | undefined;
                instagram?: string | undefined;
                youtube?: string | undefined;
                parking?: boolean | undefined;
                foodIncluded?: boolean | undefined;
                area?: number | undefined;
                location?: string | undefined;
                logo?: string | undefined;
                rules?: string | undefined;
                lockInMonths?: number | undefined;
                displayName?: string | undefined;
                operatingYears?: number | undefined;
                ownerBio?: string | undefined;
                services?: string | undefined;
                furnishing?: "" | "Furnished" | "Semi Furnished" | "Unfurnished" | undefined;
                showGender?: boolean | undefined;
                foodAvailable?: boolean | undefined;
                electricityIncluded?: boolean | undefined;
                curfew?: string | undefined;
                depositDays?: number | undefined;
                noticeDays?: number | undefined;
                token?: number | undefined;
                maintenance?: number | undefined;
                frequency?: "Monthly" | "Quarterly" | "Half-yearly" | "Yearly" | undefined;
                plans?: {
                    rent: number;
                    months: number;
                    deposit?: number | undefined;
                }[] | undefined;
                google?: string | undefined;
                metaTitle?: string | undefined;
                metaDescription?: string | undefined;
                keywords?: string | undefined;
            } | undefined;
            headline: string;
            highlights: string[];
            preferredTenants: string[];
            sharingLabels: string[];
            startingRentPaise: number | null;
            showContactPhone: boolean;
            whatsappNumber: string;
            physicalToursEnabled: boolean;
            videoToursEnabled: boolean;
            videoTourUrl: string;
            nearbyLandmarks: string[];
            wishlistsCount: number;
        };
        rooms: {
            sharingLabel: string;
            vacantBeds: number;
            totalBeds: number;
            id: string;
            images: string[];
            isPublished: boolean;
            sharingType: import("@prisma/client").$Enums.SharingType;
            floor: string;
            roomNumber: string;
            rentAmount: number;
            isDisabledForRent: boolean;
            beds: {
                status: import("@prisma/client").$Enums.BedStatus;
                isDisabledForRent: boolean;
            }[];
        }[];
        enquiries: {
            id: string;
            status: import("@prisma/client").$Enums.LeadStatus;
            name: string;
            email: string | null;
            mobile: string;
            createdAt: Date;
            source: string | null;
            notes: string | null;
            visitScheduledAt: Date | null;
        }[];
    }>;
}
