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
import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFiles, UseGuards, UseInterceptors, } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { createDemoSchema, createTicketSchema, paginationSchema, resourceQuerySchema, ticketQuerySchema, } from '../domain/support.schemas.js';
import { supportImageLimit, } from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';
let SupportController = class SupportController {
    queries;
    requests;
    constructor(queries, requests) {
        this.queries = queries;
        this.requests = requests;
    }
    resources(query) {
        return this.queries.resources(query);
    }
    tickets(userId, query) {
        return this.queries.myTickets(userId, query);
    }
    ticket(userId, id) {
        return this.queries.myTicket(userId, id);
    }
    attachment(userId, id, attachmentId) {
        return this.queries.attachment(id, attachmentId, userId);
    }
    createTicket(userId, dto, files) {
        return this.requests.createTicket(userId, dto, files ?? []);
    }
    createDemo(userId, dto) {
        return this.requests.createDemo(userId, dto);
    }
    notifications(userId, query) {
        return this.queries.notifications(userId, query);
    }
    readNotification(userId, id) {
        return this.requests.readNotification(userId, id);
    }
};
__decorate([
    Get('resources'),
    UseGuards(ThrottlerGuard),
    __param(0, Query(new ZodValidationPipe(resourceQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "resources", null);
__decorate([
    Get('tickets'),
    ApiBearerAuth('JWT'),
    Header('Cache-Control', 'private, no-store'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __param(0, CurrentUserId()),
    __param(1, Query(new ZodValidationPipe(ticketQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "tickets", null);
__decorate([
    Get('tickets/:id'),
    ApiBearerAuth('JWT'),
    Header('Cache-Control', 'private, no-store'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __param(0, CurrentUserId()),
    __param(1, Param('id', ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "ticket", null);
__decorate([
    Get('tickets/:id/attachments/:attachmentId'),
    ApiBearerAuth('JWT'),
    Header('Cache-Control', 'private, no-store'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __param(0, CurrentUserId()),
    __param(1, Param('id', ParseUUIDPipe)),
    __param(2, Param('attachmentId', ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "attachment", null);
__decorate([
    Post('tickets'),
    ApiBearerAuth('JWT'),
    ApiConsumes('application/json', 'multipart/form-data'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    Throttle({ default: { limit: 6, ttl: 60_000 } }),
    UseInterceptors(FilesInterceptor('images', 3, {
        limits: {
            fileSize: supportImageLimit,
            files: 3,
            fields: 3,
            fieldSize: 16 * 1024,
        },
    })),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(createTicketSchema))),
    __param(2, UploadedFiles()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Array]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "createTicket", null);
__decorate([
    Post('demos'),
    ApiBearerAuth('JWT'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    Throttle({ default: { limit: 6, ttl: 60_000 } }),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(createDemoSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "createDemo", null);
__decorate([
    Get('notifications'),
    ApiBearerAuth('JWT'),
    Header('Cache-Control', 'private, no-store'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __param(0, CurrentUserId()),
    __param(1, Query(new ZodValidationPipe(paginationSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "notifications", null);
__decorate([
    Patch('notifications/:id/read'),
    ApiBearerAuth('JWT'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __param(0, CurrentUserId()),
    __param(1, Param('id', ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "readNotification", null);
SupportController = __decorate([
    ApiTags('Support'),
    Controller('support'),
    __metadata("design:paramtypes", [SupportQueriesService,
        SupportRequestsService])
], SupportController);
export { SupportController };
//# sourceMappingURL=support.controller.js.map