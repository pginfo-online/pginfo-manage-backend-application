import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import { ListingsAccountService } from '../application/listings-account.service.js';
import {
  enquirySchema,
  legacyCredentialsSchema,
  sendLinkOtpSchema,
  submissionSchema,
  updateSubmissionSchema,
  verifyLinkOtpSchema,
  visitRequestSchema,
  type SubmissionInput,
} from './dto/listings.dto.js';

@ApiTags('Listings Account & Submissions')
@ApiBearerAuth('JWT')
@Controller('listings/account')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
export class ListingsAccountController {
  constructor(private readonly service: ListingsAccountService) {}

  @Get('status')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get current user listings profile link status' })
  status(@CurrentUserId() userId: string) {
    return this.service.status(userId);
  }

  @Put('link')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Legacy credential link (kept for backward compatibility)' })
  link(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(legacyCredentialsSchema))
    input: { identifier: string; password: string },
  ) {
    return this.service.link(userId, input);
  }

  @Put('link-by-mobile')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Passwordless 1-tap linking using central verified mobile number' })
  linkByMobile(@CurrentUserId() userId: string) {
    return this.service.linkByVerifiedMobile(userId);
  }

  @Post('link-mobile/send-otp')
  @Throttle({ default: { limit: 8, ttl: 60000 } })
  @ApiOperation({ summary: 'Send 4-digit OTP to verify mobile number for passwordless listings linking' })
  sendLinkOtp(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(sendLinkOtpSchema)) input: { mobile: string },
  ) {
    return this.service.sendLinkOtp(userId, input.mobile);
  }

  @Post('link-mobile/verify')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify OTP and link/create Mongo listings profile without password' })
  verifyLinkOtp(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(verifyLinkOtpSchema))
    input: { mobile: string; otp: string },
  ) {
    return this.service.verifyLinkOtp(userId, input.mobile, input.otp);
  }

  @Put('profile')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Enroll or link listings profile using verified mobile' })
  enroll(@CurrentUserId() userId: string) {
    return this.service.enroll(userId);
  }

  @Get('properties')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List properties submitted by the linked owner' })
  inventory(@CurrentUserId() userId: string, @Query('after') after?: string) {
    return this.service.inventory(userId, after);
  }

  @Get('properties/:id/enquiries')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List enquiries received for a property owned by the user' })
  enquiries(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Query('after') after?: string,
  ) {
    return this.service.enquiries(userId, id, after);
  }

  @Post('submissions')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit a new property listing for review' })
  submit(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(submissionSchema)) input: SubmissionInput,
  ) {
    return this.service.submit(userId, input);
  }

  @Patch('submissions/:id')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Update a draft/submitted/correction-required property listing' })
  updateSubmission(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateSubmissionSchema))
    input: Record<string, unknown>,
  ) {
    return this.service.updateSubmission(userId, id, input);
  }

  @Get('wishlist')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get saved wishlist listings' })
  wishlist(@CurrentUserId() userId: string, @Query('after') after?: string) {
    return this.service.wishlist(userId, after);
  }

  @Put('wishlist/:id')
  @ApiOperation({ summary: 'Save a listing to wishlist' })
  save(@CurrentUserId() userId: string, @Param('id') id: string) {
    return this.service.save(userId, id, 'wishlist');
  }

  @Delete('wishlist/:id')
  @ApiOperation({ summary: 'Remove a listing from wishlist' })
  remove(@CurrentUserId() userId: string, @Param('id') id: string) {
    return this.service.remove(userId, id);
  }

  @Put('enquiries/:id')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit an enquiry for an approved listing' })
  enquire(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(enquirySchema)) input: { message: string },
  ) {
    return this.service.save(userId, id, 'inquiry', input.message);
  }

  @Post('visits/:id')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Schedule a property visit' })
  scheduleVisit(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(visitRequestSchema))
    input: { scheduledDate: string; scheduledTime: string; message?: string },
  ) {
    return this.service.scheduleVisit(userId, id, input);
  }
}
