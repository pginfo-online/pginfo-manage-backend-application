var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Put, Query, UseGuards, } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { ListingsAccountService } from '../application/listings-account.service.js';
import { enquirySchema, legacyCredentialsSchema, sendLinkOtpSchema, submissionSchema, updateSubmissionSchema, verifyLinkOtpSchema, visitRequestSchema, } from './dto/listings.dto.js';
let ListingsAccountController = class ListingsAccountController {
    service;
    constructor(service) {
        this.service = service;
    }
    status(userId) {
        return this.service.status(userId);
    }
    link(userId, input) {
        return this.service.link(userId, input);
    }
    linkByMobile(userId) {
        return this.service.linkByVerifiedMobile(userId);
    }
    sendLinkOtp(userId, input) {
        return this.service.sendLinkOtp(userId, input.mobile);
    }
    verifyLinkOtp(userId, input) {
        return this.service.verifyLinkOtp(userId, input.mobile, input.otp);
    }
    enroll(userId) {
        return this.service.enroll(userId);
    }
    inventory(userId, after) {
        return this.service.inventory(userId, after);
    }
    enquiries(userId, id, after) {
        return this.service.enquiries(userId, id, after);
    }
    submit(userId, input) {
        return this.service.submit(userId, input);
    }
    updateSubmission(userId, id, input) {
        return this.service.updateSubmission(userId, id, input);
    }
    wishlist(userId, after) {
        return this.service.wishlist(userId, after);
    }
    save(userId, id) {
        return this.service.save(userId, id, 'wishlist');
    }
    remove(userId, id) {
        return this.service.remove(userId, id);
    }
    enquire(userId, id, input) {
        return this.service.save(userId, id, 'inquiry', input.message);
    }
    scheduleVisit(userId, id, input) {
        return this.service.scheduleVisit(userId, id, input);
    }
};
__decorate([
    Get('status'),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'Get current user listings profile link status' }),
    __param(0, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "status", null);
__decorate([
    Put('link'),
    Throttle({ default: { limit: 5, ttl: 60000 } }),
    ApiOperation({ summary: 'Legacy credential link (kept for backward compatibility)' }),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(legacyCredentialsSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "link", null);
__decorate([
    Put('link-by-mobile'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Passwordless 1-tap linking using central verified mobile number' }),
    __param(0, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "linkByMobile", null);
__decorate([
    Post('link-mobile/send-otp'),
    Throttle({ default: { limit: 8, ttl: 60000 } }),
    ApiOperation({ summary: 'Send 4-digit OTP to verify mobile number for passwordless listings linking' }),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(sendLinkOtpSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "sendLinkOtp", null);
__decorate([
    Post('link-mobile/verify'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Verify OTP and link/create Mongo listings profile without password' }),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(verifyLinkOtpSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "verifyLinkOtp", null);
__decorate([
    Put('profile'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Enroll or link listings profile using verified mobile' }),
    __param(0, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "enroll", null);
__decorate([
    Get('properties'),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'List properties submitted by the linked owner' }),
    __param(0, CurrentUserId()),
    __param(1, Query('after')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "inventory", null);
__decorate([
    Get('properties/:id/enquiries'),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'List enquiries received for a property owned by the user' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Query('after')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "enquiries", null);
__decorate([
    Post('submissions'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Submit a new property listing for review' }),
    __param(0, CurrentUserId()),
    __param(1, Body(new ZodValidationPipe(submissionSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "submit", null);
__decorate([
    Patch('submissions/:id'),
    Throttle({ default: { limit: 15, ttl: 60000 } }),
    ApiOperation({ summary: 'Update a draft/submitted/correction-required property listing' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(updateSubmissionSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "updateSubmission", null);
__decorate([
    Get('wishlist'),
    Header('Cache-Control', 'private, no-store'),
    ApiOperation({ summary: 'Get saved wishlist listings' }),
    __param(0, CurrentUserId()),
    __param(1, Query('after')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "wishlist", null);
__decorate([
    Put('wishlist/:id'),
    ApiOperation({ summary: 'Save a listing to wishlist' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "save", null);
__decorate([
    Delete('wishlist/:id'),
    ApiOperation({ summary: 'Remove a listing from wishlist' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "remove", null);
__decorate([
    Put('enquiries/:id'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Submit an enquiry for an approved listing' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(enquirySchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "enquire", null);
__decorate([
    Post('visits/:id'),
    Throttle({ default: { limit: 10, ttl: 60000 } }),
    ApiOperation({ summary: 'Schedule a property visit' }),
    __param(0, CurrentUserId()),
    __param(1, Param('id')),
    __param(2, Body(new ZodValidationPipe(visitRequestSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ListingsAccountController.prototype, "scheduleVisit", null);
ListingsAccountController = __decorate([
    ApiTags('Listings Account & Submissions'),
    ApiBearerAuth('JWT'),
    Controller('listings/account'),
    UseGuards(JwtAuthGuard, ThrottlerGuard),
    __metadata("design:paramtypes", [ListingsAccountService])
], ListingsAccountController);
export { ListingsAccountController };
//# sourceMappingURL=listings-account.controller.js.map