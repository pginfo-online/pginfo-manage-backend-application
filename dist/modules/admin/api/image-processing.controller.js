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
import { MongoClient, ObjectId } from 'mongodb';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';
import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, ServiceUnavailableException, UseGuards, Header, } from '@nestjs/common';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { CurrentPlatformAdmin, PlatformAdminGuard, RequirePlatformPermissions, } from '../authorization/admin-authorization.js';
let ImageProcessingController = class ImageProcessingController {
    async call(path, actor, body) {
        const token = process.env['IMAGE_WORKER_TOKEN'];
        if (process.env['NODE_ENV'] !== 'development' ||
            process.env['LOCAL_IMAGE_PROCESSING'] !== 'true' ||
            !token ||
            token.length < 32)
            throw new NotFoundException();
        const response = await fetch('http://127.0.0.1:8791/jobs' + path, {
            method: body === undefined ? 'GET' : 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(15000),
            headers: {
                Authorization: 'Bearer ' + token,
                'X-Actor': actor,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        }).catch(() => {
            throw new ServiceUnavailableException('Local image worker is offline');
        });
        if (!response.ok) {
            if ([400, 409, 422].includes(response.status)) {
                const err = (await response.json().catch(() => null));
                const detail = typeof err?.detail === 'string' &&
                    /^[A-Za-z0-9 .,:()/-]{3,160}$/.test(err.detail)
                    ? err.detail
                    : 'Invalid selection or stale review. Refresh and retry.';
                throw new BadRequestException(detail);
            }
            throw new ServiceUnavailableException('Local image worker is unavailable');
        }
        return response.json();
    }
    async publisher() {
        const source = process.env.IMAGE_PUBLICATION_MODULE;
        if (!source ||
            process.env.LOCAL_IMAGE_PUBLISHING !== 'true' ||
            process.env.LISTEN_HOST !== '127.0.0.1')
            return null;
        return (await import(pathToFileURL(source).href)).publisher;
    }
    async publish(body, actor) {
        const jobs = () => this.call('', actor.userId);
        await jobs();
        const publisher = await this.publisher();
        if (!publisher)
            throw new NotFoundException();
        try {
            return await publisher.submit(body, actor.userId, jobs);
        }
        catch (e) {
            const message = e instanceof Error && /^[A-Z][A-Za-z .,]+\.$/.test(e.message)
                ? e.message
                : 'Cannot start this batch. Check selection and backup settings.';
            throw new BadRequestException(message);
        }
    }
    async list(actor) {
        const jobs = await this.call('', actor.userId);
        return {
            ...jobs,
            publication: (await this.publisher())?.history() ?? null,
        };
    }
    catalog(actor) {
        return this.call('/catalog', actor.userId);
    }
    refreshCatalog(actor) {
        return this.call('/catalog', actor.userId, {});
    }
    thumbnails(body, actor) {
        if (!body || typeof body !== 'object')
            throw new BadRequestException();
        return this.call('/thumbnails', actor.userId, body);
    }
    async gallery(id, actor) {
        const source = process.env.IMAGE_PUBLICATION_MODULE;
        if (!source ||
            process.env.IMAGE_STUDIO_DIR !== 'mumbai' ||
            process.env.LISTEN_HOST !== '127.0.0.1' ||
            !/^[a-f0-9]{64}$/.test(id))
            throw new NotFoundException();
        const jobs = await this.call('', actor.userId);
        const job = jobs.items.find((item) => item.id === id);
        if (jobs.workspace !== 'mumbai' || !job || !ObjectId.isValid(job.property))
            throw new NotFoundException();
        const config = parseEnv(readFileSync(new URL('../.env', pathToFileURL(source)), 'utf8'));
        if (!config.MONGODB_URI)
            throw new ServiceUnavailableException();
        const client = new MongoClient(config.MONGODB_URI, {
            serverSelectionTimeoutMS: 6000,
            maxPoolSize: 1,
        });
        try {
            const doc = await client
                .db('pgOnline')
                .collection('properties')
                .findOne({
                _id: new ObjectId(job.property),
                category: 'pg',
                city: job.city,
                status: 'approved',
            }, { projection: { 'photos.url': 1, 'photos.isMain': 1 } });
            if (!doc)
                throw new NotFoundException();
            return doc.photos.map((photo, slot) => {
                let url = '';
                try {
                    const parsed = new URL(photo.url);
                    if (parsed.protocol === 'https:' &&
                        !parsed.username &&
                        !parsed.password &&
                        [
                            'pgdekhoprod.s3.amazonaws.com',
                            'pgdekhoprod.s3.ap-south-1.amazonaws.com',
                            'res.cloudinary.com',
                        ].includes(parsed.hostname))
                        url = parsed.href;
                }
                catch {
                }
                return {
                    slot,
                    url,
                    main: !!photo.isMain,
                    published: !!url &&
                        jobs.pilot?.items.some((x) => x.property === job.property &&
                            x.slot === slot &&
                            x.url === photo.url),
                };
            });
        }
        finally {
            await client.close();
        }
    }
    async preview(id, actor) {
        if (!/^[a-f0-9]{64}$/.test(id))
            throw new NotFoundException();
        return this.call('/' + id, actor.userId);
    }
    command(body, actor) {
        if (!body || typeof body !== 'object')
            throw new BadRequestException();
        return this.call('', actor.userId, body);
    }
};
__decorate([
    Post('publications'),
    __param(0, Body()),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ImageProcessingController.prototype, "publish", null);
__decorate([
    Get(),
    Header('Cache-Control', 'no-store'),
    __param(0, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ImageProcessingController.prototype, "list", null);
__decorate([
    Get('catalog'),
    __param(0, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImageProcessingController.prototype, "catalog", null);
__decorate([
    Post('catalog'),
    __param(0, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImageProcessingController.prototype, "refreshCatalog", null);
__decorate([
    Post('thumbnails'),
    __param(0, Body()),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ImageProcessingController.prototype, "thumbnails", null);
__decorate([
    Get(':id/gallery'),
    Header('Cache-Control', 'no-store'),
    __param(0, Param('id')),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ImageProcessingController.prototype, "gallery", null);
__decorate([
    Get(':id'),
    Header('Cache-Control', 'no-store'),
    __param(0, Param('id')),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ImageProcessingController.prototype, "preview", null);
__decorate([
    Post(),
    __param(0, Body()),
    __param(1, CurrentPlatformAdmin()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ImageProcessingController.prototype, "command", null);
ImageProcessingController = __decorate([
    Controller('admin/listing-images'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    RequirePlatformPermissions('properties.write')
], ImageProcessingController);
export { ImageProcessingController };
//# sourceMappingURL=image-processing.controller.js.map