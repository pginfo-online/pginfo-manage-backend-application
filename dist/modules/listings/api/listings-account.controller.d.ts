import { ListingsAccountService } from '../application/listings-account.service.js';
import { type SubmissionInput } from './dto/listings.dto.js';
export declare class ListingsAccountController {
    private readonly service;
    constructor(service: ListingsAccountService);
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
    linkByMobile(userId: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    } | {
        linked: boolean;
        mongoUserId: string;
    }>;
    sendLinkOtp(userId: string, input: {
        mobile: string;
    }): Promise<{
        success: boolean;
        mobile: string;
        maskedMobile: string;
        expiresInSeconds: number;
        resendAfterSeconds: number;
    }>;
    verifyLinkOtp(userId: string, input: {
        mobile: string;
        otp: string;
    }): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    }>;
    enroll(userId: string): Promise<{
        linked: boolean;
        mongoUserId: string;
        phone: string | null;
    } | {
        linked: boolean;
        mongoUserId: string;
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
    wishlist(userId: string, after?: string): Promise<{
        items: {
            photos: {
                url: string;
                thumbnailUrl: string;
            }[];
        }[];
        nextCursor: string | null;
    }>;
    save(userId: string, id: string): Promise<{
        saved: boolean;
    }>;
    remove(userId: string, id: string): Promise<{
        saved: boolean;
    }>;
    enquire(userId: string, id: string, input: {
        message: string;
    }): Promise<{
        saved: boolean;
    }>;
    scheduleVisit(userId: string, id: string, input: {
        scheduledDate: string;
        scheduledTime: string;
        message?: string;
    }): Promise<{
        id: string;
        status: string;
    }>;
}
