var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var GoogleMapsService_1;
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ListingsCacheService } from './listings-cache.service.js';
let GoogleMapsService = GoogleMapsService_1 = class GoogleMapsService {
    config;
    cache;
    logger = new Logger(GoogleMapsService_1.name);
    constructor(config, cache) {
        this.config = config;
        this.cache = cache;
    }
    get apiKey() {
        return this.config.get('GOOGLE_MAPS_API_KEY') ?? '';
    }
    hashKey(prefix, input) {
        const digest = createHash('sha256').update(input).digest('hex').slice(0, 24);
        return `listings:maps:${prefix}:${digest}`;
    }
    async autocomplete(input, options) {
        const trimmed = input.trim();
        if (!this.apiKey || trimmed.length < 3)
            return [];
        const scopedInput = options?.city
            ? `${trimmed}, ${options.city}`
            : trimmed;
        const cacheKey = this.hashKey('ac', `${scopedInput}:${options?.lat ?? ''}:${options?.lng ?? ''}`);
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        try {
            const url = new URL('https://maps.googleapis.com/maps/api/place/autocomplete/json');
            url.searchParams.set('input', scopedInput);
            url.searchParams.set('components', 'country:in');
            url.searchParams.set('key', this.apiKey);
            if (options?.lat !== undefined && options?.lng !== undefined) {
                url.searchParams.set('location', `${options.lat},${options.lng}`);
                url.searchParams.set('radius', '30000');
            }
            const response = await fetch(url, {
                signal: AbortSignal.timeout(2500),
            });
            if (!response.ok)
                return [];
            const data = (await response.json());
            if (data.status !== 'OK' || !Array.isArray(data.predictions))
                return [];
            const suggestions = data.predictions
                .filter((p) => Boolean(p.place_id && p.description))
                .slice(0, 6)
                .map((p) => ({
                placeId: p.place_id,
                description: p.description,
                mainText: p.structured_formatting?.main_text ?? p.description,
                secondaryText: p.structured_formatting?.secondary_text ?? '',
            }));
            await this.cache.setJson(cacheKey, suggestions, 900);
            return suggestions;
        }
        catch (error) {
            this.logger.debug(`Google Places autocomplete failed: ${error instanceof Error ? error.message : String(error)}`);
            return [];
        }
    }
    async geocode(address) {
        const trimmed = address.trim();
        if (!this.apiKey || trimmed.length < 3)
            return null;
        const cacheKey = this.hashKey('geo', trimmed.toLowerCase());
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        try {
            const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
            url.searchParams.set('address', trimmed);
            url.searchParams.set('components', 'country:IN');
            url.searchParams.set('key', this.apiKey);
            const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
            if (!response.ok)
                return null;
            const parsed = await this.parseGeocodeResponse(await response.json());
            if (parsed)
                await this.cache.setJson(cacheKey, parsed, 86400);
            return parsed;
        }
        catch (error) {
            this.logger.debug(`Google geocode failed: ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    }
    async geocodePlaceId(placeId) {
        const trimmed = placeId.trim();
        if (!this.apiKey || !trimmed)
            return null;
        const cacheKey = this.hashKey('place', trimmed);
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        try {
            const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
            url.searchParams.set('place_id', trimmed);
            url.searchParams.set('key', this.apiKey);
            const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
            if (!response.ok)
                return null;
            const parsed = await this.parseGeocodeResponse(await response.json());
            if (parsed)
                await this.cache.setJson(cacheKey, parsed, 86400);
            return parsed;
        }
        catch (error) {
            this.logger.debug(`Google place geocode failed: ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    }
    async reverseGeocode(lat, lng) {
        if (!this.apiKey)
            return null;
        const cacheKey = this.hashKey('rgeo', `${lat.toFixed(4)},${lng.toFixed(4)}`);
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        try {
            const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
            url.searchParams.set('latlng', `${lat},${lng}`);
            url.searchParams.set('key', this.apiKey);
            const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
            if (!response.ok)
                return null;
            const parsed = await this.parseGeocodeResponse(await response.json());
            if (parsed)
                await this.cache.setJson(cacheKey, parsed, 86400);
            return parsed;
        }
        catch (error) {
            this.logger.debug(`Google reverse geocode failed: ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    }
    async parseGeocodeResponse(body) {
        const data = body;
        const first = data?.results?.[0];
        const loc = first?.geometry?.location;
        if (data?.status !== 'OK' ||
            !first ||
            typeof loc?.lat !== 'number' ||
            typeof loc?.lng !== 'number') {
            return null;
        }
        let city = null;
        let area = null;
        let state = null;
        let postalCode = null;
        for (const comp of first.address_components ?? []) {
            const types = comp.types ?? [];
            const val = comp.long_name?.trim() ?? null;
            if (!val)
                continue;
            if (types.includes('postal_code'))
                postalCode = val;
            else if (types.includes('administrative_area_level_1'))
                state = val;
            else if (types.includes('locality'))
                city = val;
            else if (!area &&
                (types.includes('sublocality_level_1') ||
                    types.includes('sublocality') ||
                    types.includes('neighborhood'))) {
                area = val;
            }
        }
        return {
            lat: loc.lat,
            lng: loc.lng,
            formattedAddress: first.formatted_address ?? '',
            placeId: first.place_id ?? null,
            city,
            area,
            state,
            postalCode,
        };
    }
};
GoogleMapsService = GoogleMapsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService,
        ListingsCacheService])
], GoogleMapsService);
export { GoogleMapsService };
//# sourceMappingURL=google-maps.service.js.map