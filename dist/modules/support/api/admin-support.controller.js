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
import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { adminRequestMetadata } from '../../admin/api/admin-request.js';
import { CurrentPlatformAdmin, PlatformAdminGuard, RequirePlatformPermissions, } from '../../admin/authorization/admin-authorization.js';
import { createResourceSchema, demoQuerySchema, paginationSchema, resourceQuerySchema, ticketQuerySchema, updateDemoSchema, updateResourceSchema, updateTicketSchema, resourceVersionSchema, } from '../domain/support.schemas.js';
import { supportVideoLimit, } from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';
import { SupportResourcesService } from '../application/support-resources.service.js';
const videoUpload = FileInterceptor('video', {
    limits: {
        fileSize: supportVideoLimit,
        files: 1,
        fields: 7,
        fieldSize: 16 * 1024,
    },
});
let AdminSupportController = class AdminSupportController {
    queries;
    requests;
    resources;
    constructor(queries, requests, resources) {
        this.queries = queries;
        this.requests = requests;
        this.resources = resources;
    }
    dashboard() {
        return this.queries.dashboard();
    }
    activity(query) {
        return this.queries.activity(query);
    }
    agents() {
        return this.queries.agents();
    }
    tickets(query) {
        return this.queries.adminTickets(query);
    }
    ticket(id) {
        return this.queries.adminTicket(id);
    }
    history(id, query) {
        return this.queries.ticketHistory(id, query);
    }
    attachment(id, attachmentId) {
        return this.queries.attachment(id, attachmentId);
    }
    updateTicket(id, dto, admin, request) {
        return this.requests.updateTicket(id, dto, admin.userId, adminRequestMetadata(request));
    }
    demos(query) {
        return this.queries.adminDemos(query);
    }
    updateDemo(id, dto, admin, request) {
        return this.requests.updateDemo(id, dto, admin.userId, adminRequestMetadata(request));
    }
    listResources(query) {
        return this.queries.resources(query, true);
    }
    createResource(dto, video, admin, request) {
        return this.resources.create(dto, video, admin.userId, adminRequestMetadata(request));
    }
    updateResource(id, dto, video, admin, request) {
        return this.resources.update(id, dto, video, admin.userId, adminRequestMetadata(request));
    }
    deleteResource(id, { version }, admin, request) {
        return this.resources.remove(id, version, admin.userId, adminRequestMetadata(request));
    }
};
__decorate([
    Get('dashboard'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "dashboard", null);
__decorate([
    Get('activity'),
    __param(0, Query(new ZodValidationPipe(paginationSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "activity", null);
__decorate([
    Get('agents'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "agents", null);
__decorate([
    Get('tickets'),
    __param(0, Query(new ZodValidationPipe(ticketQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "tickets", null);
__decorate([
    Get('tickets/:id'),
    Header('Cache-Control', 'private, no-store'),
    __param(0, Param('id', ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "ticket", null);
__decorate([
    Get('tickets/:id/history'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Query(new ZodValidationPipe(paginationSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "history", null);
__decorate([
    Get('tickets/:id/attachments/:attachmentId'),
    Header('Cache-Control', 'private, no-store'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Param('attachmentId', ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "attachment", null);
__decorate([
    Patch('tickets/:id'),
    RequirePlatformPermissions('support.read', 'support.write'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(updateTicketSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "updateTicket", null);
__decorate([
    Get('demos'),
    __param(0, Query(new ZodValidationPipe(demoQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "demos", null);
__decorate([
    Patch('demos/:id'),
    RequirePlatformPermissions('support.read', 'support.write'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(updateDemoSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "updateDemo", null);
__decorate([
    Get('resources'),
    __param(0, Query(new ZodValidationPipe(resourceQuerySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "listResources", null);
__decorate([
    Post('resources'),
    RequirePlatformPermissions('support.read', 'support.write'),
    Throttle({ default: { limit: 8, ttl: 60_000 } }),
    ApiConsumes('application/json', 'multipart/form-data'),
    UseInterceptors(videoUpload),
    __param(0, Body(new ZodValidationPipe(createResourceSchema))),
    __param(1, UploadedFile()),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "createResource", null);
__decorate([
    Patch('resources/:id'),
    RequirePlatformPermissions('support.read', 'support.write'),
    Throttle({ default: { limit: 8, ttl: 60_000 } }),
    ApiConsumes('application/json', 'multipart/form-data'),
    UseInterceptors(videoUpload),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Body(new ZodValidationPipe(updateResourceSchema))),
    __param(2, UploadedFile()),
    __param(3, CurrentPlatformAdmin()),
    __param(4, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "updateResource", null);
__decorate([
    Delete('resources/:id'),
    RequirePlatformPermissions('support.read', 'support.write'),
    __param(0, Param('id', ParseUUIDPipe)),
    __param(1, Query(new ZodValidationPipe(resourceVersionSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminSupportController.prototype, "deleteResource", null);
AdminSupportController = __decorate([
    ApiTags('Platform Admin: Support'),
    ApiBearerAuth('JWT'),
    Controller('admin/support'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard, ThrottlerGuard),
    RequirePlatformPermissions('support.read'),
    __metadata("design:paramtypes", [SupportQueriesService,
        SupportRequestsService,
        SupportResourcesService])
], AdminSupportController);
export { AdminSupportController };
//# sourceMappingURL=admin-support.controller.js.map