var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, Injectable, NotFoundException, ForbiddenException, } from '@nestjs/common';
import { ObjectId, MongoServerError, } from 'mongodb';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { LISTING_CATEGORIES, normalizeAmenities, computeDataQualityScore, parseObjectId, slugify, } from '../domain/listings.constants.js';
import { changes, } from './catalogue.schema.js';
import { collections, listingFields } from './catalogue.read.js';
const stale = () => new ConflictException('Record changed or unavailable. Reload before continuing.');
const reviewable = [
    'submitted',
    'pending',
    'pending_review',
    'correction_required',
    'rejected',
];
const propertyScope = {
    category: { $in: [...LISTING_CATEGORIES] },
    status: { $ne: 'deleted' },
};
async function getProperty({ db, session }, id, version) {
    const p = await db.collection('properties').findOne({
        _id: parseObjectId(id),
        updatedAt: new Date(version),
        ...propertyScope,
    }, { session, projection: listingFields });
    if (!p)
        throw stale();
    return p;
}
async function preventSelfReview({ db, session, actor }, owner) {
    if (await db
        .collection('users')
        .findOne({ _id: owner, centralUserId: actor }, { session, projection: { _id: 1 } }))
        throw new ForbiddenException('Another moderator must review your listing');
}
async function prepare({ db, session }, input, original) {
    const patch = { ...input };
    for (const [key, category] of Object.entries({
        pgDetails: 'pg',
        residentialDetails: 'residential_rental',
        commercialDetails: 'commercial',
    })) {
        if (!patch[key])
            continue;
        if (original.category !== category)
            throw new BadRequestException('Incorrect property details');
        patch[key] = { ...original[key], ...patch[key] };
    }
    if (input.pricing)
        patch.pricing = { ...original.pricing, ...input.pricing };
    if (input.pgDetails?.roomConfigs) {
        const rooms = input.pgDetails.roomConfigs.map((r) => {
            const prior = original.pgDetails?.roomConfigs?.find((v) => String(v._id) === r._id);
            return {
                ...prior,
                ...r,
                _id: prior?._id ?? new ObjectId(),
                monthlyRent: r.rent,
            };
        });
        patch.pgDetails.roomConfigs = rooms;
        patch.pricing = {
            ...original.pricing,
            ...patch.pricing,
            expectedPrice: Math.min(...rooms.map((r) => r.rent)),
        };
    }
    if (input.pgDetails?.food !== undefined ||
        input.pgDetails?.foodIncluded !== undefined) {
        const pg = patch.pgDetails;
        pg.foodInfo = {
            ...pg.foodInfo,
            provided: !!pg.foodIncluded || pg.food !== 'none',
            type: pg.food === 'none' ? 'veg' : pg.food,
            includedInRent: !!pg.foodIncluded,
        };
    }
    if (input.cityId || input.areaId) {
        const cityId = parseObjectId(input.cityId ?? String(original.cityId)), areaId = parseObjectId(input.areaId ?? String(original.areaId));
        const city = await db
            .collection('cities')
            .findOne({ _id: cityId, isActive: true }, { session });
        const area = await db
            .collection('areas')
            .findOne({ _id: areaId, city: cityId, isActive: true }, { session });
        if (!city || !area)
            throw new BadRequestException('Select an active city and matching area');
        Object.assign(patch, {
            cityId,
            areaId,
            city: city.name,
            state: city.state,
            area: area.name,
        });
    }
    if (input.latitude !== undefined || input.longitude !== undefined) {
        const latitude = input.latitude ?? original.latitude, longitude = input.longitude ?? original.longitude;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude))
            throw new BadRequestException('Provide both coordinates');
        patch.location = { type: 'Point', coordinates: [longitude, latitude] };
    }
    if (input.photos)
        patch.photos = input.photos.map((p, i) => ({
            ...p,
            _id: original.photos?.find((v) => v.url === p.url)?._id ??
                new ObjectId(),
            order: i,
            isMain: i === 0,
        }));
    if (input.amenities)
        patch.amenities = normalizeAmenities(input.amenities);
    if (input.address)
        patch.fullAddress = input.address;
    if (input.title && original.name)
        patch.name = input.title;
    if (!Object.keys(patch).length)
        throw new BadRequestException('Make at least one change');
    if (!original._id ||
        input.photos ||
        input.amenities ||
        input.description !== undefined ||
        patch.location) {
        const next = { ...original, ...patch };
        patch.dataQualityScore = computeDataQualityScore({
            description: next.description,
            photosCount: next.photos?.length ?? 0,
            amenitiesCount: next.amenities?.length ?? 0,
            hasCoordinates: Number.isFinite(next.latitude) && Number.isFinite(next.longitude),
            hasRoomOrSpecDetails: !!(next.pgDetails?.roomConfigs?.length ||
                next.residentialDetails ||
                next.commercialDetails),
        });
    }
    return patch;
}
let CatalogueWrite = class CatalogueWrite {
    mongo;
    cache;
    constructor(mongo, cache) {
        this.mongo = mongo;
        this.cache = cache;
    }
    async run(actor, work) {
        const result = await this.mongo.wrap(async () => {
            try {
                return await this.mongo.withTransaction(async (session, db) => {
                    const now = new Date();
                    const event = await work({ session, db, actor, now });
                    await db.collection('propertyaudits').insertOne({
                        ...event,
                        actorCentralUserId: actor,
                        actorRole: 'admin',
                        createdAt: now,
                    }, { session });
                    return event;
                });
            }
            catch (e) {
                if (e instanceof MongoServerError && e.code === 11000)
                    throw new ConflictException('A record with this name already exists');
                throw e;
            }
        });
        await this.cache.delByPrefix('listings:');
        return result;
    }
    create(actor, input) {
        return this.run(actor, async (ctx) => {
            const { db, session, now } = ctx;
            const { owner: ownerId, category, purpose, ...values } = input;
            const owner = parseObjectId(ownerId);
            const account = await db.collection('users').findOne({
                _id: owner,
                isActive: true,
                $or: [
                    { role: { $in: ['owner', 'property_manager', 'admin'] } },
                    { roles: 'owner' },
                ],
            }, { session, projection: { _id: 1 } });
            if (!account)
                throw new BadRequestException('Choose an active listings owner or manager');
            const _id = new ObjectId();
            const fields = await prepare(ctx, values, { category });
            await db.collection('properties').insertOne({
                _id,
                owner,
                category,
                purpose,
                ...fields,
                slug: slugify(input.title) + '-' + _id,
                country: 'India',
                listedBy: 'owner',
                status: 'approved',
                isVerified: false,
                isFeatured: false,
                views: 0,
                inquiries: 0,
                wishlistCount: 0,
                createdAt: now,
                updatedAt: now,
                reviewedAt: now,
                reviewedByCentralUserId: actor,
                statusHistory: [
                    {
                        status: 'approved',
                        changedAt: now,
                        centralUserId: actor,
                        reason: 'Published by admin',
                    },
                ],
            }, { session });
            return {
                propertyId: _id,
                action: 'admin_created',
                newStatus: 'approved',
            };
        });
    }
    edit(actor, id, input) {
        return this.run(actor, async (ctx) => {
            const { db, session, now } = ctx;
            const p = await getProperty(ctx, id, input.version);
            if (input.mode === 'resubmit' &&
                (!input.requestId || !input.requestVersion))
                throw new BadRequestException('Request and revision required');
            const patch = await prepare(ctx, input.changes, p);
            if (input.mode === 'save') {
                await db
                    .collection('properties')
                    .updateOne({ _id: p._id }, { $set: { ...patch, updatedAt: now } }, { session });
                return {
                    propertyId: p._id,
                    action: 'admin_edited',
                    fields: Object.keys(patch),
                };
            }
            if (p.status !== 'approved')
                throw new ConflictException('Only published listings accept requests');
            const requests = db.collection(collections.requests);
            const values = {
                property: p._id,
                owner: p.owner,
                category: p.category,
                originalSnapshot: p,
                proposedChanges: input.changes,
                status: 'pending',
                submittedAt: now,
                updatedAt: now,
                submittedByCentralUserId: actor,
            };
            const log = { byCentralUserId: actor, at: now, action: input.mode };
            if (input.mode === 'resubmit') {
                const _id = parseObjectId(input.requestId ?? '');
                const res = await requests.updateOne({
                    _id,
                    property: p._id,
                    owner: p.owner,
                    status: 'correction_required',
                    updatedAt: new Date(input.requestVersion ?? ''),
                }, { $set: values, $push: { auditLog: log } }, { session });
                if (!res.matchedCount)
                    throw stale();
                return { propertyId: p._id, requestId: _id, action: 'resubmitted' };
            }
            const { insertedId } = await requests.insertOne({ ...values, createdAt: now, auditLog: [log] }, { session });
            return {
                propertyId: p._id,
                requestId: insertedId,
                action: 'update_requested',
            };
        });
    }
    moderate(actor, id, { version, action, reason }) {
        return this.run(actor, async (ctx) => {
            const { db, session, now } = ctx;
            const p = await getProperty(ctx, id, version);
            const verification = action === 'verify' || action === 'unverify';
            if (action !== 'delete') {
                await preventSelfReview(ctx, p.owner);
                if (verification
                    ? p.status !== 'approved' ||
                        Boolean(p.isVerified) === (action === 'verify')
                    : !reviewable.includes(p.status) || p.status === action)
                    throw stale();
            }
            const status = verification
                ? p.status
                : action === 'delete'
                    ? 'deleted'
                    : action;
            const fields = verification
                ? {
                    isVerified: action === 'verify',
                    verifiedAt: action === 'verify' ? now : null,
                    verifiedByCentralUserId: actor,
                }
                : {
                    reviewedAt: now,
                    reviewedByCentralUserId: actor,
                    rejectionReason: action === 'rejected' ? reason : null,
                    correctionComments: action === 'correction_required' ? reason : null,
                    ...(action === 'delete' && {
                        deletedAt: now,
                        deletedByCentralUserId: actor,
                    }),
                };
            await db.collection('properties').updateOne({ _id: p._id }, {
                $set: { ...fields, status, updatedAt: now },
                $push: {
                    statusHistory: {
                        status,
                        action,
                        changedAt: now,
                        centralUserId: actor,
                        reason,
                    },
                },
            }, { session });
            return {
                propertyId: p._id,
                action,
                previousStatus: p.status,
                newStatus: status,
                reason,
            };
        });
    }
    review(actor, id, { version, action, reason }) {
        return this.run(actor, async (ctx) => {
            if (!['approved', 'rejected', 'correction_required'].includes(action))
                throw new BadRequestException('Invalid request decision');
            const { db, session, now } = ctx;
            const requests = db.collection(collections.requests);
            const r = await requests.findOne({
                _id: parseObjectId(id),
                category: { $in: [...LISTING_CATEGORIES] },
                updatedAt: new Date(version),
                status: {
                    $in: action === 'rejected'
                        ? ['pending', 'correction_required']
                        : ['pending'],
                },
            }, { session });
            if (!r ||
                !(r.property instanceof ObjectId) ||
                !(r.owner instanceof ObjectId))
                throw stale();
            if (action === 'approved') {
                await preventSelfReview(ctx, r.owner);
                if (r.submittedByCentralUserId === actor)
                    throw new ForbiddenException('Another moderator must approve this request');
                const p = await db.collection('properties').findOne({
                    _id: r.property,
                    owner: r.owner,
                    category: r.category,
                    status: 'approved',
                    updatedAt: r.originalSnapshot?.updatedAt,
                }, { session });
                if (!p || !(r.originalSnapshot?.updatedAt instanceof Date))
                    throw stale();
                const parsed = changes.safeParse(JSON.parse(JSON.stringify(r.proposedChanges ?? {})));
                if (!parsed.success)
                    throw new ConflictException('Invalid proposed changes. Request corrections.');
                const patch = await prepare(ctx, parsed.data, p);
                await db
                    .collection('properties')
                    .updateOne({ _id: p._id }, { $set: { ...patch, updatedAt: now } }, { session });
            }
            await requests.updateOne({ _id: r._id }, {
                $set: {
                    status: action,
                    adminComment: reason,
                    reviewedAt: now,
                    reviewedByCentralUserId: actor,
                    updatedAt: now,
                },
                $push: {
                    auditLog: {
                        action,
                        byCentralUserId: actor,
                        at: now,
                        comment: reason,
                    },
                },
            }, { session });
            return {
                propertyId: r.property,
                requestId: r._id,
                action: 'update_' + action,
                reason,
            };
        });
    }
    location(actor, kind, id, input) {
        return this.run(actor, async ({ db, session, now }) => {
            const city = kind === 'cities', table = db.collection(kind), _id = id ? parseObjectId(id) : new ObjectId();
            const old = id
                ? await table.findOne({ _id, updatedAt: new Date(input.version ?? '') }, { session })
                : null;
            if (id && !old)
                throw stale();
            if (!('name' in input)) {
                if (!old)
                    throw new NotFoundException();
                if ((await db
                    .collection('properties')
                    .findOne({ [city ? 'cityId' : 'areaId']: _id }, { session, projection: { _id: 1 } })) ||
                    (city &&
                        (await db
                            .collection('areas')
                            .findOne({ city: _id }, { session, projection: { _id: 1 } }))))
                    throw new ConflictException('This location is in use. Deactivate it instead.');
                await table.deleteOne({ _id }, { session });
                return { locationId: _id, action: kind + '_deleted' };
            }
            const { name, isActive, order, image } = input;
            const fields = {
                name,
                isActive,
                order,
                image,
                slug: old?.name === name ? old.slug : slugify(name),
                updatedAt: now,
            };
            if (city) {
                if (!input.state)
                    throw new BadRequestException('State required');
                Object.assign(fields, { country: 'India', state: input.state });
            }
            else {
                const parent = await db
                    .collection('cities')
                    .findOne({ _id: parseObjectId(input.city ?? '') }, { session });
                if (!parent || (old && !parent._id.equals(old.city)))
                    throw new BadRequestException('Invalid parent city');
                Object.assign(fields, { city: parent._id, cityName: parent.name });
            }
            if (old) {
                await table.updateOne({ _id }, { $set: fields }, { session });
                if (old.name !== name || (city && old.state !== fields.state)) {
                    if (city)
                        await db
                            .collection('areas')
                            .updateMany({ city: _id }, { $set: { cityName: name, updatedAt: now } }, { session });
                    await db.collection('properties').updateMany({ [city ? 'cityId' : 'areaId']: _id }, {
                        $set: {
                            ...(city
                                ? { city: name, state: fields.state }
                                : { area: name }),
                            updatedAt: now,
                        },
                    }, { session });
                }
            }
            else
                await table.insertOne({ _id, ...fields, createdAt: now }, { session });
            return { locationId: _id, action: kind + (old ? '_edited' : '_created') };
        });
    }
};
CatalogueWrite = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ListingsMongoService,
        ListingsCacheService])
], CatalogueWrite);
export { CatalogueWrite };
//# sourceMappingURL=catalogue.write.js.map