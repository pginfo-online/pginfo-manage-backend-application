import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import {
  CurrentPlatformAdmin,
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../authorization/admin-authorization.js';
import type { PlatformAdminContext } from '../domain/admin-permissions.js';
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
  .refine(
    (data) => data.latestBuild !== undefined || data.build !== undefined,
    { message: 'Provide latestBuild or build' },
  );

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

type UpsertReleaseDto = z.infer<typeof upsertReleaseSchema>;
type CreateVersionDto = z.infer<typeof createVersionSchema>;
type UpdateVersionDto = z.infer<typeof updateVersionSchema>;

/**
 * Mobile & Platform Admin App Version Control endpoints (PostgreSQL + Redis).
 */
@ApiTags('Mobile App Releases')
@Controller('mobile/releases')
export class MobileReleasesController {
  constructor(private readonly releases: AppReleasesService) {}

  @Get(':platform')
  @Header('Cache-Control', 'public, max-age=60')
  @ApiOperation({ summary: 'Read mobile version control policy for android or ios' })
  read(
    @Param('platform') platform: string,
    @Query('version') queryVersion?: string,
    @Query('build') queryBuild?: string,
    @Query('bucket') queryBucket?: string,
    @Headers('x-client-version') headerVersion?: string,
    @Headers('x-client-build-number') headerBuild?: string,
    @Headers('x-client-bucket') headerBucket?: string,
  ) {
    const version = queryVersion ?? headerVersion;
    const rawBuild = queryBuild ?? headerBuild;
    const rawBucket = queryBucket ?? headerBucket;
    const parsedBuild = rawBuild ? Number.parseInt(rawBuild, 10) : undefined;
    const parsedBucket = rawBucket ? Number.parseInt(rawBucket, 10) : undefined;
    return this.releases.getPublicPolicy(
      platform,
      version,
      parsedBuild && Number.isFinite(parsedBuild) ? parsedBuild : undefined,
      parsedBucket !== undefined &&
        Number.isFinite(parsedBucket) &&
        parsedBucket >= 0 &&
        parsedBucket < 100
        ? parsedBucket
        : undefined,
    );
  }

  @Put(':platform')
  @ApiBearerAuth('JWT')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @RequirePlatformPermissions('settings.write')
  @ApiOperation({ summary: 'Publish mobile release policy (PostgreSQL-backed)' })
  publish(
    @Param('platform') platform: string,
    @Body(new ZodValidationPipe(upsertReleaseSchema)) input: UpsertReleaseDto,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.releases.publishPolicy(
      platform,
      input,
      actor,
      adminRequestMetadata(request),
    );
  }
}

@ApiTags('Platform Admin: App Releases')
@ApiBearerAuth('JWT')
@Controller('admin/app-releases')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class AdminAppReleasesController {
  constructor(private readonly releases: AppReleasesService) {}

  @Get()
  @RequirePlatformPermissions('settings.read')
  @ApiOperation({ summary: 'List all platform app versions, policies, and audit logs' })
  overview() {
    return this.releases.getAdminOverview();
  }

  @Post('versions')
  @RequirePlatformPermissions('settings.write')
  @ApiOperation({ summary: 'Create a new app version release' })
  createVersion(
    @Body(new ZodValidationPipe(createVersionSchema)) input: CreateVersionDto,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.releases.createVersion(
      input,
      actor,
      adminRequestMetadata(request),
    );
  }

  @Patch('versions/:id')
  @RequirePlatformPermissions('settings.write')
  @ApiOperation({ summary: 'Update an app version release (rollout, active, maintenance, details)' })
  updateVersion(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateVersionSchema)) input: UpdateVersionDto,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.releases.updateVersion(
      id,
      input,
      actor,
      adminRequestMetadata(request),
    );
  }

  @Delete('versions/:id')
  @RequirePlatformPermissions('settings.write')
  @ApiOperation({ summary: 'Delete an app version release' })
  deleteVersion(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.releases.deleteVersion(id, actor, adminRequestMetadata(request));
  }

  @Put(':platform')
  @RequirePlatformPermissions('settings.write')
  @ApiOperation({ summary: 'Update platform app release policy' })
  publish(
    @Param('platform') platform: string,
    @Body(new ZodValidationPipe(upsertReleaseSchema)) input: UpsertReleaseDto,
    @CurrentPlatformAdmin() actor: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.releases.publishPolicy(
      platform,
      input,
      actor,
      adminRequestMetadata(request),
    );
  }
}
