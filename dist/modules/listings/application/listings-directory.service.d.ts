import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
export declare class ListingsDirectoryService {
    private readonly mongo;
    private readonly cache;
    constructor(mongo: ListingsMongoService, cache: ListingsCacheService);
    exploreSummary(input: {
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
    areas(cityId: string, query?: {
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
    findOrCreateArea(cityId: string, rawName: string): Promise<{
        id: string;
        name: string;
    }>;
}
