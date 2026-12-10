import { PrismaService } from '../../../platform/database/index.js';
import { AdminAuditService, type AdminRequestMetadata } from '../../admin/application/admin-audit.service.js';
import type { ResourceFields, UpdateResource } from '../domain/support.schemas.js';
import { SupportMediaService, type SupportUpload } from './support-media.service.js';
export declare class SupportResourcesService {
    private readonly db;
    private readonly audit;
    private readonly media;
    constructor(db: PrismaService, audit: AdminAuditService, media: SupportMediaService);
    create(dto: ResourceFields, file: SupportUpload | undefined, actor: string, request: AdminRequestMetadata): Promise<{
        id: string;
        version: number;
    }>;
    update(id: string, { version, ...dto }: UpdateResource, file: SupportUpload | undefined, actor: string, request: AdminRequestMetadata): Promise<{
        id: string;
        version: number;
    }>;
    remove(id: string, version: number, actor: string, request: AdminRequestMetadata): Promise<{
        id: string;
    }>;
    private save;
}
