import { ListingsModerationService } from '../application/listings-moderation.service.js';
export declare class ListingsModerationController {
    private readonly service;
    constructor(service: ListingsModerationService);
    queue(after?: string): Promise<{
        items: import("mongodb").WithId<import("mongodb").Document>[];
        nextCursor: string | null;
    }>;
    decide(userId: string, id: string, input: {
        expectedStatus: string;
        decision: string;
        reason: string;
    }): Promise<{
        status: string;
    }>;
}
