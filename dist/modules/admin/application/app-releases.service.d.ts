import { Prisma } from '@prisma/client';
import type { Redis } from 'ioredis';
import { PrismaService } from '../../../platform/database/index.js';
import type { PlatformAdminContext } from '../domain/admin-permissions.js';
import { AdminAuditService, type AdminRequestMetadata } from './admin-audit.service.js';
export type ReleasePlatform = 'android' | 'ios';
export type ReleaseMode = 'off' | 'remind' | 'optional' | 'mandatory' | 'maintenance';
export interface UpsertAppReleaseInput {
    revision: number;
    mode: ReleaseMode;
    build?: number;
    latestBuild?: number;
    minSupportedBuild?: number;
    latestVersion?: string;
    minSupportedVersion?: string;
    title?: string;
    message: string;
    releaseNotes?: string[];
    url?: string;
    storeUrl?: string;
    remindIntervalHours?: number;
    maintenanceEta?: string | null;
    reason?: string;
}
export interface CreateAppVersionInput {
    platform: ReleasePlatform;
    version: string;
    build: number;
    minSupportedVersion?: string;
    minSupportedBuild?: number;
    mode: ReleaseMode;
    rolloutPercentage?: number;
    isActive?: boolean;
    isMaintenance?: boolean;
    title?: string;
    message: string;
    releaseNotes?: string[];
    storeUrl?: string;
    remindIntervalHours?: number;
    maintenanceEta?: string | null;
    reason?: string;
}
export interface UpdateAppVersionInput {
    version?: string;
    build?: number;
    minSupportedVersion?: string;
    minSupportedBuild?: number;
    mode?: ReleaseMode;
    rolloutPercentage?: number;
    isActive?: boolean;
    isMaintenance?: boolean;
    title?: string;
    message?: string;
    releaseNotes?: string[];
    storeUrl?: string;
    remindIntervalHours?: number;
    maintenanceEta?: string | null;
    reason?: string;
}
export interface AppVersionView {
    id: string;
    platform: ReleasePlatform;
    version: string;
    build: number;
    minSupportedVersion: string;
    minSupportedBuild: number;
    mode: ReleaseMode;
    priority: 'Critical' | 'Important' | 'Optional' | 'Maintenance' | 'Silent';
    rolloutPercentage: number;
    isActive: boolean;
    isMaintenance: boolean;
    title: string;
    message: string;
    releaseNotes: string[];
    storeUrl: string;
    remindIntervalHours: number;
    maintenanceEta: string | null;
    createdAt: string;
    updatedAt: string;
    updatedBy?: {
        id: string;
        firstName: string;
        lastName: string | null;
        email: string | null;
    } | null;
}
export interface AppReleaseView {
    platform: ReleasePlatform;
    revision: number;
    mode: ReleaseMode;
    updateType: ReleaseMode;
    build: number;
    latestBuild: number;
    minSupportedBuild: number;
    latestVersion: string;
    minSupportedVersion: string;
    rolloutPercentage: number;
    isMaintenance: boolean;
    title: string;
    message: string;
    releaseNotes: string[];
    url: string;
    storeUrl: string;
    remindIntervalHours: number;
    maintenanceEta: string | null;
    isActive: boolean;
    updatedAt: string | null;
    updatedBy?: {
        id: string;
        firstName: string;
        lastName: string | null;
        email: string | null;
    } | null;
}
export declare function compareSemver(a: string, b: string): number;
export declare class AppReleasesService {
    private readonly prisma;
    private readonly audit;
    private readonly redis?;
    constructor(prisma: PrismaService, audit: AdminAuditService, redis?: Redis | undefined);
    assertPlatform(platform: string): ReleasePlatform;
    private cacheKey;
    private legacyCacheKey;
    private invalidateCache;
    private validateStoreUrl;
    private defaultView;
    private toVersionView;
    private versionToReleaseView;
    private toView;
    evaluateClientAction(policy: AppReleaseView, clientVersion?: string, clientBuild?: number, clientBucket?: number): 'none' | 'remind' | 'optional' | 'mandatory' | 'maintenance';
    getPublicPolicy(rawPlatform: string, clientVersion?: string, clientBuild?: number, clientBucket?: number): Promise<{
        effectiveAction: "none" | "maintenance" | "remind" | "optional" | "mandatory";
        platform: ReleasePlatform;
        revision: number;
        mode: ReleaseMode;
        updateType: ReleaseMode;
        build: number;
        latestBuild: number;
        minSupportedBuild: number;
        latestVersion: string;
        minSupportedVersion: string;
        rolloutPercentage: number;
        isMaintenance: boolean;
        title: string;
        message: string;
        releaseNotes: string[];
        url: string;
        storeUrl: string;
        remindIntervalHours: number;
        maintenanceEta: string | null;
        isActive: boolean;
        updatedAt: string | null;
        updatedBy?: {
            id: string;
            firstName: string;
            lastName: string | null;
            email: string | null;
        } | null;
    }>;
    getAdminOverview(): Promise<{
        versions: {
            android: AppVersionView[];
            ios: AppVersionView[];
        };
        policies: {
            android: AppReleaseView;
            ios: AppReleaseView;
        };
        audits: {
            id: string;
            action: string;
            entityType: string | null;
            entityId: string | null;
            metadata: Prisma.JsonValue;
            createdAt: string;
            actor: {
                id: string;
                email: string | null;
                firstName: string;
                lastName: string | null;
            } | null;
        }[];
    }>;
    createVersion(input: CreateAppVersionInput, actor: PlatformAdminContext, request?: AdminRequestMetadata): Promise<AppVersionView>;
    updateVersion(id: string, input: UpdateAppVersionInput, actor: PlatformAdminContext, request?: AdminRequestMetadata): Promise<AppVersionView>;
    deleteVersion(id: string, actor: PlatformAdminContext, request?: AdminRequestMetadata): Promise<{
        deleted: boolean;
        id: string;
    }>;
    publishPolicy(rawPlatform: string, input: UpsertAppReleaseInput, actor: PlatformAdminContext, request?: AdminRequestMetadata): Promise<AppReleaseView>;
}
