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
import { Body, ForbiddenException, Controller, Delete, Get, Header, Param, Post, Put, Query, Res, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { CurrentPlatformAdmin, PlatformAdminGuard, RequirePlatformPermissions, } from '../../admin/authorization/admin-authorization.js';
import { CatalogueRead, checkAccess } from './catalogue.read.js';
import { CatalogueWrite } from './catalogue.write.js';
import { create, edit, decision, filters, dataset, locationInput, } from './catalogue.schema.js';
const locationKind = z.enum(['cities', 'areas']);
const version = z.object({ version: z.string().datetime() }).strict();
const write = () => RequirePlatformPermissions('listings.moderate', 'properties.write');
let CatalogueController = class CatalogueController {
    read;
    writer;
    constructor(read, writer) {
        this.read = read;
        this.writer = writer;
    }
    dashboard() {
        return this.read.dashboard();
    }
    options(cityId) {
        return this.read.options(cityId);
    }
    async cityWorkbook(id, res) {
        return this.sendWorkbook(res, 'city', () => this.read.exportCity(id, res));
    }
    async download(admin, kind, f, res) {
        checkAccess(kind, admin);
        return this.sendWorkbook(res, kind, () => this.read.export(kind, f, res));
    }
    async sendWorkbook(res, kind, writeFile) {
        res.set({
            'Cache-Control': 'private, no-store',
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename="listings-' + kind + '.xlsx"',
        });
        try {
            await writeFile();
        }
        catch (e) {
            if (res.headersSent)
                res.destroy();
            else {
                res.removeHeader('Content-Disposition');
                res.removeHeader('Content-Type');
                throw e;
            }
        }
    }
    list(admin, kind, f) {
        checkAccess(kind, admin);
        return this.read.list(kind, f);
    }
    detail(kind, id) {
        return this.read.detail(kind, id);
    }
    create(actor, input) {
        return this.writer.create(actor, input);
    }
    edit(actor, id, input) {
        return this.writer.edit(actor, id, input);
    }
    moderate(admin, actor, id, input) {
        if (input.action === 'delete' &&
            !admin.permissions.includes('properties.write'))
            throw new ForbiddenException('Property write permission required');
        return this.writer.moderate(actor, id, input);
    }
    review(actor, id, input) {
        return this.writer.review(actor, id, input);
    }
    addLocation(actor, kind, input) {
        return this.writer.location(actor, kind, undefined, input);
    }
    updateLocation(actor, kind, id, input) {
        return this.writer.location(actor, kind, id, input);
    }
    deleteLocation(actor, kind, id, input) {
        return this.writer.location(actor, kind, id, input);
    }
};
__decorate([
    Get('dashboard'),
    Header('Cache-Control', 'private, no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "dashboard", null);
__decorate([
    Get('options'),
    Header('Cache-Control', 'private, no-store'),
    __param(0, Query('cityId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "options", null);
__decorate([
    Get('export-city/:id'),
    RequirePlatformPermissions('listings.moderate', 'reports.read', 'users.read'),
    __param(0, Param('id')),
    __param(1, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CatalogueController.prototype, "cityWorkbook", null);
__decorate([
    Get('export/:kind'),
    RequirePlatformPermissions('listings.moderate', 'reports.read'),
    __param(0, CurrentPlatformAdmin()),
    __param(1, Param('kind', new ZodValidationPipe(dataset))),
    __param(2, Query(new ZodValidationPipe(filters))),
    __param(3, Res()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object]),
    __metadata("design:returntype", Promise)
], CatalogueController.prototype, "download", null);
__decorate([
    Get(':kind'),
    Header('Cache-Control', 'private, no-store'),
    __param(0, CurrentPlatformAdmin()),
    __param(1, Param('kind', new ZodValidationPipe(dataset))),
    __param(2, Query(new ZodValidationPipe(filters))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "list", null);
__decorate([
    Get(':kind/:id'),
    Header('Cache-Control', 'private, no-store'),
    __param(0, Param('kind', new ZodValidationPipe(z.enum(['properties', 'requests'])))),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "detail", null);
__decorate([
    Post('properties'),
    write(),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(create))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "create", null);
__decorate([
    Put('properties/:id'),
    write(),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(edit))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "edit", null);
__decorate([
    Put('properties/:id/decision'),
    __param(0, CurrentPlatformAdmin()),
    __param(1, CurrentUserId()),
    __param(2, Param('id')),
    __param(3, Body(new ZodValidationPipe(decision))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "moderate", null);
__decorate([
    Put('requests/:id/decision'),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(decision))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "review", null);
__decorate([
    Post('locations/:kind'),
    write(),
    __param(0, CurrentUserId()),
    __param(1, Param('kind', new ZodValidationPipe(locationKind))),
    __param(2, Body(new ZodValidationPipe(locationInput))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "addLocation", null);
__decorate([
    Put('locations/:kind/:id'),
    write(),
    __param(0, CurrentUserId()),
    __param(1, Param('kind', new ZodValidationPipe(locationKind))),
    __param(2, Param('id')),
    __param(3, Body(new ZodValidationPipe(locationInput))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "updateLocation", null);
__decorate([
    Delete('locations/:kind/:id'),
    write(),
    __param(0, CurrentUserId()),
    __param(1, Param('kind', new ZodValidationPipe(locationKind))),
    __param(2, Param('id')),
    __param(3, Body(new ZodValidationPipe(version))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, void 0]),
    __metadata("design:returntype", void 0)
], CatalogueController.prototype, "deleteLocation", null);
CatalogueController = __decorate([
    ApiTags('Property Listings Admin'),
    ApiBearerAuth('JWT'),
    Controller('listings/admin'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    RequirePlatformPermissions('listings.moderate'),
    __metadata("design:paramtypes", [CatalogueRead,
        CatalogueWrite])
], CatalogueController);
export { CatalogueController };
//# sourceMappingURL=catalogue.controller.js.map