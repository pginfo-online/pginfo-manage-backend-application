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
import { Body, Controller, Get, Header, Param, Put, Query, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { PlatformAdminGuard, RequirePlatformPermissions, } from '../../admin/authorization/admin-authorization.js';
import { ListingsModerationService } from '../application/listings-moderation.service.js';
import { moderationReviewSchema } from './dto/listings.dto.js';
let ListingsModerationController = class ListingsModerationController {
    service;
    constructor(service) {
        this.service = service;
    }
    queue(after) {
        return this.service.queue(after);
    }
    decide(userId, id, input) {
        return this.service.decide(userId, id, input);
    }
};
__decorate([
    Get(),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'List pending/submitted property listings awaiting moderation' }),
    __param(0, Query('after')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsModerationController.prototype, "queue", null);
__decorate([
    Put(':id'),
    ApiOperation({ summary: 'Approve, reject, request correction, or suspend a listing' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(moderationReviewSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ListingsModerationController.prototype, "decide", null);
ListingsModerationController = __decorate([
    ApiTags('Listings Moderation'),
    ApiBearerAuth('JWT'),
    Controller('listings/moderation'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    RequirePlatformPermissions('listings.moderate'),
    __metadata("design:paramtypes", [ListingsModerationService])
], ListingsModerationController);
export { ListingsModerationController };
//# sourceMappingURL=listings-moderation.controller.js.map