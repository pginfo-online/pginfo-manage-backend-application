import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type SupportResource } from '@prisma/client';
import { PrismaService } from '../../../platform/database/index.js';
import {
  AdminAuditService,
  type AdminRequestMetadata,
} from '../../admin/application/admin-audit.service.js';
import type {
  ResourceFields,
  UpdateResource,
} from '../domain/support.schemas.js';
import { assertVersion } from './support-requests.service.js';
import {
  SupportMediaService,
  youtubeThumbnail,
  type SupportUpload,
} from './support-media.service.js';

@Injectable()
export class SupportResourcesService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly media: SupportMediaService,
  ) {}

  create(
    dto: ResourceFields,
    file: SupportUpload | undefined,
    actor: string,
    request: AdminRequestMetadata,
  ) {
    return this.save(dto, file, actor, request);
  }

  async update(
    id: string,
    { version, ...dto }: UpdateResource,
    file: SupportUpload | undefined,
    actor: string,
    request: AdminRequestMetadata,
  ) {
    const current = await this.db.supportResource.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Support resource not found');
    assertVersion(version, current.version);
    return this.save(
      { ...dto, kind: current.kind },
      file,
      actor,
      request,
      current,
    );
  }

  async remove(
    id: string,
    version: number,
    actor: string,
    request: AdminRequestMetadata,
  ) {
    const deleted = await this.db.$transaction(async (client) => {
      const current = await client.supportResource.findUnique({
        where: { id },
      });
      if (!current) throw new NotFoundException('Support resource not found');
      assertVersion(version, current.version);
      const result = await client.supportResource.deleteMany({
        where: { id, version },
      });
      if (!result.count)
        throw new ConflictException(
          'This resource changed. Reload it and try again.',
        );
      await this.audit.record(
        actor,
        'support.resource.deleted',
        'SupportResource',
        id,
        {
          client,
          request,
          metadata: { kind: current.kind, title: current.title },
        },
      );
      return current;
    });
    await this.media.cleanup(deleted.storageId, false);
    return { id };
  }

  private async save(
    dto: ResourceFields,
    file: SupportUpload | undefined,
    actor: string,
    request: AdminRequestMetadata,
    current?: SupportResource,
  ) {
    const { kind, videoUrl, body, ...fields } = dto;
    if (kind === 'FAQ' && (!body || file || videoUrl)) {
      throw new BadRequestException('An FAQ requires an answer');
    }
    if (
      kind === 'TUTORIAL' &&
      ((file && videoUrl) || (!file && !videoUrl && !current?.videoUrl))
    ) {
      throw new BadRequestException(
        'Provide one tutorial video URL or one MP4 file',
      );
    }
    const uploaded = file
      ? await this.media.uploadVideo(actor, file)
      : undefined;
    const replacingWithLink = Boolean(
      videoUrl && videoUrl !== current?.videoUrl,
    );
    const data = {
      ...fields,
      kind,
      body: body ?? null,
      videoUrl: uploaded?.videoUrl ?? videoUrl ?? current?.videoUrl ?? null,
      thumbnailUrl:
        uploaded?.thumbnailUrl ??
        (replacingWithLink && videoUrl
          ? youtubeThumbnail(videoUrl)
          : (current?.thumbnailUrl ?? null)),
      storageId:
        uploaded?.storageId ??
        (replacingWithLink ? null : (current?.storageId ?? null)),
    };

    let saved: { id: string; version: number };
    try {
      saved = await this.db.$transaction(async (client) => {
        let result: { id: string; version: number };
        if (current) {
          const changed = await client.supportResource.updateMany({
            where: { id: current.id, version: current.version },
            data: { ...data, version: { increment: 1 } },
          });
          if (!changed.count)
            throw new ConflictException(
              'This resource changed. Reload it and try again.',
            );
          result = { id: current.id, version: current.version + 1 };
        } else {
          result = await client.supportResource.create({
            data,
            select: { id: true, version: true },
          });
        }
        const metadata: Prisma.InputJsonValue = {
          kind,
          title: fields.title,
          published: fields.published,
        };
        await this.audit.record(
          actor,
          current ? 'support.resource.updated' : 'support.resource.created',
          'SupportResource',
          result.id,
          { client, request, metadata },
        );
        return result;
      });
    } catch (error) {
      await this.media.cleanup(uploaded?.storageId, false);
      throw error;
    }
    if (current?.storageId && current.storageId !== data.storageId) {
      await this.media.cleanup(current.storageId, false);
    }
    return saved;
  }
}
