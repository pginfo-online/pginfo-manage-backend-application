import { ConfigService } from '@nestjs/config';
import type { Redis } from 'ioredis';
import type { EnvConfig } from '../../../config/index.js';
import { PrismaService } from '../../../platform/database/index.js';
import { SmsOtpService } from '../../identity/infrastructure/sms-otp.service.js';
import type { SubmissionInput } from '../api/dto/listings.dto.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
export declare class ListingsAccountService {
    private readonly prisma;
    private readonly mongo;
    private readonly cache;
    private readonly maps;
    private readonly smsOtp;
    private readonly config;
    private readonly redis;
    private static readonly OTP_TTL_SECONDS;
    private static readonly OTP_COOLDOWN_SECONDS;
    private static readonly OTP_MAX_ATTEMPTS;
    constructor(prisma: PrismaService, mongo: ListingsMongoService, cache: ListingsCacheService, maps: GoogleMapsService, smsOtp: SmsOtpService, config: ConfigService<EnvConfig, true>, redis: Redis);
    private hashOtp;
    private safeEqualHex;
    status(userId: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
        name: string;
        centralMobile: string | null;
        centralMobileVerified: boolean;
        hasExistingListingsAccount: boolean;
    } | {
        linked: boolean;
        mongoUserId: null;
        phone: null;
        name: string;
        centralMobile: string | null;
        centralMobileVerified: boolean;
        hasExistingListingsAccount: boolean;
    }>;
    link(userId: string, input: {
        identifier: string;
        password: string;
    }): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    }>;
    linkByVerifiedMobile(userId: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    } | {
        linked: boolean;
        mongoUserId: string;
    }>;
    enroll(userId: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    } | {
        linked: boolean;
        mongoUserId: string;
    }>;
    sendLinkOtp(userId: string, rawMobile: string): Promise<{
        success: boolean;
        mobile: string;
        maskedMobile: string;
        expiresInSeconds: number;
        resendAfterSeconds: number;
    }>;
    verifyLinkOtp(userId: string, rawMobile: string, otpInput: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    }>;
    private findOrCreateMongoUserAndLink;
    private persistLink;
    private resolveOwnerOrTenant;
    save(userId: string, id: string, type: 'wishlist' | 'inquiry', message?: string): Promise<{
        saved: boolean;
    }>;
    submit(userId: string, input: SubmissionInput): Promise<{
        id: string;
        status: any;
        dataQualityScore?: undefined;
    } | {
        id: string;
        status: "draft" | "submitted";
        dataQualityScore: number;
    }>;
    updateSubmission(userId: string, id: string, input: Record<string, unknown>): Promise<{
        id: string;
        status: string;
    }>;
    inventory(userId: string, after?: string): Promise<{
        items: {
            _id: string;
            id: string;
            title: any;
            category: any;
            status: any;
            city: any;
            area: any;
            expectedPrice: any;
            thumbnailUrl: string | null;
            views: number;
            inquiries: number;
            correctionComments: any;
            rejectionReason: any;
            createdAt: any;
        }[];
        nextCursor: string | null;
    }>;
    enquiries(userId: string, id: string, after?: string): Promise<{
        items: import("mongodb").Document[];
        nextCursor: string | null;
    }>;
    remove(userId: string, id: string): Promise<{
        saved: boolean;
    }>;
    wishlist(userId: string, after?: string): Promise<{
        items: {
            photos: {
                url: string;
                thumbnailUrl: string;
            }[];
        }[];
        nextCursor: string | null;
    }>;
    scheduleVisit(userId: string, propertyIdRaw: string, input: {
        scheduledDate: string;
        scheduledTime: string;
        message?: string;
    }): Promise<{
        id: string;
        status: string;
    }>;
}
