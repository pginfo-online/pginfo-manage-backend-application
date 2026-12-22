import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  publicListingEnquirySchema,
  type PublicListingEnquiryDto,
} from './dto/property.dto.js';
import { PropertyOpsExtrasService } from '../application/property-ops-extras.service.js';

@ApiTags('Public Property Listings')
@Controller('public/listings')
@UseGuards(ThrottlerGuard)
export class PublicListingsController {
  constructor(private readonly extras: PropertyOpsExtrasService) {}

  @Get(':slug')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Fetch sanitized public listing microsite by slug' })
  getBySlug(@Param('slug') slug: string) {
    return this.extras.getPublicListingBySlug(slug);
  }

  @Post(':slug/enquire')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit tour request or enquiry for a public listing' })
  submitEnquiry(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(publicListingEnquirySchema))
    dto: PublicListingEnquiryDto,
  ) {
    return this.extras.submitPublicListingEnquiry(slug, dto);
  }
}
