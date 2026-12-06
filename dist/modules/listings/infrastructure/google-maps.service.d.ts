import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/index.js';
import { ListingsCacheService } from './listings-cache.service.js';
export interface GeocodedLocation {
    lat: number;
    lng: number;
    formattedAddress: string;
    placeId: string | null;
    city: string | null;
    area: string | null;
    state: string | null;
    postalCode: string | null;
}
export interface PlaceSuggestion {
    placeId: string;
    description: string;
    mainText: string;
    secondaryText: string;
}
export declare class GoogleMapsService {
    private readonly config;
    private readonly cache;
    private readonly logger;
    constructor(config: ConfigService<EnvConfig, true>, cache: ListingsCacheService);
    private get apiKey();
    private hashKey;
    autocomplete(input: string, options?: {
        city?: string;
        lat?: number;
        lng?: number;
    }): Promise<PlaceSuggestion[]>;
    geocode(address: string): Promise<GeocodedLocation | null>;
    geocodePlaceId(placeId: string): Promise<GeocodedLocation | null>;
    reverseGeocode(lat: number, lng: number): Promise<GeocodedLocation | null>;
    private parseGeocodeResponse;
}
