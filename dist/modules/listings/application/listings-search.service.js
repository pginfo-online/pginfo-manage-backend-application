var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { cloudinaryThumbnailUrl, escapeRegex, expandAmenityFilterValues, LISTING_CATEGORIES, normalizeAmenities, parseObjectId, } from '../domain/listings.constants.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
let ListingsSearchService = class ListingsSearchService {
    mongo;
    cache;
    maps;
    constructor(mongo, cache, maps) {
        this.mongo = mongo;
        this.cache = cache;
        this.maps = maps;
    }
    buildMatchFilter(query) {
        const filter = { status: 'approved' };
        if (query.category && query.category !== 'all') {
            filter['category'] = query.category;
        }
        else {
            filter['category'] = { $in: [...LISTING_CATEGORIES] };
        }
        if (query.purpose && query.purpose !== 'all') {
            filter['purpose'] = query.purpose;
        }
        if (query.cityId) {
            filter['cityId'] = parseObjectId(query.cityId, 'cityId');
        }
        else if (query.city) {
            filter['city'] = {
                $regex: `^${escapeRegex(query.city.trim())}$`,
                $options: 'i',
            };
        }
        if (query.areaId) {
            filter['areaId'] = parseObjectId(query.areaId, 'areaId');
        }
        else if (query.areaIds) {
            const ids = query.areaIds
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 15)
                .map((id) => parseObjectId(id, 'areaId'));
            if (ids.length > 0)
                filter['areaId'] = { $in: ids };
        }
        else if (query.area) {
            filter['area'] = { $regex: escapeRegex(query.area.trim()), $options: 'i' };
        }
        const pgSubtypeRaw = query.pgSubtype ?? query.propertyType;
        if (pgSubtypeRaw) {
            const subtypes = pgSubtypeRaw
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            if (subtypes.length === 1) {
                filter['pgDetails.propertySubtype'] = {
                    $regex: `^${escapeRegex(subtypes[0])}$`,
                    $options: 'i',
                };
            }
            else if (subtypes.length > 1) {
                filter['pgDetails.propertySubtype'] = { $in: subtypes };
            }
        }
        if (query.sharingType) {
            const shareList = query.sharingType
                .split(',')
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean);
            if (shareList.length === 1) {
                filter['pgDetails.roomConfigs.shareType'] = shareList[0];
            }
            else if (shareList.length > 1) {
                filter['pgDetails.roomConfigs.shareType'] = { $in: shareList };
            }
        }
        if (query.gender && query.gender !== 'any') {
            filter['pgDetails.gender'] = { $in: [query.gender, 'any'] };
        }
        else if (query.gender === 'any') {
            filter['pgDetails.gender'] = 'any';
        }
        if (query.foodIncluded !== undefined) {
            filter['pgDetails.foodIncluded'] = query.foodIncluded;
        }
        if (query.minPrice !== undefined || query.maxPrice !== undefined) {
            const priceCond = {};
            if (query.minPrice !== undefined)
                priceCond['$gte'] = query.minPrice;
            if (query.maxPrice !== undefined)
                priceCond['$lte'] = query.maxPrice;
            filter['pricing.expectedPrice'] = priceCond;
        }
        if (query.amenities) {
            const requested = query.amenities
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 12);
            if (requested.length > 0) {
                filter['$and'] = requested.map((label) => ({
                    amenities: { $in: expandAmenityFilterValues(label) },
                }));
            }
        }
        if (query.bhk) {
            const bhks = query.bhk
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            if (bhks.length > 0) {
                filter['residentialDetails.bhk'] =
                    bhks.length === 1 ? bhks[0] : { $in: bhks };
            }
        }
        if (query.furnishingStatus) {
            filter['residentialDetails.furnishingStatus'] = query.furnishingStatus;
        }
        if (query.commercialSubtype) {
            const subs = query.commercialSubtype
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            if (subs.length > 0) {
                filter['commercialDetails.commercialSubtype'] =
                    subs.length === 1 ? subs[0] : { $in: subs };
            }
        }
        if (query.isVerified !== undefined) {
            filter['isVerified'] = query.isVerified;
        }
        if (query.q && query.q.trim().length > 0) {
            const regex = { $regex: escapeRegex(query.q.trim()), $options: 'i' };
            const textOr = [
                { title: regex },
                { area: regex },
                { city: regex },
                { address: regex },
                { landmark: regex },
            ];
            if (Array.isArray(filter['$and'])) {
                filter['$and'].push({ $or: textOr });
            }
            else {
                filter['$or'] = textOr;
            }
        }
        return filter;
    }
    buildSort(sort) {
        switch (sort) {
            case 'price_asc':
                return { 'pricing.expectedPrice': 1, _id: -1 };
            case 'price_desc':
                return { 'pricing.expectedPrice': -1, _id: -1 };
            case 'newest':
                return { createdAt: -1, _id: -1 };
            case 'relevance':
            default:
                return { isFeatured: -1, isVerified: -1, dataQualityScore: -1, _id: -1 };
        }
    }
    normalizeCard(doc, distanceMeters) {
        const pgDetails = (doc['pgDetails'] ?? {});
        const resDetails = (doc['residentialDetails'] ?? {});
        const comDetails = (doc['commercialDetails'] ?? {});
        const roomConfigs = Array.isArray(pgDetails['roomConfigs'])
            ? pgDetails['roomConfigs']
            : [];
        const rents = roomConfigs
            .map((r) => Number(r['rent'] ?? r['monthlyRent'] ?? 0))
            .filter((r) => Number.isFinite(r) && r > 0);
        const expectedPrice = Number(doc['pricing']?.['expectedPrice'] ?? 0);
        const minRent = rents.length > 0 ? Math.min(...rents) : expectedPrice;
        const maxRent = rents.length > 0 ? Math.max(...rents) : expectedPrice;
        const coords = (doc['location']?.['coordinates'] ?? []);
        const photos = Array.isArray(doc['photos'])
            ? doc['photos']
                .filter((p) => typeof p?.['url'] === 'string')
                .slice(0, 8)
                .map((p) => ({
                url: String(p['url']),
                thumbnailUrl: cloudinaryThumbnailUrl(String(p['url']), 640, 440),
                caption: p['caption'] ?? null,
                isMain: Boolean(p['isMain']),
            }))
            : [];
        const category = String(doc['category'] ?? 'pg');
        const propertyType = category === 'pg'
            ? String(pgDetails['propertySubtype'] ?? 'PG')
            : category === 'residential_rental'
                ? String(resDetails['propertySubtype'] ?? 'Flat')
                : String(comDetails['commercialSubtype'] ?? 'Commercial');
        return {
            _id: doc['_id'].toHexString(),
            id: doc['_id'].toHexString(),
            title: String(doc['title'] ?? 'Property'),
            category,
            propertyType,
            purpose: String(doc['purpose'] ?? 'rent'),
            city: String(doc['city'] ?? ''),
            cityId: doc['cityId'] instanceof ObjectId ? doc['cityId'].toHexString() : null,
            area: String(doc['area'] ?? ''),
            areaId: doc['areaId'] instanceof ObjectId ? doc['areaId'].toHexString() : null,
            address: String(doc['address'] ?? ''),
            landmark: String(doc['landmark'] ?? ''),
            coordinates: coords.length === 2 ? { lng: coords[0], lat: coords[1] } : null,
            distanceKm: typeof distanceMeters === 'number'
                ? Math.round((distanceMeters / 1000) * 10) / 10
                : null,
            pricing: {
                expectedPrice: expectedPrice > 0 ? expectedPrice : minRent,
                securityDeposit: Number(doc['pricing']?.['securityDeposit'] ??
                    roomConfigs[0]?.['depositAmount'] ??
                    0),
                bookingAmount: Number(doc['pricing']?.['bookingAmount'] ?? 0),
            },
            minRent,
            maxRent,
            gender: category === 'pg' ? String(pgDetails['gender'] ?? 'any') : null,
            shareTypes: roomConfigs
                .map((r) => String(r['shareType'] ?? ''))
                .filter(Boolean),
            roomConfigs: roomConfigs.map((r) => ({
                shareType: r['shareType'],
                rent: Number(r['rent'] ?? r['monthlyRent'] ?? 0),
                depositAmount: Number(r['depositAmount'] ?? r['deposit'] ?? 0),
                totalBeds: Number(r['totalBeds'] ?? 0),
                availableBeds: Number(r['availableBeds'] ?? 0),
                bathroomType: r['bathroomType'] ?? 'shared',
                acIncluded: Boolean(r['acIncluded']),
            })),
            foodIncluded: Boolean(pgDetails['foodIncluded']),
            food: pgDetails['food'] ?? 'none',
            amenities: normalizeAmenities(Array.isArray(doc['amenities'])
                ? doc['amenities']
                : []),
            photos,
            isVerified: Boolean(doc['isVerified']),
            isFeatured: Boolean(doc['isFeatured']),
            dataQualityScore: Number(doc['dataQualityScore'] ?? 1),
            bhk: resDetails['bhk'] ?? null,
            carpetAreaSqFt: resDetails['carpetAreaSqFt'] ?? comDetails['carpetAreaSqFt'] ?? null,
            commercialSubtype: comDetails['commercialSubtype'] ?? null,
        };
    }
    async browse(query) {
        const hasGeo = query.lat !== undefined && query.lng !== undefined;
        const limit = Math.min(40, Math.max(1, query.limit ?? 20));
        const page = Math.max(1, query.page ?? 1);
        const cacheDigest = !hasGeo && page <= 5
            ? createHash('sha256').update(JSON.stringify(query)).digest('hex').slice(0, 24)
            : null;
        const cacheKey = cacheDigest ? `listings:browse:v3:${cacheDigest}` : null;
        if (cacheKey) {
            const cached = await this.cache.getJson(cacheKey);
            if (cached)
                return cached;
        }
        return this.mongo.wrap(async () => {
            const col = this.mongo.collection('properties');
            const matchFilter = this.buildMatchFilter(query);
            const projection = {
                _id: 1,
                title: 1,
                category: 1,
                purpose: 1,
                city: 1,
                cityId: 1,
                area: 1,
                areaId: 1,
                address: 1,
                landmark: 1,
                location: 1,
                pricing: 1,
                'pgDetails.propertySubtype': 1,
                'pgDetails.gender': 1,
                'pgDetails.food': 1,
                'pgDetails.foodIncluded': 1,
                'pgDetails.roomConfigs': 1,
                'residentialDetails.propertySubtype': 1,
                'residentialDetails.bhk': 1,
                'residentialDetails.carpetAreaSqFt': 1,
                'commercialDetails.commercialSubtype': 1,
                'commercialDetails.carpetAreaSqFt': 1,
                amenities: 1,
                photos: { $slice: 8 },
                isVerified: 1,
                isFeatured: 1,
                dataQualityScore: 1,
                createdAt: 1,
            };
            const aggProjection = {
                ...projection,
                photos: { $slice: [{ $ifNull: ['$photos', []] }, 8] },
                distance: 1,
            };
            if (hasGeo) {
                const skip = (page - 1) * limit;
                const maxDistance = Math.min(50, Math.max(1, query.radiusKm ?? 10)) * 1000;
                const postSort = query.sort !== 'relevance' && query.sort !== 'distance'
                    ? { $sort: { ...this.buildSort(query.sort), distance: 1 } }
                    : { $sort: { distance: 1, _id: 1 } };
                const [result] = await col
                    .aggregate([
                    {
                        $geoNear: {
                            near: { type: 'Point', coordinates: [query.lng, query.lat] },
                            distanceField: 'distance',
                            maxDistance,
                            spherical: true,
                            query: matchFilter,
                        },
                    },
                    postSort,
                    {
                        $facet: {
                            items: [
                                { $skip: skip },
                                { $limit: limit },
                                { $project: aggProjection },
                            ],
                            totalCount: [{ $count: 'count' }],
                        },
                    },
                ], { maxTimeMS: 6000 })
                    .toArray();
                const rawItems = result?.items ?? [];
                const total = result?.totalCount?.[0]?.count ?? 0;
                const items = rawItems.map((doc) => this.normalizeCard(doc, Number(doc['distance'] ?? 0)));
                const totalPages = Math.max(1, Math.ceil(total / limit));
                return {
                    items,
                    nextCursor: null,
                    pagination: {
                        page,
                        limit,
                        total,
                        totalPages,
                        hasNext: page * limit < total,
                    },
                };
            }
            if (query.after && page === 1) {
                matchFilter['_id'] = { $lt: parseObjectId(query.after, 'after') };
                const rows = await col
                    .find(matchFilter, { projection })
                    .sort({ _id: -1 })
                    .limit(limit + 1)
                    .maxTimeMS(4000)
                    .toArray();
                const sliced = rows.slice(0, limit);
                const items = sliced.map((doc) => this.normalizeCard(doc));
                return {
                    items,
                    nextCursor: rows.length > limit ? sliced.at(-1)._id.toHexString() : null,
                    pagination: {
                        page: 1,
                        limit,
                        total: items.length,
                        totalPages: 1,
                        hasNext: rows.length > limit,
                    },
                };
            }
            const skip = (page - 1) * limit;
            const sortObj = this.buildSort(query.sort);
            const [rows, total] = await Promise.all([
                col
                    .find(matchFilter, { projection })
                    .sort(sortObj)
                    .skip(skip)
                    .limit(limit)
                    .maxTimeMS(4000)
                    .toArray(),
                col.countDocuments(matchFilter, { maxTimeMS: 4000 }),
            ]);
            const items = rows.map((doc) => this.normalizeCard(doc));
            const totalPages = Math.max(1, Math.ceil(total / limit));
            const payload = {
                items,
                nextCursor: query.sort === 'newest' && page * limit < total
                    ? items.at(-1)?.id ?? null
                    : null,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages,
                    hasNext: page * limit < total,
                },
            };
            if (cacheKey) {
                await this.cache.setJson(cacheKey, payload, 120);
            }
            return payload;
        });
    }
    async detail(id) {
        const targetId = parseObjectId(id, 'propertyId');
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const doc = await db.collection('properties').findOne({
                _id: targetId,
                status: 'approved',
                category: { $in: [...LISTING_CATEGORIES] },
            }, {
                projection: {
                    contactPhone: 0,
                    contactWhatsapp: 0,
                    contactEmail: 0,
                    documents: 0,
                    moderationNotes: 0,
                    rejectionReason: 0,
                    correctionComments: 0,
                    statusHistory: 0,
                    submissionDigest: 0,
                },
                maxTimeMS: 3000,
            });
            if (!doc)
                throw new NotFoundException('Property unavailable');
            void db
                .collection('properties')
                .updateOne({ _id: targetId }, { $inc: { views: 1 } })
                .catch(() => undefined);
            let ownerSummary = null;
            if (doc['owner'] instanceof ObjectId) {
                const ownerDoc = await db
                    .collection('users')
                    .findOne({ _id: doc['owner'], isActive: true }, { projection: { name: 1, phoneVerified: 1 }, maxTimeMS: 1500 });
                if (ownerDoc) {
                    ownerSummary = {
                        name: String(ownerDoc['name'] ?? 'Property Owner'),
                        isVerified: Boolean(ownerDoc['phoneVerified']),
                    };
                }
            }
            const card = this.normalizeCard(doc);
            const photosAll = Array.isArray(doc['photos'])
                ? doc['photos']
                    .filter((p) => typeof p?.['url'] === 'string')
                    .map((p) => ({
                    url: String(p['url']),
                    thumbnailUrl: cloudinaryThumbnailUrl(String(p['url']), 960, 640),
                    caption: p['caption'] ?? null,
                    isMain: Boolean(p['isMain']),
                }))
                : [];
            return {
                ...card,
                photos: photosAll,
                description: String(doc['description'] ?? ''),
                pgDetails: doc['pgDetails'] ?? null,
                residentialDetails: doc['residentialDetails'] ?? null,
                commercialDetails: doc['commercialDetails'] ?? null,
                nearbyPlaces: Array.isArray(doc['nearbyPlaces'])
                    ? doc['nearbyPlaces']
                    : [],
                listedBy: doc['listedBy'] ?? 'owner',
                preferredContactHours: doc['preferredContactHours'] ?? '',
                views: Number(doc['views'] ?? 0),
                ownerSummary,
            };
        });
    }
    async contact(id) {
        const targetId = parseObjectId(id, 'propertyId');
        return this.mongo.wrap(async () => {
            const doc = await this.mongo.collection('properties').findOne({
                _id: targetId,
                status: 'approved',
                category: { $in: [...LISTING_CATEGORIES] },
            }, {
                projection: {
                    _id: 0,
                    contactPhone: 1,
                    contactWhatsapp: 1,
                    preferredContactHours: 1,
                },
                maxTimeMS: 2000,
            });
            if (!doc)
                throw new NotFoundException('Property unavailable');
            return {
                phone: doc['contactPhone'] ?? null,
                whatsapp: doc['contactWhatsapp'] ?? doc['contactPhone'] ?? null,
                preferredContactHours: doc['preferredContactHours'] ?? null,
            };
        });
    }
    async suggestions(input) {
        const q = input.q.trim();
        if (q.length < 2)
            return { items: [] };
        const cacheKey = `listings:suggest:${input.cityId ?? input.city ?? 'all'}:${input.category ?? 'all'}:${q.toLowerCase()}`;
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const escaped = escapeRegex(q);
            const regex = { $regex: escaped, $options: 'i' };
            const areaFilter = {
                isActive: true,
                name: regex,
            };
            if (input.cityId) {
                areaFilter['city'] = parseObjectId(input.cityId, 'cityId');
            }
            else if (input.city) {
                areaFilter['cityName'] = {
                    $regex: `^${escapeRegex(input.city.trim())}$`,
                    $options: 'i',
                };
            }
            const cityFilter = {
                isActive: true,
                $or: [{ name: regex }, { aliases: regex }],
            };
            const propFilter = {
                status: 'approved',
                $or: [{ title: regex }, { area: regex }, { landmark: regex }],
            };
            if (input.cityId) {
                propFilter['cityId'] = parseObjectId(input.cityId, 'cityId');
            }
            else if (input.city) {
                propFilter['city'] = {
                    $regex: `^${escapeRegex(input.city.trim())}$`,
                    $options: 'i',
                };
            }
            if (input.category && input.category !== 'all') {
                propFilter['category'] = input.category;
            }
            const [areas, cities, properties, googlePlaces] = await Promise.all([
                db
                    .collection('areas')
                    .find(areaFilter, { projection: { name: 1, city: 1, cityName: 1 } })
                    .sort({ order: 1, name: 1 })
                    .limit(6)
                    .maxTimeMS(2500)
                    .toArray(),
                db
                    .collection('cities')
                    .find(cityFilter, { projection: { name: 1, state: 1 } })
                    .sort({ order: 1, name: 1 })
                    .limit(4)
                    .maxTimeMS(2500)
                    .toArray(),
                db
                    .collection('properties')
                    .find(propFilter, {
                    projection: {
                        title: 1,
                        area: 1,
                        city: 1,
                        cityId: 1,
                        areaId: 1,
                        category: 1,
                        'pricing.expectedPrice': 1,
                        photos: { $slice: 1 },
                        isVerified: 1,
                    },
                })
                    .sort({ isVerified: -1, _id: -1 })
                    .limit(6)
                    .maxTimeMS(2500)
                    .toArray(),
                q.length >= 3
                    ? this.maps.autocomplete(q, {
                        city: input.city,
                        lat: input.lat,
                        lng: input.lng,
                    })
                    : Promise.resolve([]),
            ]);
            const lowerQ = q.toLowerCase();
            const score = (text) => {
                const t = text.toLowerCase();
                if (t === lowerQ)
                    return 100;
                if (t.startsWith(lowerQ))
                    return 60;
                return 20;
            };
            const seen = new Set();
            const items = [];
            for (const a of areas) {
                const name = String(a['name'] ?? '');
                const key = `locality:${name.toLowerCase()}:${String(a['cityName'] ?? '').toLowerCase()}`;
                if (!name || seen.has(key))
                    continue;
                seen.add(key);
                items.push({
                    type: 'locality',
                    id: a._id.toHexString(),
                    areaId: a._id.toHexString(),
                    cityId: a['city'] instanceof ObjectId ? a['city'].toHexString() : null,
                    title: name,
                    subtitle: a['cityName']
                        ? `Locality in ${String(a['cityName'])}`
                        : 'Locality',
                    city: a['cityName'] ?? null,
                    area: name,
                    score: score(name) + 30,
                });
            }
            for (const c of cities) {
                const name = String(c['name'] ?? '');
                const key = `city:${name.toLowerCase()}`;
                if (!name || seen.has(key))
                    continue;
                seen.add(key);
                items.push({
                    type: 'city',
                    id: c._id.toHexString(),
                    cityId: c._id.toHexString(),
                    title: name,
                    subtitle: c['state'] ? `City · ${String(c['state'])}` : 'City',
                    city: name,
                    score: score(name) + 25,
                });
            }
            for (const p of properties) {
                const title = String(p['title'] ?? '');
                const key = `prop:${p._id.toHexString()}`;
                if (!title || seen.has(key))
                    continue;
                seen.add(key);
                const firstPhoto = p['photos']?.[0]?.url;
                items.push({
                    type: 'property',
                    id: p._id.toHexString(),
                    title,
                    subtitle: `${String(p['area'] ?? '')}, ${String(p['city'] ?? '')}`,
                    area: p['area'] ?? '',
                    city: p['city'] ?? '',
                    category: p['category'] ?? 'pg',
                    price: p['pricing']?.['expectedPrice'] ?? null,
                    imageUrl: firstPhoto ? cloudinaryThumbnailUrl(firstPhoto, 160, 160) : null,
                    isVerified: Boolean(p['isVerified']),
                    score: score(title),
                });
            }
            for (const gp of googlePlaces) {
                const key = `place:${gp.mainText.toLowerCase()}`;
                if (seen.has(`locality:${key}`))
                    continue;
                items.push({
                    type: 'place',
                    id: gp.placeId,
                    placeId: gp.placeId,
                    title: gp.mainText,
                    subtitle: gp.secondaryText || gp.description,
                    score: 10,
                });
            }
            items.sort((a, b) => Number(b['score'] ?? 0) - Number(a['score'] ?? 0));
            const payload = { items: items.slice(0, 12) };
            await this.cache.setJson(cacheKey, payload, 300);
            return payload;
        });
    }
};
ListingsSearchService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ListingsMongoService,
        ListingsCacheService,
        GoogleMapsService])
], ListingsSearchService);
export { ListingsSearchService };
//# sourceMappingURL=listings-search.service.js.map