import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { JwtAuthGuard } from '../../../platform/authentication/index.js';
import { adminRequestMetadata } from '../../admin/api/admin-request.js';
import {
  CurrentPlatformAdmin,
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../../admin/authorization/admin-authorization.js';
import type { PlatformAdminContext } from '../../admin/domain/admin-permissions.js';
import {
  createResourceSchema,
  demoQuerySchema,
  paginationSchema,
  resourceQuerySchema,
  ticketQuerySchema,
  updateDemoSchema,
  updateResourceSchema,
  updateTicketSchema,
  resourceVersionSchema,
  type DemoQuery,
  type Pagination,
  type ResourceFields,
  type ResourceQuery,
  type TicketQuery,
  type UpdateDemo,
  type UpdateResource,
  type UpdateTicket,
} from '../domain/support.schemas.js';
import {
  supportVideoLimit,
  type SupportUpload,
} from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';
import { SupportResourcesService } from '../application/support-resources.service.js';

const videoUpload = FileInterceptor('video', {
  limits: {
    fileSize: supportVideoLimit,
    files: 1,
    fields: 7,
    fieldSize: 16 * 1024,
  },
});

@ApiTags('Platform Admin: Support')
@ApiBearerAuth('JWT')
@Controller('admin/support')
@UseGuards(JwtAuthGuard, PlatformAdminGuard, ThrottlerGuard)
@RequirePlatformPermissions('support.read')
export class AdminSupportController {
  constructor(
    private readonly queries: SupportQueriesService,
    private readonly requests: SupportRequestsService,
    private readonly resources: SupportResourcesService,
  ) {}

  @Get('dashboard')
  dashboard() {
    return this.queries.dashboard();
  }

  @Get('activity')
  activity(@Query(new ZodValidationPipe(paginationSchema)) query: Pagination) {
    return this.queries.activity(query);
  }

  @Get('agents')
  agents() {
    return this.queries.agents();
  }

  @Get('tickets')
  tickets(@Query(new ZodValidationPipe(ticketQuerySchema)) query: TicketQuery) {
    return this.queries.adminTickets(query);
  }

  @Get('tickets/:id')
  @Header('Cache-Control', 'private, no-store')
  ticket(@Param('id', ParseUUIDPipe) id: string) {
    return this.queries.adminTicket(id);
  }

  @Get('tickets/:id/history')
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(paginationSchema)) query: Pagination,
  ) {
    return this.queries.ticketHistory(id, query);
  }

  @Get('tickets/:id/attachments/:attachmentId')
  @Header('Cache-Control', 'private, no-store')
  attachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
  ) {
    return this.queries.attachment(id, attachmentId);
  }

  @Patch('tickets/:id')
  @RequirePlatformPermissions('support.read', 'support.write')
  updateTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTicketSchema)) dto: UpdateTicket,
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.requests.updateTicket(
      id,
      dto,
      admin.userId,
      adminRequestMetadata(request),
    );
  }

  @Get('demos')
  demos(@Query(new ZodValidationPipe(demoQuerySchema)) query: DemoQuery) {
    return this.queries.adminDemos(query);
  }

  @Patch('demos/:id')
  @RequirePlatformPermissions('support.read', 'support.write')
  updateDemo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateDemoSchema)) dto: UpdateDemo,
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.requests.updateDemo(
      id,
      dto,
      admin.userId,
      adminRequestMetadata(request),
    );
  }

  @Get('resources')
  listResources(
    @Query(new ZodValidationPipe(resourceQuerySchema)) query: ResourceQuery,
  ) {
    return this.queries.resources(query, true);
  }

  @Post('resources')
  @RequirePlatformPermissions('support.read', 'support.write')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(videoUpload)
  createResource(
    @Body(new ZodValidationPipe(createResourceSchema)) dto: ResourceFields,
    @UploadedFile() video: SupportUpload | undefined,
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.resources.create(
      dto,
      video,
      admin.userId,
      adminRequestMetadata(request),
    );
  }

  @Patch('resources/:id')
  @RequirePlatformPermissions('support.read', 'support.write')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(videoUpload)
  updateResource(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateResourceSchema)) dto: UpdateResource,
    @UploadedFile() video: SupportUpload | undefined,
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.resources.update(
      id,
      dto,
      video,
      admin.userId,
      adminRequestMetadata(request),
    );
  }

  @Delete('resources/:id')
  @RequirePlatformPermissions('support.read', 'support.write')
  deleteResource(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(resourceVersionSchema))
    { version }: { version: number },
    @CurrentPlatformAdmin() admin: PlatformAdminContext,
    @Req() request: Request,
  ) {
    return this.resources.remove(
      id,
      version,
      admin.userId,
      adminRequestMetadata(request),
    );
  }
}
