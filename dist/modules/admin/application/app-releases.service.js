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
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, Optional, } from '@nestjs/common';
import { AppUpdateType } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import { REDIS_CLIENT } from '../../../platform/cache/index.js';
import { AdminAuditService, } from './admin-audit.service.js';
import { detectAdminWriteConflict } from './admin-write-conflict.js';
const MODE_TO_ENUM = {
    off: AppUpdateType.OFF,
    remind: AppUpdateType.REMIND_LATER,
    optional: AppUpdateType.OPTIONAL,
    mandatory: AppUpdateType.MANDATORY,
    maintenance: AppUpdateType.UNDER_MAINTENANCE,
};
const ENUM_TO_MODE = {
    OFF: 'off',
    REMIND_LATER: 'remind',
    OPTIONAL: 'optional',
    MANDATORY: 'mandatory',
    UNDER_MAINTENANCE: 'maintenance',
};
const MODE_TO_PRIORITY = {
    mandatory: 'Critical',
    remind: 'Important',
    optional: 'Optional',
    maintenance: 'Maintenance',
    off: 'Silent',
};
const DEFAULT_STORE_URLS = {
    android: 'https://play.google.com/store/apps/details?id=com.pginfo.onlinee',
    ios: 'https://apps.apple.com/app/pginfo/id0000000000',
};
const CACHE_TTL_SECONDS = 60;
export function compareSemver(a, b) {
    const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
    const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
        const da = pa[i] ?? 0;
        const db = pb[i] ?? 0;
        if (da > db)
            return 1;
        if (da < db)
            return -1;
    }
    return 0;
}
let AppReleasesService = class AppReleasesService {
    prisma;
    audit;
    redis;
    constructor(prisma, audit, redis) {
        this.prisma = prisma;
        this.audit = audit;
        this.redis = redis;
    }
    assertPlatform(platform) {
        if (platform !== 'android' && platform !== 'ios') {
            throw new BadRequestException('Invalid platform. Use android or ios.');
        }
        return platform;
    }
    cacheKey(platform) {
        return `app:release:v2:${platform}`;
    }
    legacyCacheKey(platform) {
        return `app:release:v1:${platform}`;
    }
    async invalidateCache(platform) {
        if (!this.redis)
            return;
        try {
            await this.redis.del(this.cacheKey(platform), this.legacyCacheKey(platform));
        }
        catch {
        }
    }
    validateStoreUrl(platform, mode, rawUrl) {
        const storeUrl = (rawUrl ?? '').trim();
        if (!['off', 'maintenance'].includes(mode)) {
            let parsed;
            try {
                parsed = new URL(storeUrl || DEFAULT_STORE_URLS[platform]);
            }
            catch {
                throw new BadRequestException('Enter a valid HTTPS store URL');
            }
            const expectedHost = platform === 'android' ? 'play.google.com' : 'apps.apple.com';
            if (parsed.protocol !== 'https:' || parsed.hostname !== expectedHost) {
                throw new BadRequestException(`Use an official https://${expectedHost} store URL`);
            }
            return parsed.toString();
        }
        return storeUrl || DEFAULT_STORE_URLS[platform];
    }
    defaultView(platform) {
        return {
            platform,
            revision: 0,
            mode: 'off',
            updateType: 'off',
            build: 1,
            latestBuild: 1,
            minSupportedBuild: 1,
            latestVersion: '1.0.1',
            minSupportedVersion: '1.0.0',
            rolloutPercentage: 100,
            isMaintenance: false,
            title: 'Update Available',
            message: 'A new version of PgInfo is available with improvements.',
            releaseNotes: [],
            url: DEFAULT_STORE_URLS[platform],
            storeUrl: DEFAULT_STORE_URLS[platform],
            remindIntervalHours: 24,
            maintenanceEta: null,
            isActive: true,
            updatedAt: null,
            updatedBy: null,
        };
    }
    toVersionView(row) {
        const platform = this.assertPlatform(row.platform);
        const mode = row.isMaintenance ? 'maintenance' : ENUM_TO_MODE[row.updateType];
        const notes = Array.isArray(row.releaseNotes)
            ? row.releaseNotes.filter((item) => typeof item === 'string')
            : [];
        return {
            id: row.id,
            platform,
            version: row.version,
            build: row.build,
            minSupportedVersion: row.minSupportedVersion,
            minSupportedBuild: row.minSupportedBuild,
            mode,
            priority: MODE_TO_PRIORITY[mode],
            rolloutPercentage: row.rolloutPercentage,
            isActive: row.isActive,
            isMaintenance: row.isMaintenance || mode === 'maintenance',
            title: row.title,
            message: row.message,
            releaseNotes: notes,
            storeUrl: row.storeUrl || DEFAULT_STORE_URLS[platform],
            remindIntervalHours: row.remindIntervalHours,
            maintenanceEta: row.maintenanceEta?.toISOString() ?? null,
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
            updatedBy: row.updatedBy ?? null,
        };
    }
    versionToReleaseView(v) {
        const mode = v.isMaintenance ? 'maintenance' : v.mode;
        return {
            platform: v.platform,
            revision: Math.max(1, v.build),
            mode,
            updateType: mode,
            build: v.build,
            latestBuild: v.build,
            minSupportedBuild: v.minSupportedBuild,
            latestVersion: v.version,
            minSupportedVersion: v.minSupportedVersion,
            rolloutPercentage: v.rolloutPercentage,
            isMaintenance: v.isMaintenance,
            title: v.title,
            message: v.message,
            releaseNotes: v.releaseNotes,
            url: v.storeUrl,
            storeUrl: v.storeUrl,
            remindIntervalHours: v.remindIntervalHours,
            maintenanceEta: v.maintenanceEta,
            isActive: v.isActive,
            updatedAt: v.updatedAt,
            updatedBy: v.updatedBy ?? null,
        };
    }
    toView(row) {
        const platform = this.assertPlatform(row.platform);
        const mode = ENUM_TO_MODE[row.updateType];
        const notes = Array.isArray(row.releaseNotes)
            ? row.releaseNotes.filter((item) => typeof item === 'string')
            : [];
        return {
            platform,
            revision: row.revision,
            mode,
            updateType: mode,
            build: row.latestBuild,
            latestBuild: row.latestBuild,
            minSupportedBuild: row.minSupportedBuild,
            latestVersion: row.latestVersion,
            minSupportedVersion: row.minSupportedVersion,
            rolloutPercentage: 100,
            isMaintenance: mode === 'maintenance',
            title: row.title,
            message: row.message,
            releaseNotes: notes,
            url: row.storeUrl,
            storeUrl: row.storeUrl,
            remindIntervalHours: row.remindIntervalHours,
            maintenanceEta: row.maintenanceEta?.toISOString() ?? null,
            isActive: row.isActive,
            updatedAt: row.updatedAt.toISOString(),
            updatedBy: row.updatedBy ?? null,
        };
    }
    evaluateClientAction(policy, clientVersion, clientBuild, clientBucket) {
        if (policy.mode === 'maintenance' || policy.isMaintenance) {
            return 'maintenance';
        }
        if (policy.mode === 'off')
            return 'none';
        const hasBuild = typeof clientBuild === 'number' &&
            Number.isFinite(clientBuild) &&
            clientBuild > 0;
        const hasVersion = typeof clientVersion === 'string' &&
            /^\d+\.\d+\.\d+$/.test(clientVersion.trim());
        const minVersionComparison = hasVersion
            ? compareSemver(clientVersion.trim(), policy.minSupportedVersion)
            : 0;
        const belowMinBuild = hasBuild && clientBuild < policy.minSupportedBuild;
        const belowMinimum = minVersionComparison < 0 ||
            (hasVersion &&
                minVersionComparison === 0 &&
                hasBuild &&
                clientBuild < policy.minSupportedBuild) ||
            belowMinBuild;
        if (belowMinimum) {
            return 'mandatory';
        }
        if (typeof clientBucket === 'number' &&
            Number.isFinite(clientBucket) &&
            policy.rolloutPercentage < 100 &&
            clientBucket >= policy.rolloutPercentage) {
            return 'none';
        }
        if (!hasBuild && !hasVersion) {
            return policy.mode;
        }
        const latestVersionComparison = hasVersion
            ? compareSemver(clientVersion.trim(), policy.latestVersion)
            : 0;
        const belowLatest = hasVersion
            ? latestVersionComparison < 0 ||
                (latestVersionComparison === 0 &&
                    hasBuild &&
                    clientBuild < policy.latestBuild)
            : hasBuild && clientBuild < policy.latestBuild;
        if (belowLatest) {
            return policy.mode;
        }
        return 'none';
    }
    async getPublicPolicy(rawPlatform, clientVersion, clientBuild, clientBucket) {
        const platform = this.assertPlatform(rawPlatform);
        const key = this.cacheKey(platform);
        let versions = null;
        if (this.redis) {
            try {
                const cached = await this.redis.get(key);
                if (cached) {
                    versions = JSON.parse(cached);
                }
            }
            catch {
            }
        }
        if (!versions) {
            const activeRows = await this.prisma.appVersion.findMany({
                where: { platform, isActive: true },
                orderBy: [{ build: 'desc' }, { updatedAt: 'desc' }],
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            });
            versions = activeRows.map((r) => this.toVersionView(r));
            if (this.redis) {
                try {
                    await this.redis.set(key, JSON.stringify(versions), 'EX', CACHE_TTL_SECONDS);
                }
                catch {
                }
            }
        }
        let chosen = null;
        if (versions.length > 0) {
            const maint = versions.find((v) => v.isMaintenance || v.mode === 'maintenance');
            if (maint) {
                chosen = this.versionToReleaseView(maint);
            }
            else {
                const bucket = typeof clientBucket === 'number' && Number.isFinite(clientBucket)
                    ? clientBucket
                    : null;
                const matched = bucket === null
                    ? versions[0]
                    : (versions.find((v) => v.rolloutPercentage >= 100 || bucket < v.rolloutPercentage) ?? versions[0]);
                chosen = this.versionToReleaseView(matched);
            }
        }
        else {
            const row = await this.prisma.appReleasePolicy.findUnique({
                where: { platform },
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            });
            chosen = row ? this.toView(row) : this.defaultView(platform);
        }
        return {
            ...chosen,
            effectiveAction: this.evaluateClientAction(chosen, clientVersion, clientBuild, clientBucket),
        };
    }
    async getAdminOverview() {
        const [versionRows, policyRows, audits] = await Promise.all([
            this.prisma.appVersion.findMany({
                orderBy: [{ build: 'desc' }, { createdAt: 'desc' }],
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            }),
            this.prisma.appReleasePolicy.findMany({
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            }),
            this.prisma.auditLog.findMany({
                where: {
                    entityType: { in: ['AppVersion', 'AppReleasePolicy'] },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
                include: {
                    user: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            }),
        ]);
        const androidVersions = versionRows
            .filter((r) => r.platform === 'android')
            .map((r) => this.toVersionView(r));
        const iosVersions = versionRows
            .filter((r) => r.platform === 'ios')
            .map((r) => this.toVersionView(r));
        const byPlatformPolicy = new Map(policyRows.map((r) => [r.platform, this.toView(r)]));
        const resolveEffectivePolicy = (platform, versions) => {
            const active = versions.filter((v) => v.isActive);
            if (active.length > 0) {
                const maint = active.find((v) => v.isMaintenance || v.mode === 'maintenance');
                return this.versionToReleaseView(maint ?? active[0]);
            }
            return byPlatformPolicy.get(platform) ?? this.defaultView(platform);
        };
        return {
            versions: {
                android: androidVersions,
                ios: iosVersions,
            },
            policies: {
                android: resolveEffectivePolicy('android', androidVersions),
                ios: resolveEffectivePolicy('ios', iosVersions),
            },
            audits: audits.map((a) => ({
                id: a.id,
                action: a.action,
                entityType: a.entityType,
                entityId: a.entityId,
                metadata: a.metadata,
                createdAt: a.createdAt.toISOString(),
                actor: a.user,
            })),
        };
    }
    async createVersion(input, actor, request) {
        const platform = this.assertPlatform(input.platform);
        const minVersion = input.minSupportedVersion?.trim() || '1.0.0';
        if (compareSemver(minVersion, input.version.trim()) > 0) {
            throw new BadRequestException('Minimum supported version cannot exceed target version');
        }
        const minBuild = Math.min(input.minSupportedBuild ?? 1, input.build);
        const isMaintenance = Boolean(input.isMaintenance) || input.mode === 'maintenance';
        const effectiveMode = isMaintenance ? 'maintenance' : input.mode;
        const storeUrl = this.validateStoreUrl(platform, effectiveMode, input.storeUrl);
        const rolloutPercentage = Math.min(Math.max(input.rolloutPercentage ?? 100, 0), 100);
        const releaseNotes = (input.releaseNotes ?? [])
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 15);
        const maintenanceEta = input.maintenanceEta
            ? new Date(input.maintenanceEta)
            : null;
        if (maintenanceEta && Number.isNaN(maintenanceEta.getTime())) {
            throw new BadRequestException('Invalid maintenance ETA timestamp');
        }
        const existing = await this.prisma.appVersion.findUnique({
            where: {
                platform_version_build: {
                    platform,
                    version: input.version.trim(),
                    build: input.build,
                },
            },
        });
        if (existing) {
            throw new ConflictException(`Version ${input.version} (build ${input.build}) already exists for ${platform}`);
        }
        const row = await this.prisma.$transaction(async (tx) => {
            const created = await tx.appVersion.create({
                data: {
                    platform,
                    version: input.version.trim(),
                    build: input.build,
                    minSupportedVersion: minVersion,
                    minSupportedBuild: minBuild,
                    updateType: MODE_TO_ENUM[effectiveMode],
                    rolloutPercentage,
                    isActive: input.isActive ?? true,
                    isMaintenance,
                    title: input.title?.trim() ||
                        (isMaintenance
                            ? 'Scheduled Maintenance'
                            : effectiveMode === 'mandatory'
                                ? 'Update Required'
                                : 'New Update Available'),
                    message: input.message.trim(),
                    releaseNotes,
                    storeUrl,
                    remindIntervalHours: input.remindIntervalHours ?? 24,
                    maintenanceEta,
                    createdByUserId: actor.userId,
                    updatedByUserId: actor.userId,
                },
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            });
            await this.audit.record(actor.userId, 'app_version.create', 'AppVersion', created.id, {
                metadata: {
                    platform,
                    version: created.version,
                    build: created.build,
                    mode: effectiveMode,
                    rolloutPercentage,
                    isActive: created.isActive,
                    isMaintenance,
                    reason: input.reason?.trim() || null,
                },
                request,
                client: tx,
            });
            return created;
        });
        await this.invalidateCache(platform);
        return this.toVersionView(row);
    }
    async updateVersion(id, input, actor, request) {
        const existing = await this.prisma.appVersion.findUnique({ where: { id } });
        if (!existing)
            throw new NotFoundException('App version not found');
        const platform = this.assertPlatform(existing.platform);
        const nextVersion = input.version?.trim() || existing.version;
        const nextBuild = input.build ?? existing.build;
        const nextMinVersion = input.minSupportedVersion?.trim() || existing.minSupportedVersion;
        if (compareSemver(nextMinVersion, nextVersion) > 0) {
            throw new BadRequestException('Minimum supported version cannot exceed target version');
        }
        const nextMinBuild = Math.min(input.minSupportedBuild ?? existing.minSupportedBuild, nextBuild);
        const nextModeRaw = input.mode ?? ENUM_TO_MODE[existing.updateType];
        const nextMaint = input.isMaintenance !== undefined
            ? input.isMaintenance
            : nextModeRaw === 'maintenance';
        const effectiveMode = nextMaint
            ? 'maintenance'
            : nextModeRaw === 'maintenance'
                ? 'optional'
                : nextModeRaw;
        const nextStoreUrl = this.validateStoreUrl(platform, effectiveMode, input.storeUrl ?? existing.storeUrl);
        const nextRollout = input.rolloutPercentage !== undefined
            ? Math.min(Math.max(input.rolloutPercentage, 0), 100)
            : existing.rolloutPercentage;
        const nextNotes = input.releaseNotes !== undefined
            ? input.releaseNotes
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 15)
            : undefined;
        const nextEta = input.maintenanceEta !== undefined
            ? input.maintenanceEta
                ? new Date(input.maintenanceEta)
                : null
            : undefined;
        if (nextEta && Number.isNaN(nextEta.getTime())) {
            throw new BadRequestException('Invalid maintenance ETA timestamp');
        }
        const row = await this.prisma.$transaction(async (tx) => {
            const updated = await tx.appVersion.update({
                where: { id },
                data: {
                    version: nextVersion,
                    build: nextBuild,
                    minSupportedVersion: nextMinVersion,
                    minSupportedBuild: nextMinBuild,
                    updateType: MODE_TO_ENUM[effectiveMode],
                    rolloutPercentage: nextRollout,
                    isActive: input.isActive ?? existing.isActive,
                    isMaintenance: nextMaint,
                    title: input.title?.trim() ?? existing.title,
                    message: input.message?.trim() ?? existing.message,
                    ...(nextNotes !== undefined ? { releaseNotes: nextNotes } : {}),
                    storeUrl: nextStoreUrl,
                    remindIntervalHours: input.remindIntervalHours ?? existing.remindIntervalHours,
                    ...(nextEta !== undefined ? { maintenanceEta: nextEta } : {}),
                    updatedByUserId: actor.userId,
                },
                include: {
                    updatedBy: {
                        select: { id: true, firstName: true, lastName: true, email: true },
                    },
                },
            });
            await this.audit.record(actor.userId, 'app_version.update', 'AppVersion', updated.id, {
                metadata: {
                    platform,
                    version: updated.version,
                    build: updated.build,
                    mode: effectiveMode,
                    rolloutPercentage: updated.rolloutPercentage,
                    isActive: updated.isActive,
                    isMaintenance: updated.isMaintenance,
                    reason: input.reason?.trim() || null,
                },
                request,
                client: tx,
            });
            return updated;
        });
        await this.invalidateCache(platform);
        return this.toVersionView(row);
    }
    async deleteVersion(id, actor, request) {
        const existing = await this.prisma.appVersion.findUnique({ where: { id } });
        if (!existing)
            throw new NotFoundException('App version not found');
        const platform = this.assertPlatform(existing.platform);
        await this.prisma.$transaction(async (tx) => {
            await tx.appVersion.delete({ where: { id } });
            await this.audit.record(actor.userId, 'app_version.delete', 'AppVersion', id, {
                metadata: {
                    platform,
                    version: existing.version,
                    build: existing.build,
                    mode: ENUM_TO_MODE[existing.updateType],
                },
                request,
                client: tx,
            });
        });
        await this.invalidateCache(platform);
        return { deleted: true, id };
    }
    async publishPolicy(rawPlatform, input, actor, request) {
        const platform = this.assertPlatform(rawPlatform);
        const latestBuild = input.latestBuild ?? input.build ?? 1;
        const minSupportedBuild = Math.min(input.minSupportedBuild ?? 1, latestBuild);
        const latestVersion = input.latestVersion?.trim() || '1.0.1';
        const minSupportedVersion = input.minSupportedVersion?.trim() || '1.0.0';
        if (compareSemver(minSupportedVersion, latestVersion) > 0) {
            throw new BadRequestException('Minimum supported version cannot exceed latest version');
        }
        const storeUrl = this.validateStoreUrl(platform, input.mode, input.storeUrl ?? input.url);
        const releaseNotes = (input.releaseNotes ?? [])
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
            .slice(0, 15);
        const maintenanceEta = input.maintenanceEta
            ? new Date(input.maintenanceEta)
            : null;
        if (maintenanceEta && Number.isNaN(maintenanceEta.getTime())) {
            throw new BadRequestException('Invalid maintenance ETA timestamp');
        }
        const title = input.title?.trim() ||
            (input.mode === 'maintenance'
                ? 'Scheduled Maintenance'
                : input.mode === 'mandatory'
                    ? 'Update Required'
                    : 'New Update Available');
        const existing = await this.prisma.appReleasePolicy.findUnique({
            where: { platform },
        });
        if (!existing && input.revision !== 0) {
            throw new ConflictException('Policy changed. Reload before publishing.');
        }
        if (existing && existing.revision !== input.revision) {
            throw new ConflictException('Policy changed. Reload before publishing.');
        }
        const saved = await detectAdminWriteConflict(this.prisma.$transaction(async (tx) => {
            const data = {
                updateType: MODE_TO_ENUM[input.mode],
                latestVersion,
                minSupportedVersion,
                latestBuild,
                minSupportedBuild,
                title,
                message: input.message.trim(),
                releaseNotes,
                storeUrl: storeUrl || existing?.storeUrl || DEFAULT_STORE_URLS[platform],
                remindIntervalHours: input.remindIntervalHours ?? 24,
                maintenanceEta,
                updatedByUserId: actor.userId,
            };
            const row = existing
                ? await tx.appReleasePolicy.update({
                    where: { platform, revision: existing.revision },
                    data: {
                        ...data,
                        revision: { increment: 1 },
                    },
                    include: {
                        updatedBy: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true,
                            },
                        },
                    },
                })
                : await tx.appReleasePolicy.create({
                    data: {
                        platform,
                        ...data,
                        revision: 1,
                    },
                    include: {
                        updatedBy: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true,
                            },
                        },
                    },
                });
            await this.audit.record(actor.userId, `app_release.${input.mode}`, 'AppReleasePolicy', row.id, {
                metadata: {
                    platform,
                    mode: input.mode,
                    latestVersion,
                    minSupportedVersion,
                    latestBuild,
                    minSupportedBuild,
                    revision: row.revision,
                    reason: input.reason?.trim() || null,
                },
                request,
                client: tx,
            });
            return row;
        }));
        const view = this.toView(saved);
        await this.invalidateCache(platform);
        return view;
    }
};
AppReleasesService = __decorate([
    Injectable(),
    __param(2, Optional()),
    __param(2, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [PrismaService,
        AdminAuditService, Function])
], AppReleasesService);
export { AppReleasesService };
//# sourceMappingURL=app-releases.service.js.map