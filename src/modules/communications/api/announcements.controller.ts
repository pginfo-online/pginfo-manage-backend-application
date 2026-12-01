import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { z } from 'zod';
import {
  COMMUNICATIONS_QUEUE,
  type SendRentRemindersJobData,
} from '../domain/communications-queue.js';
import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AnnouncementsService } from '../application/announcements.service.js';
import {
  createAnnouncementSchema,
  sendRentReminderSchema,
  queueRentReminderSchema,
  queryAnnouncementsSchema,
  type CreateAnnouncementDto,
  type SendRentReminderDto,
  type QueryAnnouncementsDto,
} from './dto/announcement.dto.js';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  JwtAuthGuard,
  CurrentOrgId,
  CurrentUserId,
} from '../../../platform/authentication/index.js';
import {
  RequireOrgGuard,
  RequireOrgRoles,
  OrgRolesGuard,
} from '../../../platform/authorization/index.js';

@ApiTags('Communications & Announcements')
@Controller('announcements')
@UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard)
@ApiBearerAuth('JWT')
export class AnnouncementsController {
  constructor(
    private readonly announcementsService: AnnouncementsService,
    @InjectQueue(COMMUNICATIONS_QUEUE)
    private readonly queue: Queue<SendRentRemindersJobData>,
  ) {}

  @Post('reminders/rent/batches')
  @HttpCode(HttpStatus.ACCEPTED)
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  async queueRentReminders(
    @Body(new ZodValidationPipe(queueRentReminderSchema))
    dto: z.infer<typeof queueRentReminderSchema>,
    @CurrentOrgId() organizationId: string,
    @CurrentUserId() userId: string,
  ) {
    const { requestId, ...scope } = dto;
    const jobId = this.batchKey(organizationId, userId, requestId);
    const data = { ...scope, organizationId, userId };
    await this.queue.add('send-rent-reminders', data, {
      jobId,
      // A provider can accept a message before a worker loses its connection.
      attempts: 1,
    });
    const stored = await this.queue.getJob(jobId);
    if (!stored || JSON.stringify(stored.data) !== JSON.stringify(data))
      throw new ConflictException('This reminder batch ID is already in use');
    return { requestId };
  }

  @Get('reminders/rent/batches/:requestId')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  async rentReminderBatch(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @CurrentOrgId() organizationId: string,
    @CurrentUserId() userId: string,
  ) {
    const job = await this.queue.getJob(
      this.batchKey(organizationId, userId, requestId),
    );
    if (!job) throw new NotFoundException('Reminder batch not found');
    const state = await job.getState();
    return {
      state,
      result: state === 'completed' ? job.returnvalue : null,
    };
  }

  private batchKey(org: string, user: string, request: string) {
    return `rent-reminders-${org}-${user}-${request}`;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Create an announcement notice' })
  @ApiResponse({ status: 201, description: 'Announcement created' })
  async create(
    @Body(new ZodValidationPipe(createAnnouncementSchema))
    dto: CreateAnnouncementDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.announcementsService.create(dto, orgId, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List announcements with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated announcements' })
  async findAll(
    @Query(new ZodValidationPipe(queryAnnouncementsSchema))
    query: QueryAnnouncementsDto,
    @CurrentOrgId() orgId: string,
  ) {
    return this.announcementsService.findAll(orgId, query);
  }

  @Get('reminders/whatsapp/:residentId')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  async whatsappReminderHistory(
    @Param('residentId', ParseUUIDPipe) residentId: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.announcementsService.whatsappReminderHistory(orgId, residentId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of an announcement' })
  @ApiResponse({ status: 200, description: 'Announcement details' })
  async findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.announcementsService.findById(id, orgId);
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  @ApiOperation({
    summary:
      'Dispatch announcement via WhatsApp and Email to active residents in scope',
  })
  @ApiResponse({ status: 200, description: 'Announcement dispatched' })
  async send(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.announcementsService.send(id, orgId, userId);
  }

  @Post('reminders/rent')
  @HttpCode(HttpStatus.OK)
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  @ApiOperation({
    summary:
      'Send automated rent reminders via WhatsApp and Email to residents with pending balances',
  })
  @ApiResponse({ status: 200, description: 'Reminders dispatched' })
  async sendRentReminders(
    @Body(new ZodValidationPipe(sendRentReminderSchema))
    dto: SendRentReminderDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.announcementsService.sendRentReminders(dto, orgId, userId);
  }
}
