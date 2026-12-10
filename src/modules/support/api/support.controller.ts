import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  createDemoSchema,
  createTicketSchema,
  paginationSchema,
  resourceQuerySchema,
  ticketQuerySchema,
  type CreateDemo,
  type CreateTicket,
  type Pagination,
  type ResourceQuery,
  type TicketQuery,
} from '../domain/support.schemas.js';
import {
  supportImageLimit,
  type SupportUpload,
} from '../application/support-media.service.js';
import { SupportQueriesService } from '../application/support-queries.service.js';
import { SupportRequestsService } from '../application/support-requests.service.js';

@ApiTags('Support')
@Controller('support')
export class SupportController {
  constructor(
    private readonly queries: SupportQueriesService,
    private readonly requests: SupportRequestsService,
  ) {}

  @Get('resources')
  @UseGuards(ThrottlerGuard)
  resources(
    @Query(new ZodValidationPipe(resourceQuerySchema)) query: ResourceQuery,
  ) {
    return this.queries.resources(query);
  }

  @Get('tickets')
  @ApiBearerAuth('JWT')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  tickets(
    @CurrentUserId() userId: string,
    @Query(new ZodValidationPipe(ticketQuerySchema)) query: TicketQuery,
  ) {
    return this.queries.myTickets(userId, query);
  }

  @Get('tickets/:id')
  @ApiBearerAuth('JWT')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  ticket(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.queries.myTicket(userId, id);
  }

  @Get('tickets/:id/attachments/:attachmentId')
  @ApiBearerAuth('JWT')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  attachment(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
  ) {
    return this.queries.attachment(id, attachmentId, userId);
  }

  @Post('tickets')
  @ApiBearerAuth('JWT')
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @UseInterceptors(
    FilesInterceptor('images', 3, {
      limits: {
        fileSize: supportImageLimit,
        files: 3,
        fields: 3,
        fieldSize: 16 * 1024,
      },
    }),
  )
  createTicket(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createTicketSchema)) dto: CreateTicket,
    @UploadedFiles() files?: SupportUpload[],
  ) {
    return this.requests.createTicket(userId, dto, files ?? []);
  }

  @Post('demos')
  @ApiBearerAuth('JWT')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  createDemo(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createDemoSchema)) dto: CreateDemo,
  ) {
    return this.requests.createDemo(userId, dto);
  }

  @Get('notifications')
  @ApiBearerAuth('JWT')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  notifications(
    @CurrentUserId() userId: string,
    @Query(new ZodValidationPipe(paginationSchema)) query: Pagination,
  ) {
    return this.queries.notifications(userId, query);
  }

  @Patch('notifications/:id/read')
  @ApiBearerAuth('JWT')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  readNotification(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.requests.readNotification(userId, id);
  }
}
