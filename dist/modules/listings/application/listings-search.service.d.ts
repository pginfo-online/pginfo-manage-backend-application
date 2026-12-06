import type { BrowsePropertiesQuery } from '../api/dto/listings.dto.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
export declare class ListingsSearchService {
    private readonly mongo;
    private readonly cache;
    private readonly maps;
    constructor(mongo: ListingsMongoService, cache: ListingsCacheService, maps: GoogleMapsService);
    private buildMatchFilter;
    private buildSort;
    private normalizeCard;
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
    contact(id: string): Promise<{
        phone: any;
        whatsapp: any;
        preferredContactHours: any;
    }>;
    suggestions(input: {
        q: string;
        cityId?: string;
        city?: string;
        category?: string;
        lat?: number;
        lng?: number;
    }): Promise<{
        items: unknown[];
    }>;
}
