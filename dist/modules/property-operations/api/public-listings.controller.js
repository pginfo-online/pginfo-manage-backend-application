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
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards, } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { publicListingEnquirySchema, } from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';
let PublicListingsController = class PublicListingsController {
    extras;
    constructor(extras) {
        this.extras = extras;
    }
    getBySlug(slug) {
        return this.extras.getPublicListingBySlug(slug);
    }
    submitEnquiry(slug, dto) {
        return this.extras.submitPublicListingEnquiry(slug, dto);
    }
};
__decorate([
    Get(':slug'),
    Throttle({ default: { limit: 60, ttl: 60000 } }),
    ApiOperation({ summary: 'Fetch sanitized public listing microsite by slug' }),
    __param(0, Param('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PublicListingsController.prototype, "getBySlug", null);
__decorate([
    Post(':slug/enquire'),
    HttpCode(HttpStatus.CREATED),
    Throttle({ default: { limit: 15, ttl: 60000 } }),
    ApiOperation({ summary: 'Submit tour request or enquiry for a public listing' }),
    __param(0, Param('slug')),
    __param(1, Body(new ZodValidationPipe(publicListingEnquirySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PublicListingsController.prototype, "submitEnquiry", null);
PublicListingsController = __decorate([
    ApiTags('Public Property Listings'),
    Controller('public/listings'),
    UseGuards(ThrottlerGuard),
    __metadata("design:paramtypes", [PropertyOpsExtrasService])
], PublicListingsController);
export { PublicListingsController };
//# sourceMappingURL=public-listings.controller.js.map