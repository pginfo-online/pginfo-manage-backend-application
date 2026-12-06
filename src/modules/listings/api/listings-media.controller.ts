import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  ListingsMediaService,
  type UploadedImageAsset,
} from '../application/listings-media.service.js';

const imageFilter = (
  _request: unknown,
  file: { mimetype: string },
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
  callback(
    ok
      ? null
      : new BadRequestException('Only JPEG, PNG, and WebP images are allowed'),
    ok,
  );
};

@ApiTags('Listings Media')
@ApiBearerAuth('JWT')
@Controller('listings/media')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
export class ListingsMediaController {
  constructor(private readonly media: ListingsMediaService) {}

  @Post('photos')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Upload up to 10 listing photos to Cloudinary' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      limits: { fileSize: 8 * 1024 * 1024, files: 10 },
      fileFilter: imageFilter,
    }),
  )
  uploadPhotos(
    @CurrentUserId() userId: string,
    @UploadedFiles() files: UploadedImageAsset[] | undefined,
  ) {
    return this.media.uploadPhotos(userId, files ?? []);
  }

  @Post('photo')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Upload a single listing photo to Cloudinary' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
      fileFilter: imageFilter,
    }),
  )
  async uploadSinglePhoto(
    @CurrentUserId() userId: string,
    @UploadedFile() file: UploadedImageAsset | undefined,
  ) {
    if (!file) throw new BadRequestException('A photo file is required');
    const res = await this.media.uploadPhotos(userId, [file]);
    return res.items[0];
  }
}
