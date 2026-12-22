import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentOrgId,
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  OrgRolesGuard,
  RequireOrgGuard,
  RequireOrgRoles,
} from '../../../platform/authorization/index.js';
import {
  bulkCleanSchema,
  foodSettingsSchema,
  listingsOverviewQuerySchema,
  occupancyTimelineQuerySchema,
  savePropertyListingSchema,
  timelineQuerySchema,
  updateCleaningLogSchema,
  type BulkCleanDto,
  type FoodSettingsDto,
  type ListingsOverviewQueryDto,
  type OccupancyTimelineQueryDto,
  type SavePropertyListingDto,
  type TimelineQueryDto,
  type UpdateCleaningLogDto,
} from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';

@ApiTags('Properties — Extended Operations')
@Controller('properties')
@UseGuards(JwtAuthGuard, RequireOrgGuard, OrgRolesGuard)
@ApiBearerAuth('JWT')
export class PropertyExtrasController {
  constructor(private readonly extras: PropertyOpsExtrasService) {}

  @Get('listings-overview')
  @ApiOperation({ summary: 'Listings KPI overview and property listing cards' })
  getListingsOverview(
    @CurrentOrgId() orgId: string,
    @Query(new ZodValidationPipe(listingsOverviewQuerySchema))
    query: ListingsOverviewQueryDto,
  ) {
    return this.extras.getListingsOverview(orgId, query);
  }

  @Get(':propertyId/occupancy-timeline')
  @ApiOperation({ summary: 'Gantt occupancy calendar timeline for a property' })
  getOccupancyTimeline(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @CurrentOrgId() orgId: string,
    @Query(new ZodValidationPipe(occupancyTimelineQuerySchema))
    query: OccupancyTimelineQueryDto,
  ) {
    return this.extras.getOccupancyTimeline(propertyId, orgId, query);
  }

  @Get(':propertyId/timeline')
  @ApiOperation({ summary: 'Unified activity timeline for a property' })
  getTimeline(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @CurrentOrgId() orgId: string,
    @Query(new ZodValidationPipe(timelineQuerySchema)) query: TimelineQueryDto,
  ) {
    return this.extras.getTimeline(propertyId, orgId, query);
  }

  @Get(':propertyId/food-settings')
  @ApiOperation({ summary: 'Get food & mess settings and meal timings' })
  getFoodSettings(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.extras.getFoodSettings(propertyId, orgId);
  }

  @Put(':propertyId/food-settings')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Update food & mess settings and meal timings' })
  saveFoodSettings(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body(new ZodValidationPipe(foodSettingsSchema)) dto: FoodSettingsDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.extras.saveFoodSettings(propertyId, orgId, userId, dto);
  }

  @Get(':propertyId/cleaning-checklist')
  @ApiOperation({ summary: 'List room-by-room cleaning checklist status' })
  getCleaningChecklist(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @CurrentOrgId() orgId: string,
    @Query('floor') floor?: string,
    @Query('status') status?: string,
  ) {
    return this.extras.getCleaningChecklist(propertyId, orgId, { floor, status });
  }

  @Put(':propertyId/cleaning-checklist/:roomId')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER', 'STAFF')
  @ApiOperation({ summary: 'Update cleaning status for a room' })
  updateCleaningLog(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Param('roomId', new ParseUUIDPipe()) roomId: string,
    @Body(new ZodValidationPipe(updateCleaningLogSchema))
    dto: UpdateCleaningLogDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.extras.updateCleaningLog(
      propertyId,
      roomId,
      orgId,
      userId,
      dto,
    );
  }

  @Post(':propertyId/cleaning-checklist/bulk-clean')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER', 'STAFF')
  @ApiOperation({ summary: 'Mark all rooms on a floor (or property) as clean' })
  bulkMarkClean(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body(new ZodValidationPipe(bulkCleanSchema)) dto: BulkCleanDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.extras.bulkMarkClean(propertyId, orgId, userId, dto);
  }

  @Get(':propertyId/listing')
  @ApiOperation({ summary: 'Get property website listing editor payload' })
  getPropertyListing(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @CurrentOrgId() orgId: string,
  ) {
    return this.extras.getPropertyListing(propertyId, orgId);
  }

  @Put(':propertyId/listing')
  @RequireOrgRoles('OWNER', 'ADMIN', 'MANAGER')
  @ApiOperation({ summary: 'Save and publish/unpublish property website' })
  savePropertyListing(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body(new ZodValidationPipe(savePropertyListingSchema))
    dto: SavePropertyListingDto,
    @CurrentOrgId() orgId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.extras.savePropertyListing(propertyId, orgId, userId, dto);
  }
}
