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
import { Body, Controller, Delete, Get, Header, Headers, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { CurrentPlatformAdmin, PlatformAdminGuard, RequirePlatformPermissions, } from '../authorization/admin-authorization.js';
import { AppReleasesService } from '../application/app-releases.service.js';
import { adminRequestMetadata } from './admin-request.js';
const semverRegex = /^\d+\.\d+\.\d+$/;
const modeEnum = z.enum(['off', 'remind', 'optional', 'mandatory', 'maintenance']);
const upsertReleaseSchema = z
    .object({
    revision: z.number().int().nonnegative(),
    mode: modeEnum,
    build: z.number().int().positive().optional(),
    latestBuild: z.number().int().positive().optional(),
    minSupportedBuild: z.number().int().positive().optional(),
    latestVersion: z
        .string()
        .trim()
        .regex(semverRegex, 'Use SemVer e.g. 1.2.0')
        .optional(),
    minSupportedVersion: z
        .string()
        .trim()
        .regex(semverRegex, 'Use SemVer e.g. 1.0.0')
        .optional(),
    title: z.string().trim().max(120).optional(),
    message: z.string().trim().min(1).max(500),
    releaseNotes: z.array(z.string().trim().max(200)).max(15).optional(),
    url: z.string().max(1000).optional(),
    storeUrl: z.string().max(1000).optional(),
    remindIntervalHours: z.number().int().min(1).max(720).optional(),
    maintenanceEta: z.string().datetime().nullable().optional(),
    reason: z.string().trim().max(300).optional(),
})
    .refine((data) => data.latestBuild !== undefined || data.build !== undefined, { message: 'Provide latestBuild or build' });
const createVersionSchema = z.object({
    platform: z.enum(['android', 'ios']),
    version: z.string().trim().regex(semverRegex, 'Use SemVer e.g. 2.1.0'),
    build: z.number().int().positive(),
    minSupportedVersion: z
        .string()
        .trim()
        .regex(semverRegex, 'Use SemVer e.g. 1.9.0')
        .optional(),
    minSupportedBuild: z.number().int().positive().optional(),
    mode: modeEnum.default('optional'),
    rolloutPercentage: z.number().int().min(0).max(100).optional(),
    isActive: z.boolean().optional(),
    isMaintenance: z.boolean().optional(),
    title: z.string().trim().max(120).optional(),
    message: z.string().trim().min(1).max(500),
    releaseNotes: z.array(z.string().trim().max(200)).max(15).optional(),
    storeUrl: z.string().max(1000).optional(),
    remindIntervalHours: z.number().int().min(1).max(720).optional(),
    maintenanceEta: z.string().datetime().nullable().optional(),
    reason: z.string().trim().max(300).optional(),
});
const updateVersionSchema = z.object({
    version: z
        .string()
        .trim()
        .regex(semverRegex, 'Use SemVer e.g. 2.1.0')
        .optional(),
    build: z.number().int().positive().optional(),
    minSupportedVersion: z
        .string()
        .trim()
        .regex(semverRegex, 'Use SemVer e.g. 1.9.0')
        .optional(),
    minSupportedBuild: z.number().int().positive().optional(),
    mode: modeEnum.optional(),
    rolloutPercentage: z.number().int().min(0).max(100).optional(),
    isActive: z.boolean().optional(),
    isMaintenance: z.boolean().optional(),
    title: z.string().trim().max(120).optional(),
    message: z.string().trim().min(1).max(500).optional(),
    releaseNotes: z.array(z.string().trim().max(200)).max(15).optional(),
    storeUrl: z.string().max(1000).optional(),
    remindIntervalHours: z.number().int().min(1).max(720).optional(),
    maintenanceEta: z.string().datetime().nullable().optional(),
    reason: z.string().trim().max(300).optional(),
});
let MobileReleasesController = class MobileReleasesController {
    releases;
    constructor(releases) {
        this.releases = releases;
    }
    read(platform, queryVersion, queryBuild, queryBucket, headerVersion, headerBuild, headerBucket) {
        const version = queryVersion ?? headerVersion;
        const rawBuild = queryBuild ?? headerBuild;
        const rawBucket = queryBucket ?? headerBucket;
        const parsedBuild = rawBuild ? Number.parseInt(rawBuild, 10) : undefined;
        const parsedBucket = rawBucket ? Number.parseInt(rawBucket, 10) : undefined;
        return this.releases.getPublicPolicy(platform, version, parsedBuild && Number.isFinite(parsedBuild) ? parsedBuild : undefined, parsedBucket !== undefined &&
            Number.isFinite(parsedBucket) &&
            parsedBucket >= 0 &&
            parsedBucket < 100
            ? parsedBucket
            : undefined);
    }
    publish(platform, input, actor, request) {
        return this.releases.publishPolicy(platform, input, actor, adminRequestMetadata(request));
    }
};
__decorate([
    Get(':platform'),
    Header('Cache-Control', 'public, max-age=60'),
    ApiOperation({ summary: 'Read mobile version control policy for android or ios' }),
    __param(0, Param('platform')),
    __param(1, Query('version')),
    __param(2, Query('build')),
    __param(3, Query('bucket')),
    __param(4, Headers('x-client-version')),
    __param(5, Headers('x-client-build-number')),
    __param(6, Headers('x-client-bucket')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String]),
    __metadata("design:returntype", void 0)
], MobileReleasesController.prototype, "read", null);
__decorate([
    Put(':platform'),
    ApiBearerAuth('JWT'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    RequirePlatformPermissions('settings.write'),
    ApiOperation({ summary: 'Publish mobile release policy (PostgreSQL-backed)' }),
    __param(0, Param('platform')),
    __param(1, Body(new ZodValidationPipe(upsertReleaseSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], MobileReleasesController.prototype, "publish", null);
MobileReleasesController = __decorate([
    ApiTags('Mobile App Releases'),
    Controller('mobile/releases'),
    __metadata("design:paramtypes", [AppReleasesService])
], MobileReleasesController);
export { MobileReleasesController };
let AdminAppReleasesController = class AdminAppReleasesController {
    releases;
    constructor(releases) {
        this.releases = releases;
    }
    overview() {
        return this.releases.getAdminOverview();
    }
    createVersion(input, actor, request) {
        return this.releases.createVersion(input, actor, adminRequestMetadata(request));
    }
    updateVersion(id, input, actor, request) {
        return this.releases.updateVersion(id, input, actor, adminRequestMetadata(request));
    }
    deleteVersion(id, actor, request) {
        return this.releases.deleteVersion(id, actor, adminRequestMetadata(request));
    }
    publish(platform, input, actor, request) {
        return this.releases.publishPolicy(platform, input, actor, adminRequestMetadata(request));
    }
};
__decorate([
    Get(),
    RequirePlatformPermissions('settings.read'),
    ApiOperation({ summary: 'List all platform app versions, policies, and audit logs' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminAppReleasesController.prototype, "overview", null);
__decorate([
    Post('versions'),
    RequirePlatformPermissions('settings.write'),
    ApiOperation({ summary: 'Create a new app version release' }),
    __param(0, Body(new ZodValidationPipe(createVersionSchema))),
    __param(1, CurrentPlatformAdmin()),
    __param(2, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminAppReleasesController.prototype, "createVersion", null);
__decorate([
    Patch('versions/:id'),
    RequirePlatformPermissions('settings.write'),
    ApiOperation({ summary: 'Update an app version release (rollout, active, maintenance, details)' }),
    __param(0, Param('id', new ParseUUIDPipe())),
    __param(1, Body(new ZodValidationPipe(updateVersionSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminAppReleasesController.prototype, "updateVersion", null);
__decorate([
    Delete('versions/:id'),
    RequirePlatformPermissions('settings.write'),
    ApiOperation({ summary: 'Delete an app version release' }),
    __param(0, Param('id', new ParseUUIDPipe())),
    __param(1, CurrentPlatformAdmin()),
    __param(2, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminAppReleasesController.prototype, "deleteVersion", null);
__decorate([
    Put(':platform'),
    RequirePlatformPermissions('settings.write'),
    ApiOperation({ summary: 'Update platform app release policy' }),
    __param(0, Param('platform')),
    __param(1, Body(new ZodValidationPipe(upsertReleaseSchema))),
    __param(2, CurrentPlatformAdmin()),
    __param(3, Req()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminAppReleasesController.prototype, "publish", null);
AdminAppReleasesController = __decorate([
    ApiTags('Platform Admin: App Releases'),
    ApiBearerAuth('JWT'),
    Controller('admin/app-releases'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    __metadata("design:paramtypes", [AppReleasesService])
], AdminAppReleasesController);
export { AdminAppReleasesController };
//# sourceMappingURL=app-releases.controller.js.map