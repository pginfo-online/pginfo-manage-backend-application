import { ConflictException, Injectable } from '@nestjs/common';
import { ObjectId, type Document } from 'mongodb';
import { PrismaService } from '../../../platform/database/index.js';
import { LISTING_CATEGORIES, parseObjectId } from '../domain/listings.constants.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';

@Injectable()
export class ListingsModerationService {
  constructor(
    private readonly mongo: ListingsMongoService,
    private readonly prisma: PrismaService,
    private readonly cache: ListingsCacheService,
  ) {}

  async queue(after?: string) {
    const cursor = after !== undefined ? parseObjectId(after, 'after') : null;
    return this.mongo.wrap(async () => {
      const rows = await this.mongo
        .collection('properties')
        .find(
          {
            status: { $in: ['submitted', 'pending', 'pending_review'] },
            category: { $in: [...LISTING_CATEGORIES] },
            ...(cursor && { _id: { $gt: cursor } }),
          },
          {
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
          },
        )
        .sort({ _id: 1 })
        .limit(21)
        .maxTimeMS(3000)
        .toArray();
      return {
        items: rows.slice(0, 20),
        nextCursor: rows.length > 20 ? rows[19]!._id.toHexString() : null,
      };
    });
  }

  async decide(
    userId: string,
    id: string,
    input: { expectedStatus: string; decision: string; reason: string },
  ) {
    const targetId = parseObjectId(id, 'propertyId');
    const now = new Date();
    return this.mongo.wrap(async () => {
      const link = await this.prisma.listingIdentityLink.findUnique({
        where: { userId },
        select: { mongoUserId: true },
      });

      const result = await this.mongo
        .collection<{
          statusHistory: Document[];
          category: string;
          owner: ObjectId;
          status: string;
        }>('properties')
        .updateOne(
          {
            _id: targetId,
            status: input.expectedStatus,
            ...(link && { owner: { $ne: new ObjectId(link.mongoUserId) } }),
            category: { $in: [...LISTING_CATEGORIES] },
          },
          {
            $set: {
              status: input.decision,
              reviewedAt: now,
              reviewedBy: null,
              reviewedByCentralUserId: userId,
              updatedAt: now,
              rejectionReason:
                input.decision === 'rejected' ? input.reason : null,
              correctionComments:
                input.decision === 'correction_required' ? input.reason : null,
            },
            $push: {
              statusHistory: {
                status: input.decision,
                changedAt: now,
                centralUserId: userId,
                reason: input.reason,
              },
            },
          },
          { writeConcern: { w: 'majority' } },
        );

      if (!result.matchedCount) {
        throw new ConflictException(
          'Review state changed. Reload the listing.',
        );
      }

      await Promise.all([
        this.mongo.collection('propertyaudits').insertOne({
          propertyId: targetId,
          action:
            input.decision === 'correction_required'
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
}
