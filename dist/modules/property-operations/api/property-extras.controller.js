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
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentOrgId, CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { OrgRolesGuard, RequireOrgGuard, RequireOrgRoles, } from '../../../platform/authorization/index.js';
import { bulkCleanSchema, foodSettingsSchema, listingsOverviewQuerySchema, occupancyTimelineQuerySchema, savePropertyListingSchema, timelineQuerySchema, updateCleaningLogSchema, } from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';
let PropertyExtrasController = class PropertyExtrasController {
    extras;
    constructor(extras) {
        this.extras = extras;
    }
    getListingsOverview(orgId, query) {
        return this.extras.getListingsOverview(orgId, query);
    }
    getOccupancyTimeline(propertyId, orgId, query) {
        return this.extras.getOccupancyTimeline(propertyId, orgId, query);
    }
    getTimeline(propertyId, orgId, query) {
        return this.extras.getTimeline(propertyId, orgId, query);
    }
    getFoodSettings(propertyId, orgId) {
        return this.extras.getFoodSettings(propertyId, orgId);
    }
    saveFoodSettings(propertyId, dto, orgId, userId) {
        return this.extras.saveFoodSettings(propertyId, orgId, userId, dto);
    }
    getCleaningChecklist(propertyId, orgId, floor, status) {
        return this.extras.getCleaningChecklist(propertyId, orgId, { floor, status });
    }
    updateCleaningLog(propertyId, roomId, dto, orgId, userId) {
        return this.extras.updateCleaningLog(propertyId, roomId, orgId, userId, dto);
    }
    bulkMarkClean(propertyId, dto, orgId, userId) {
        return this.extras.bulkMarkClean(propertyId, orgId, userId, dto);
    }
    getPropertyListing(propertyId, orgId) {
        return this.extras.getPropertyListing(propertyId, orgId);
    }
    savePropertyListing(propertyId, dto, orgId, userId) {
        return this.extras.savePropertyListing(propertyId, orgId, userId, dto);
    }
};
__decorate([
    Get('listings-overview'),
    ApiOperation({ summary: 'Listings KPI overview and property listing cards' }),
    __param(0, CurrentOrgId()),
    __param(1, Query(new ZodValidationPipe(listingsOverviewQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getListingsOverview", null);
__decorate([
    Get(':propertyId/occupancy-timeline'),
    ApiOperation({ summary: 'Gantt occupancy calendar timeline for a property' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, CurrentOrgId()),
    __param(2, Query(new ZodValidationPipe(occupancyTimelineQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getOccupancyTimeline", null);
__decorate([
    Get(':propertyId/timeline'),
    ApiOperation({ summary: 'Unified activity timeline for a property' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, CurrentOrgId()),
    __param(2, Query(new ZodValidationPipe(timelineQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getTimeline", null);
__decorate([
    Get(':propertyId/food-settings'),
    ApiOperation({ summary: 'Get food & mess settings and meal timings' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, CurrentOrgId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getFoodSettings", null);
__decorate([
    Put(':propertyId/food-settings'),
    RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER'),
    ApiOperation({ summary: 'Update food & mess settings and meal timings' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, Body(new ZodValidationPipe(foodSettingsSchema))),
    __param(2, CurrentOrgId()),
    __param(3, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "saveFoodSettings", null);
__decorate([
    Get(':propertyId/cleaning-checklist'),
    ApiOperation({ summary: 'List room-by-room cleaning checklist status' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, CurrentOrgId()),
    __param(2, Query('floor')),
    __param(3, Query('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getCleaningChecklist", null);
__decorate([
    Put(':propertyId/cleaning-checklist/:roomId'),
    RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER', 'STAFF'),
    ApiOperation({ summary: 'Update cleaning status for a room' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, Param('roomId', new ParseUUIDPipe())),
    __param(2, Body(new ZodValidationPipe(updateCleaningLogSchema))),
    __param(3, CurrentOrgId()),
    __param(4, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "updateCleaningLog", null);
__decorate([
    Post(':propertyId/cleaning-checklist/bulk-clean'),
    RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER', 'STAFF'),
    ApiOperation({ summary: 'Mark all rooms on a floor (or property) as clean' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, Body(new ZodValidationPipe(bulkCleanSchema))),
    __param(2, CurrentOrgId()),
    __param(3, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "bulkMarkClean", null);
__decorate([
    Get(':propertyId/listing'),
    ApiOperation({ summary: 'Get property website listing editor payload' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, CurrentOrgId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "getPropertyListing", null);
__decorate([
    Put(':propertyId/listing'),
    RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER'),
    ApiOperation({ summary: 'Save and publish/unpublish property website' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, Body(new ZodValidationPipe(savePropertyListingSchema))),
    __param(2, CurrentOrgId()),
    __param(3, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PropertyExtrasController.prototype, "savePropertyListing", null);
PropertyExtrasController = __decorate([
    ApiTags('Properties — Extended Operations'),
    Controller('properties'),
    UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard),
    ApiBearerAuth('JWT'),
    __metadata("design:paramtypes", [PropertyOpsExtrasService])
], PropertyExtrasController);
export { PropertyExtrasController };
//# sourceMappingURL=property-extras.controller.js.map