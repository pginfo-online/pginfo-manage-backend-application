import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../../admin/authorization/admin-authorization.js';
import { ListingsModerationService } from '../application/listings-moderation.service.js';
import { moderationReviewSchema } from './dto/listings.dto.js';

@ApiTags('Listings Moderation')
@ApiBearerAuth('JWT')
@Controller('listings/moderation')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@RequirePlatformPermissions('listings.moderate')
export class ListingsModerationController {
  constructor(private readonly service: ListingsModerationService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List pending/submitted property listings awaiting moderation' })
  queue(@Query('after') after?: string) {
    return this.service.queue(after);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Approve, reject, request correction, or suspend a listing' })
  decide(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(moderationReviewSchema))
    input: { expectedStatus: string; decision: string; reason: string },
  ) {
    return this.service.decide(userId, id, input);
  }
}
