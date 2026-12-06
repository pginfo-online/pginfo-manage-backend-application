var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ConflictException, Injectable } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { PrismaService } from '../../../platform/database/index.js';
import { LISTING_CATEGORIES, parseObjectId } from '../domain/listings.constants.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
let ListingsModerationService = class ListingsModerationService {
    mongo;
    prisma;
    cache;
    constructor(mongo, prisma, cache) {
        this.mongo = mongo;
        this.prisma = prisma;
        this.cache = cache;
    }
    async queue(after) {
        const cursor = after !== undefined ? parseObjectId(after, 'after') : null;
        return this.mongo.wrap(async () => {
            const rows = await this.mongo
                .collection('properties')
                .find({
                status: { $in: ['submitted', 'pending', 'pending_review'] },
                category: { $in: [...LISTING_CATEGORIES] },
                ...(cursor && { _id: { $gt: cursor } }),
            }, {
                projection: {
                    title: 1,
                    category: 1,
                    description: 1,
                    'photos.url': 1,
                    city: 1,
                    area: 1,
                    status: 1,
                    'pricing.expectedPrice': 1,
                    dataQualityScore: 1,
                    createdAt: 1,
                },
            })
                .sort({ _id: 1 })
                .limit(21)
                .maxTimeMS(3000)
                .toArray();
            return {
                items: rows.slice(0, 20),
                nextCursor: rows.length > 20 ? rows[19]._id.toHexString() : null,
            };
        });
    }
    async decide(userId, id, input) {
        const targetId = parseObjectId(id, 'propertyId');
        const now = new Date();
        return this.mongo.wrap(async () => {
            const link = await this.prisma.listingIdentityLink.findUnique({
                where: { userId },
                select: { mongoUserId: true },
            });
            const result = await this.mongo
                .collection('properties')
                .updateOne({
                _id: targetId,
                status: input.expectedStatus,
                ...(link && { owner: { $ne: new ObjectId(link.mongoUserId) } }),
                category: { $in: [...LISTING_CATEGORIES] },
            }, {
                $set: {
                    status: input.decision,
                    reviewedAt: now,
                    reviewedBy: null,
                    reviewedByCentralUserId: userId,
                    updatedAt: now,
                    rejectionReason: input.decision === 'rejected' ? input.reason : null,
                    correctionComments: input.decision === 'correction_required' ? input.reason : null,
                },
                $push: {
                    statusHistory: {
                        status: input.decision,
                        changedAt: now,
                        centralUserId: userId,
                        reason: input.reason,
                    },
                },
            }, { writeConcern: { w: 'majority' } });
            if (!result.matchedCount) {
                throw new ConflictException('Review state changed. Reload the listing.');
            }
            await Promise.all([
                this.mongo.collection('propertyaudits').insertOne({
                    propertyId: targetId,
                    action: input.decision === 'correction_required'
                        ? 'correction_requested'
                        : input.decision,
                    previousStatus: input.expectedStatus,
                    newStatus: input.decision,
                    actor: null,
                    actorCentralUserId: userId,
                    actorRole: 'admin',
                    reason: input.reason,
                    createdAt: now,
                }),
                this.cache.delByPrefix('listings:'),
            ]);
            return { status: input.decision };
        });
    }
};
ListingsModerationService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ListingsMongoService,
        PrismaService,
        ListingsCacheService])
], ListingsModerationService);
export { ListingsModerationService };
//# sourceMappingURL=listings-moderation.service.js.map