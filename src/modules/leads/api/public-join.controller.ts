import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { LeadsService } from '../application/leads.service.js';
import { publicJoinSchema, type PublicJoinDto } from './dto/lead.dto.js';

@ApiTags('Public Tenant QR Onboarding')
@Controller('public/join')
@UseGuards(ThrottlerGuard)
export class PublicJoinController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get(':propertyId')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Load public property & optional room details for QR onboarding' })
  @ApiResponse({ status: 200, description: 'Public onboarding property summary' })
  async getJoinContext(
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Query('roomId') roomId?: string,
  ) {
    const validRoomId =
      roomId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId)
        ? roomId
        : undefined;
    return this.leadsService.getPublicJoinContext(propertyId, validRoomId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit tenant self-onboarding form via scanned property QR' })
  @ApiResponse({ status: 201, description: 'Tenant joining details submitted' })
  async submitJoin(
    @Body(new ZodValidationPipe(publicJoinSchema)) dto: PublicJoinDto,
  ) {
    return this.leadsService.submitPublicJoin(dto);
  }
}
