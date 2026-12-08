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
import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, UseGuards, } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { LeadsService } from '../application/leads.service.js';
import { publicJoinSchema } from './dto/lead.dto.js';
let PublicJoinController = class PublicJoinController {
    leadsService;
    constructor(leadsService) {
        this.leadsService = leadsService;
    }
    async getJoinContext(propertyId, roomId) {
        const validRoomId = roomId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId)
            ? roomId
            : undefined;
        return this.leadsService.getPublicJoinContext(propertyId, validRoomId);
    }
    async submitJoin(dto) {
        return this.leadsService.submitPublicJoin(dto);
    }
};
__decorate([
    Get(':propertyId'),
    Throttle({ default: { limit: 60, ttl: 60000 } }),
    ApiOperation({ summary: 'Load public property & optional room details for QR onboarding' }),
    ApiResponse({ status: 200, description: 'Public onboarding property summary' }),
    __param(0, Param('propertyId', new ParseUUIDPipe())),
    __param(1, Query('roomId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], PublicJoinController.prototype, "getJoinContext", null);
__decorate([
    Post(),
    HttpCode(HttpStatus.CREATED),
    Throttle({ default: { limit: 15, ttl: 60000 } }),
    ApiOperation({ summary: 'Submit tenant self-onboarding form via scanned property QR' }),
    ApiResponse({ status: 201, description: 'Tenant joining details submitted' }),
    __param(0, Body(new ZodValidationPipe(publicJoinSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PublicJoinController.prototype, "submitJoin", null);
PublicJoinController = __decorate([
    ApiTags('Public Tenant QR Onboarding'),
    Controller('public/join'),
    UseGuards(ThrottlerGuard),
    __metadata("design:paramtypes", [LeadsService])
], PublicJoinController);
export { PublicJoinController };
//# sourceMappingURL=public-join.controller.js.map