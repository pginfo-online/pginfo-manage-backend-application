import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../../../platform/storage/index.js';

export interface SupportUpload {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

export const supportImageLimit = 5 * 1024 * 1024;
export const supportVideoLimit = 20 * 1024 * 1024;

export function imageFormat(file: SupportUpload) {
  const bytes = file.buffer;
  if (
    file.mimetype === 'image/jpeg' &&
    bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
  )
    return 'jpg';
  if (
    file.mimetype === 'image/png' &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'png';
  if (
    file.mimetype === 'image/webp' &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp';
  throw new BadRequestException('Attachments must be JPEG, PNG or WebP images');
}

@Injectable()
export class SupportMediaService {
  private readonly logger = new Logger(SupportMediaService.name);

  constructor(
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async uploadImage(userId: string, file: SupportUpload) {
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

  async uploadVideo(actorId: string, file: SupportUpload) {
    const brand = file.buffer.toString('ascii', 8, 12);
    if (
      file.mimetype !== 'video/mp4' ||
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
      ].includes(brand)
    ) {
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

  downloadImage(storageId: string, format: string) {
    return this.storage.getSignedUrl(storageId, 300, format);
  }

  async cleanup(storageId: string | null | undefined, authenticated: boolean) {
    if (!storageId) return;
    try {
      await this.storage.delete(storageId, authenticated);
    } catch {
      this.logger.warn({
        event: 'support_media_cleanup_failed',
        storageId,
      });
    }
  }
}

export function youtubeThumbnail(videoUrl: string) {
  const url = new URL(videoUrl);
  let id: string | null | undefined;
  if (url.hostname === 'youtu.be') id = url.pathname.split('/')[1];
  if (
    ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)
  ) {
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
