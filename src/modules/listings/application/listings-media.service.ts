import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../../../platform/storage/storage.interface.js';
import { cloudinaryThumbnailUrl } from '../domain/listings.constants.js';

export interface UploadedImageAsset {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function hasValidImageSignature(file: UploadedImageAsset): boolean {
  const bytes = file.buffer;
  if (file.mimetype === 'image/jpeg') {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (file.mimetype === 'image/png') {
    return bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (file.mimetype === 'image/webp') {
    return (
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

@Injectable()
export class ListingsMediaService {
  constructor(
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async uploadPhotos(
    userId: string,
    files: UploadedImageAsset[],
    folderPrefix = 'pginfo/property-photos',
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one photo file is required');
    }
    if (files.length > 10) {
      throw new BadRequestException('Maximum 10 photos can be uploaded at once');
    }

    for (const file of files) {
      if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
        throw new BadRequestException(
          'Only JPEG, PNG, and WebP images are supported',
        );
      }
      if (!hasValidImageSignature(file)) {
        throw new BadRequestException(
          `Invalid image content for ${file.originalname}`,
        );
      }
    }

    const results = await Promise.all(
      files.map(async (file) => {
        const safeName = file.originalname
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '-')
          .slice(0, 60);
        const uploaded = await this.storage.upload(file.buffer, {
          folder: `${folderPrefix}/${userId}`,
          filename: safeName || undefined,
          contentType: file.mimetype,
          organizationId: userId,
          isPublic: true,
        });
        return {
          url: uploaded.url,
          thumbnailUrl: cloudinaryThumbnailUrl(uploaded.url, 640, 440),
          publicId: uploaded.publicId,
          bytes: uploaded.bytes,
          format: uploaded.format,
        };
      }),
    );

    return { items: results };
  }
}
