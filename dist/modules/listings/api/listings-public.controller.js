var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { BadRequestException, Body, Controller, Get, Header, Param, Post, Query, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { areasQuerySchema, browsePropertiesQuerySchema, citiesQuerySchema, exploreSummaryQuerySchema, findOrCreateAreaSchema, geocodeQuerySchema, reverseGeocodeQuerySchema, suggestionsQuerySchema, } from './dto/listings.dto.js';
import { ListingsDirectoryService } from '../application/listings-directory.service.js';
import { ListingsSearchService } from '../application/listings-search.service.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
let ListingsPublicController = class ListingsPublicController {
    directory;
    search;
    maps;
    constructor(directory, search, maps) {
        this.directory = directory;
        this.search = search;
        this.maps = maps;
    }
    exploreSummary(query) {
        return this.directory.exploreSummary(query);
    }
    suggestions(query) {
        return this.search.suggestions(query);
    }
    browse(query) {
        return this.search.browse(query);
    }
    contact(id) {
        return this.search.contact(id);
    }
    detail(id) {
        return this.search.detail(id);
    }
    areas(cityId, query) {
        return this.directory.areas(cityId, query);
    }
    cities(query) {
        return this.directory.cities(query);
    }
    findOrCreateArea(body) {
        return this.directory.findOrCreateArea(body.cityId, body.name);
    }
    async geocode(query) {
        if (!query.address && !query.placeId) {
            throw new BadRequestException('Provide address or placeId');
        }
        const result = query.placeId
            ? await this.maps.geocodePlaceId(query.placeId)
            : await this.maps.geocode(query.address);
        return { location: result };
    }
    async reverseGeocode(query) {
        const result = await this.maps.reverseGeocode(query.lat, query.lng);
        return { location: result };
    }
};
__decorate([
    Get('explore/summary'),
    ApiOperation({ summary: 'Curated Explore screen summary (cities, localities, featured)' }),
    __param(0, Query(new ZodValidationPipe(exploreSummaryQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "exploreSummary", null);
__decorate([
    Get('properties/suggestions'),
    ApiOperation({ summary: 'Autocomplete suggestions across localities, cities, properties & Google Places' }),
    __param(0, Query(new ZodValidationPipe(suggestionsQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "suggestions", null);
__decorate([
    Get('properties'),
    ApiOperation({ summary: 'Search & filter approved listings with infinite pagination and nearby geo search' }),
    __param(0, Query(new ZodValidationPipe(browsePropertiesQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "browse", null);
__decorate([
    Get('properties/:id/contact'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    ApiBearerAuth('JWT'),
    Throttle({ default: { limit: 15, ttl: 60000 } }),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'Reveal owner contact phone for an approved listing' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "contact", null);
__decorate([
    Get('properties/:id'),
    ApiOperation({ summary: 'Get sanitized public property detail' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "detail", null);
__decorate([
    Get('cities/:cityId/areas'),
    ApiOperation({ summary: 'List active areas/localities for a city ordered by property count' }),
    __param(0, Param('cityId')),
    __param(1, Query(new ZodValidationPipe(areasQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "areas", null);
__decorate([
    Get('cities'),
    ApiOperation({ summary: 'List active cities ordered by popularity and property count' }),
    __param(0, Query(new ZodValidationPipe(citiesQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "cities", null);
__decorate([
    Post('areas/find-or-create'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    ApiBearerAuth('JWT'),
    Throttle({ default: { limit: 20, ttl: 60000 } }),
    ApiOperation({ summary: 'Idempotently find or create a locality under an active city' }),
    __param(0, Body(new ZodValidationPipe(findOrCreateAreaSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ListingsPublicController.prototype, "findOrCreateArea", null);
__decorate([
    Get('location/geocode'),
    UseGuards(ThrottlerGuard),
    Throttle({ default: { limit: 30, ttl: 60000 } }),
    ApiOperation({ summary: 'Geocode an address or Google Place ID' }),
    __param(0, Query(new ZodValidationPipe(geocodeQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ListingsPublicController.prototype, "geocode", null);
__decorate([
    Get('location/reverse'),
    UseGuards(ThrottlerGuard),
    Throttle({ default: { limit: 30, ttl: 60000 } }),
    ApiOperation({ summary: 'Reverse geocode coordinates to city/locality/address' }),
    __param(0, Query(new ZodValidationPipe(reverseGeocodeQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ListingsPublicController.prototype, "reverseGeocode", null);
ListingsPublicController = __decorate([
    ApiTags('Listings Directory & Search'),
    Controller('listings'),
    __metadata("design:paramtypes", [ListingsDirectoryService,
        ListingsSearchService,
        GoogleMapsService])
], ListingsPublicController);
export { ListingsPublicController };
//# sourceMappingURL=listings-public.controller.js.map