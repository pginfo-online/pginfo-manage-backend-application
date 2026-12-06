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
import { BadRequestException, Controller, Post, UploadedFile, UploadedFiles, UseGuards, UseInterceptors, } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags, } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { ListingsMediaService, } from '../application/listings-media.service.js';
const imageFilter = (_request, file, callback) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    callback(ok
        ? null
        : new BadRequestException('Only JPEG, PNG, and WebP images are allowed'), ok);
};
let ListingsMediaController = class ListingsMediaController {
    media;
    constructor(media) {
        this.media = media;
    }
    uploadPhotos(userId, files) {
        return this.media.uploadPhotos(userId, files ?? []);
    }
    async uploadSinglePhoto(userId, file) {
        if (!file)
            throw new BadRequestException('A photo file is required');
        const res = await this.media.uploadPhotos(userId, [file]);
        return res.items[0];
    }
};
__decorate([
    Post('photos'),
    Throttle({ default: { limit: 15, ttl: 60000 } }),
    ApiOperation({ summary: 'Upload up to 10 listing photos to Cloudinary' }),
    ApiConsumes('multipart/form-data'),
    UseInterceptors(FilesInterceptor('files', 10, {
        limits: { fileSize: 8 * 1024 * 1024, files: 10 },
        fileFilter: imageFilter,
    })),
    __param(0, CurrentUserId()),
    __param(1, UploadedFiles()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsMediaController.prototype, "uploadPhotos", null);
__decorate([
    Post('photo'),
    Throttle({ default: { limit: 20, ttl: 60000 } }),
    ApiOperation({ summary: 'Upload a single listing photo to Cloudinary' }),
    ApiConsumes('multipart/form-data'),
    UseInterceptors(FileInterceptor('file', {
        limits: { fileSize: 8 * 1024 * 1024, files: 1 },
        fileFilter: imageFilter,
    })),
    __param(0, CurrentUserId()),
    __param(1, UploadedFile()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ListingsMediaController.prototype, "uploadSinglePhoto", null);
ListingsMediaController = __decorate([
    ApiTags('Listings Media'),
    ApiBearerAuth('JWT'),
    Controller('listings/media'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __metadata("design:paramtypes", [ListingsMediaService])
], ListingsMediaController);
export { ListingsMediaController };
//# sourceMappingURL=listings-media.controller.js.map