var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { AdminAuditService, } from '../../admin/application/admin-audit.service.js';
import { assertVersion } from './support-requests.service.js';
import { SupportMediaService, youtubeThumbnail, } from './support-media.service.js';
let SupportResourcesService = class SupportResourcesService {
    db;
    audit;
    media;
    constructor(db, audit, media) {
        this.db = db;
        this.audit = audit;
        this.media = media;
    }
    create(dto, file, actor, request) {
        return this.save(dto, file, actor, request);
    }
    async update(id, { version, ...dto }, file, actor, request) {
        const current = await this.db.supportResource.findUnique({ where: { id } });
        if (!current)
            throw new NotFoundException('Support resource not found');
        assertVersion(version, current.version);
        return this.save({ ...dto, kind: current.kind }, file, actor, request, current);
    }
    async remove(id, version, actor, request) {
        const deleted = await this.db.$transaction(async (client) => {
            const current = await client.supportResource.findUnique({
                where: { id },
            });
            if (!current)
                throw new NotFoundException('Support resource not found');
            assertVersion(version, current.version);
            const result = await client.supportResource.deleteMany({
                where: { id, version },
            });
            if (!result.count)
                throw new ConflictException('This resource changed. Reload it and try again.');
            await this.audit.record(actor, 'support.resource.deleted', 'SupportResource', id, {
                client,
                request,
                metadata: { kind: current.kind, title: current.title },
            });
            return current;
        });
        await this.media.cleanup(deleted.storageId, false);
        return { id };
    }
    async save(dto, file, actor, request, current) {
        const { kind, videoUrl, body, ...fields } = dto;
        if (kind === 'FAQ' && (!body || file || videoUrl)) {
            throw new BadRequestException('An FAQ requires an answer');
        }
        if (kind === 'TUTORIAL' &&
            ((file && videoUrl) || (!file && !videoUrl && !current?.videoUrl))) {
            throw new BadRequestException('Provide one tutorial video URL or one MP4 file');
        }
        const uploaded = file
            ? await this.media.uploadVideo(actor, file)
            : undefined;
        const replacingWithLink = Boolean(videoUrl && videoUrl !== current?.videoUrl);
        const data = {
            ...fields,
            kind,
            body: body ?? null,
            videoUrl: uploaded?.videoUrl ?? videoUrl ?? current?.videoUrl ?? null,
            thumbnailUrl: uploaded?.thumbnailUrl ??
                (replacingWithLink && videoUrl
                    ? youtubeThumbnail(videoUrl)
                    : (current?.thumbnailUrl ?? null)),
            storageId: uploaded?.storageId ??
                (replacingWithLink ? null : (current?.storageId ?? null)),
        };
        let saved;
        try {
            saved = await this.db.$transaction(async (client) => {
                let result;
                if (current) {
                    const changed = await client.supportResource.updateMany({
                        where: { id: current.id, version: current.version },
                        data: { ...data, version: { increment: 1 } },
                    });
                    if (!changed.count)
                        throw new ConflictException('This resource changed. Reload it and try again.');
                    result = { id: current.id, version: current.version + 1 };
                }
                else {
                    result = await client.supportResource.create({
                        data,
                        select: { id: true, version: true },
                    });
                }
                const metadata = {
                    kind,
                    title: fields.title,
                    published: fields.published,
                };
                await this.audit.record(actor, current ? 'support.resource.updated' : 'support.resource.created', 'SupportResource', result.id, { client, request, metadata });
                return result;
            });
        }
        catch (error) {
            await this.media.cleanup(uploaded?.storageId, false);
            throw error;
        }
        if (current?.storageId && current.storageId !== data.storageId) {
            await this.media.cleanup(current.storageId, false);
        }
        return saved;
    }
};
SupportResourcesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        AdminAuditService,
        SupportMediaService])
], SupportResourcesService);
export { SupportResourcesService };
//# sourceMappingURL=support-resources.service.js.map