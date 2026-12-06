import { type Document } from 'mongodb';
import { PrismaService } from '../../../platform/database/index.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
export declare class ListingsModerationService {
    private readonly mongo;
    private readonly prisma;
    private readonly cache;
    constructor(mongo: ListingsMongoService, prisma: PrismaService, cache: ListingsCacheService);
    queue(after?: string): Promise<{
        items: import("mongodb").WithId<Document>[];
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
