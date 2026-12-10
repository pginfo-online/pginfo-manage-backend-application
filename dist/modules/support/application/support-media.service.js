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
var SupportMediaService_1;
import { randomUUID } from 'node:crypto';
import { BadRequestException, Inject, Injectable, Logger, } from '@nestjs/common';
import { STORAGE_SERVICE, } from '../../../platform/storage/index.js';
export const supportImageLimit = 5 * 1024 * 1024;
export const supportVideoLimit = 20 * 1024 * 1024;
export function imageFormat(file) {
    const bytes = file.buffer;
    if (file.mimetype === 'image/jpeg' &&
        bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])))
        return 'jpg';
    if (file.mimetype === 'image/png' &&
        bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
        return 'png';
    if (file.mimetype === 'image/webp' &&
        bytes.toString('ascii', 0, 4) === 'RIFF' &&
        bytes.toString('ascii', 8, 12) === 'WEBP')
        return 'webp';
    throw new BadRequestException('Attachments must be JPEG, PNG or WebP images');
}
let SupportMediaService = SupportMediaService_1 = class SupportMediaService {
    storage;
    logger = new Logger(SupportMediaService_1.name);
    constructor(storage) {
        this.storage = storage;
    }
    async uploadImage(userId, file) {
        const format = imageFormat(file);
        const result = await this.storage.upload(file.buffer, {
            folder: 'pginfo/support/attachments',
            filename: randomUUID(),
            contentType: file.mimetype,
            organizationId: userId,
            isPublic: false,
        });
        const filename = file.originalname
            .replace(/[^a-zA-Z0-9_. -]/g, '_')
            .replace(/^\.+/, '')
            .slice(0, 120);
        return {
            storageId: result.publicId,
            filename: filename || `attachment.${format}`,
            format: result.format,
            contentType: file.mimetype,
            bytes: file.buffer.length,
        };
    }
    async uploadVideo(actorId, file) {
        const brand = file.buffer.toString('ascii', 8, 12);
        if (file.mimetype !== 'video/mp4' ||
            file.buffer.toString('ascii', 4, 8) !== 'ftyp' ||
            ![
                'isom',
                'iso2',
                'iso5',
                'iso6',
                'mp41',
                'mp42',
                'avc1',
                'M4V ',
                'dash',
            ].includes(brand)) {
            throw new BadRequestException('Upload a supported MP4 video');
        }
        const result = await this.storage.upload(file.buffer, {
            folder: 'pginfo/support/tutorials',
            filename: randomUUID(),
            contentType: 'video/mp4',
            organizationId: actorId,
            isPublic: true,
        });
        return {
            storageId: result.publicId,
            videoUrl: result.url,
            thumbnailUrl: result.url.replace(/\.\w+$/, '.jpg'),
        };
    }
    downloadImage(storageId, format) {
        return this.storage.getSignedUrl(storageId, 300, format);
    }
    async cleanup(storageId, authenticated) {
        if (!storageId)
            return;
        try {
            await this.storage.delete(storageId, authenticated);
        }
        catch {
            this.logger.warn({
                event: 'support_media_cleanup_failed',
                storageId,
            });
        }
    }
};
SupportMediaService = SupportMediaService_1 = __decorate([
    Injectable(),
    __param(0, Inject(STORAGE_SERVICE)),
    __metadata("design:paramtypes", [Object])
], SupportMediaService);
export { SupportMediaService };
export function youtubeThumbnail(videoUrl) {
    const url = new URL(videoUrl);
    let id;
    if (url.hostname === 'youtu.be')
        id = url.pathname.split('/')[1];
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
        const [, section, segment] = url.pathname.split('/');
        id =
            section === 'watch'
                ? url.searchParams.get('v')
                : ['shorts', 'embed', 'live'].includes(section)
                    ? segment
                    : undefined;
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id)
        ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
        : null;
}
//# sourceMappingURL=support-media.service.js.map