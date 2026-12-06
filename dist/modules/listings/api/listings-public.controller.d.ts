import { type BrowsePropertiesQuery } from './dto/listings.dto.js';
import { ListingsDirectoryService } from '../application/listings-directory.service.js';
import { ListingsSearchService } from '../application/listings-search.service.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
export declare class ListingsPublicController {
    private readonly directory;
    private readonly search;
    private readonly maps;
    constructor(directory: ListingsDirectoryService, search: ListingsSearchService, maps: GoogleMapsService);
    exploreSummary(query: {
        cityId?: string;
        city?: string;
    }): Promise<Record<string, unknown> | {
        stats: {
            totalPropertiesDisplay: string;
            approvedPropertiesCount: number;
            activePgOwnersDisplay: string;
        };
        selectedCity: {
            id: string;
            name: string;
            state: string | null;
            propertyCount: number;
            imageUrl: string | null;
        };
        popularCities: {
            id: string;
            name: string;
            state: string | null;
            propertyCount: number;
            imageUrl: string | null;
        }[];
        popularLocalities: {
            id: string;
            name: string;
            cityId: string;
            cityName: string;
            propertyCount: number;
            imageUrl: string | null;
        }[];
        featuredProperties: {
            _id: string;
            id: string;
            title: any;
            category: any;
            propertyType: any;
            gender: any;
            area: any;
            city: any;
            pricing: {
                expectedPrice: any;
            };
            isVerified: boolean;
            photos: {
                url: string;
                thumbnailUrl: string;
            }[];
        }[];
    }>;
    suggestions(query: {
        q: string;
        cityId?: string;
        city?: string;
        category?: string;
        lat?: number;
        lng?: number;
    }): Promise<{
        items: unknown[];
    }>;
    browse(query: BrowsePropertiesQuery): Promise<Record<string, unknown> | {
        items: {
            _id: string;
            id: string;
            title: string;
            category: string;
            propertyType: string;
            purpose: string;
            city: string;
            cityId: string | null;
            area: string;
            areaId: string | null;
            address: string;
            landmark: string;
            coordinates: {
                lng: number;
                lat: number;
            } | null;
            distanceKm: number | null;
            pricing: {
                expectedPrice: number;
                securityDeposit: number;
                bookingAmount: number;
            };
            minRent: number;
            maxRent: number;
            gender: string | null;
            shareTypes: string[];
            roomConfigs: {
                shareType: unknown;
                rent: number;
                depositAmount: number;
                totalBeds: number;
                availableBeds: number;
                bathroomType: {};
                acIncluded: boolean;
            }[];
            foodIncluded: boolean;
            food: {};
            amenities: string[];
            photos: {
                url: string;
                thumbnailUrl: string;
                caption: {} | null;
                isMain: boolean;
            }[];
            isVerified: boolean;
            isFeatured: boolean;
            dataQualityScore: number;
            bhk: {} | null;
            carpetAreaSqFt: {} | null;
            commercialSubtype: {} | null;
        }[];
        nextCursor: string | null;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNext: boolean;
        };
    }>;
    contact(id: string): Promise<{
        phone: any;
        whatsapp: any;
        preferredContactHours: any;
    }>;
    detail(id: string): Promise<{
        photos: {
            url: string;
            thumbnailUrl: string;
            caption: {} | null;
            isMain: boolean;
        }[];
        description: string;
        pgDetails: any;
        residentialDetails: any;
        commercialDetails: any;
        nearbyPlaces: any[];
        listedBy: any;
        preferredContactHours: any;
        views: number;
        ownerSummary: {
            name: string;
            isVerified: boolean;
        } | null;
        _id: string;
        id: string;
        title: string;
        category: string;
        propertyType: string;
        purpose: string;
        city: string;
        cityId: string | null;
        area: string;
        areaId: string | null;
        address: string;
        landmark: string;
        coordinates: {
            lng: number;
            lat: number;
        } | null;
        distanceKm: number | null;
        pricing: {
            expectedPrice: number;
            securityDeposit: number;
            bookingAmount: number;
        };
        minRent: number;
        maxRent: number;
        gender: string | null;
        shareTypes: string[];
        roomConfigs: {
            shareType: unknown;
            rent: number;
            depositAmount: number;
            totalBeds: number;
            availableBeds: number;
            bathroomType: {};
            acIncluded: boolean;
        }[];
        foodIncluded: boolean;
        food: {};
        amenities: string[];
        isVerified: boolean;
        isFeatured: boolean;
        dataQualityScore: number;
        bhk: {} | null;
        carpetAreaSqFt: {} | null;
        commercialSubtype: {} | null;
    }>;
    areas(cityId: string, query: {
        q?: string;
        name?: string;
        limit?: number;
    }): Promise<{
        items: Array<Record<string, unknown>>;
    } | {
        items: {
            id: string;
            name: string;
            order: number;
            propertyCount: number;
            imageUrl: string | null;
        }[];
    }>;
    cities(query: {
        q?: string;
        name?: string;
        after?: string;
        popularOnly?: boolean;
        includeEmpty?: boolean;
        limit?: number;
    }): Promise<{
        items: Array<Record<string, unknown>>;
        nextCursor: string | null;
    } | {
        items: {
            id: string;
            name: string;
            state: string | null;
            order: number;
            propertyCount: number;
            imageUrl: string | null;
        }[];
        nextCursor: string | null;
    }>;
    findOrCreateArea(body: {
        cityId: string;
        name: string;
    }): Promise<{
        id: string;
        name: string;
    }>;
    geocode(query: {
        address?: string;
        placeId?: string;
    }): Promise<{
        location: import("../infrastructure/google-maps.service.js").GeocodedLocation | null;
    }>;
    reverseGeocode(query: {
        lat: number;
        lng: number;
    }): Promise<{
        location: import("../infrastructure/google-maps.service.js").GeocodedLocation | null;
    }>;
}
