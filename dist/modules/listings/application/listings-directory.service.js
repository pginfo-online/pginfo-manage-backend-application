var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, Injectable, NotFoundException, } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { cloudinaryThumbnailUrl, escapeRegex, parseObjectId, slugify, } from '../domain/listings.constants.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
let ListingsDirectoryService = class ListingsDirectoryService {
    mongo;
    cache;
    constructor(mongo, cache) {
        this.mongo = mongo;
        this.cache = cache;
    }
    async exploreSummary(input) {
        const cacheKey = `listings:explore:summary:${input.cityId ?? input.city?.toLowerCase() ?? 'default'}`;
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const citiesCol = db.collection('cities');
            const propsCol = db.collection('properties');
            const cityAgg = await propsCol
                .aggregate([
                { $match: { status: 'approved', cityId: { $type: 'objectId' } } },
                { $group: { _id: '$cityId', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 16 },
            ], { maxTimeMS: 4000 })
                .toArray();
            const cityDocs = await citiesCol
                .find({
                _id: { $in: cityAgg.map((c) => c._id) },
                isActive: true,
            }, { projection: { name: 1, state: 1, slug: 1, order: 1, image: 1 } })
                .maxTimeMS(3000)
                .toArray();
            const cityMap = new Map(cityDocs.map((c) => [c._id.toHexString(), c]));
            const popularCities = cityAgg
                .map((c) => {
                const doc = cityMap.get(c._id.toHexString());
                if (!doc)
                    return null;
                return {
                    id: doc._id.toHexString(),
                    name: doc.name,
                    state: doc.state ?? null,
                    propertyCount: c.count,
                    imageUrl: doc.image?.url ?? null,
                };
            })
                .filter((x) => x !== null);
            let selectedCity = popularCities[0] ?? null;
            if (input.cityId) {
                const requestedId = parseObjectId(input.cityId, 'cityId');
                const found = popularCities.find((c) => c.id === requestedId.toHexString());
                if (found) {
                    selectedCity = found;
                }
                else {
                    const cityDoc = await citiesCol.findOne({ _id: requestedId, isActive: true }, { projection: { name: 1, state: 1, image: 1 } });
                    if (cityDoc) {
                        selectedCity = {
                            id: cityDoc._id.toHexString(),
                            name: cityDoc.name,
                            state: cityDoc.state ?? null,
                            propertyCount: 0,
                            imageUrl: cityDoc.image?.url ?? null,
                        };
                    }
                }
            }
            else if (input.city) {
                const lower = input.city.trim().toLowerCase();
                const found = popularCities.find((c) => c.name.toLowerCase() === lower);
                if (found)
                    selectedCity = found;
            }
            else {
                const pune = popularCities.find((c) => c.name.toLowerCase() === 'pune');
                if (pune)
                    selectedCity = pune;
            }
            let popularLocalities = [];
            if (selectedCity) {
                const selectedCityId = new ObjectId(selectedCity.id);
                const localityAgg = await propsCol
                    .aggregate([
                    {
                        $match: {
                            status: 'approved',
                            cityId: selectedCityId,
                            areaId: { $type: 'objectId' },
                        },
                    },
                    {
                        $group: {
                            _id: '$areaId',
                            name: { $first: '$area' },
                            count: { $sum: 1 },
                            samplePhoto: {
                                $first: { $arrayElemAt: ['$photos.url', 0] },
                            },
                        },
                    },
                    { $sort: { count: -1 } },
                    { $limit: 12 },
                ], { maxTimeMS: 4000 })
                    .toArray();
                const areaDocs = await db
                    .collection('areas')
                    .find({
                    _id: { $in: localityAgg.map((l) => l._id) },
                    isActive: true,
                }, { projection: { name: 1, image: 1 } })
                    .maxTimeMS(3000)
                    .toArray();
                const areaMap = new Map(areaDocs.map((a) => [a._id.toHexString(), a]));
                popularLocalities = localityAgg
                    .map((loc) => {
                    const areaDoc = areaMap.get(loc._id.toHexString());
                    if (!areaDoc)
                        return null;
                    const rawImg = areaDoc['image']?.url ??
                        loc.samplePhoto ??
                        null;
                    return {
                        id: areaDoc._id.toHexString(),
                        name: areaDoc['name'] ?? loc.name,
                        cityId: selectedCity.id,
                        cityName: selectedCity.name,
                        propertyCount: loc.count,
                        imageUrl: rawImg ? cloudinaryThumbnailUrl(rawImg, 480, 320) : null,
                    };
                })
                    .filter((x) => x !== null);
            }
            const [approvedCount, featuredDocs] = await Promise.all([
                propsCol.countDocuments({ status: 'approved' }, { maxTimeMS: 3000 }),
                propsCol
                    .find({
                    status: 'approved',
                    ...(selectedCity && { cityId: new ObjectId(selectedCity.id) }),
                    'photos.0': { $exists: true },
                }, {
                    projection: {
                        title: 1,
                        category: 1,
                        purpose: 1,
                        area: 1,
                        city: 1,
                        cityId: 1,
                        areaId: 1,
                        'pricing.expectedPrice': 1,
                        'pgDetails.gender': 1,
                        'pgDetails.propertySubtype': 1,
                        'pgDetails.roomConfigs': 1,
                        photos: { $slice: 3 },
                        isVerified: 1,
                        isFeatured: 1,
                    },
                })
                    .sort({ isFeatured: -1, isVerified: -1, dataQualityScore: -1, _id: -1 })
                    .limit(6)
                    .maxTimeMS(3000)
                    .toArray(),
            ]);
            const featuredProperties = featuredDocs.map((doc) => ({
                _id: doc._id.toHexString(),
                id: doc._id.toHexString(),
                title: doc['title'] ?? 'Property',
                category: doc['category'] ?? 'pg',
                propertyType: doc['pgDetails']?.['propertySubtype'] ?? 'PG',
                gender: doc['pgDetails']?.['gender'] ?? 'any',
                area: doc['area'] ?? '',
                city: doc['city'] ?? '',
                pricing: {
                    expectedPrice: doc['pricing']?.['expectedPrice'] ?? 0,
                },
                isVerified: Boolean(doc['isVerified']),
                photos: Array.isArray(doc['photos'])
                    ? doc['photos']
                        .filter((p) => typeof p?.url === 'string')
                        .map((p) => ({
                        url: p.url,
                        thumbnailUrl: cloudinaryThumbnailUrl(p.url, 640, 440),
                    }))
                    : [],
            }));
            const payload = {
                stats: {
                    totalPropertiesDisplay: approvedCount >= 20000 ? `${Math.floor(approvedCount / 1000)}K+` : '20K+',
                    approvedPropertiesCount: approvedCount,
                    activePgOwnersDisplay: '200+',
                },
                selectedCity,
                popularCities,
                popularLocalities,
                featuredProperties,
            };
            await this.cache.setJson(cacheKey, payload, 300);
            return payload;
        });
    }
    async cities(query) {
        const search = (query.q ?? query.name ?? '').trim();
        const limit = Math.min(100, Math.max(1, query.limit ?? 50));
        const cacheKey = `listings:cities:${search.toLowerCase()}:${query.popularOnly ?? false}:${query.includeEmpty ?? false}:${query.after ?? ''}:${limit}`;
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const citiesCol = db.collection('cities');
            const propsCol = db.collection('properties');
            const countAgg = await propsCol
                .aggregate([
                { $match: { status: 'approved', cityId: { $type: 'objectId' } } },
                { $group: { _id: '$cityId', count: { $sum: 1 } } },
            ], { maxTimeMS: 3000 })
                .toArray();
            const propCounts = new Map(countAgg.map((row) => [row._id.toHexString(), row.count]));
            const filter = { isActive: true };
            if (query.after) {
                filter['_id'] = { $gt: parseObjectId(query.after, 'after') };
            }
            if (query.popularOnly) {
                filter['order'] = { $lte: 20 };
            }
            if (search) {
                const escaped = escapeRegex(search);
                const regex = { $regex: escaped, $options: 'i' };
                filter['$or'] = [{ name: regex }, { aliases: regex }, { state: regex }];
            }
            else if (!query.includeEmpty && countAgg.length > 0) {
                filter['_id'] = {
                    ...filter['_id'],
                    $in: countAgg.map((c) => c._id),
                };
            }
            const fetchLimit = !query.after && !search ? Math.max(limit + 1, 200) : limit + 1;
            const rows = await citiesCol
                .find(filter, {
                projection: { _id: 1, name: 1, state: 1, order: 1, image: 1 },
            })
                .sort({ order: 1, name: 1, _id: 1 })
                .limit(fetchLimit)
                .maxTimeMS(3000)
                .toArray();
            const sortedItems = rows
                .map((row) => ({
                id: row._id.toHexString(),
                name: row.name,
                state: row.state ?? null,
                order: row.order ?? 99,
                propertyCount: propCounts.get(row._id.toHexString()) ?? 0,
                imageUrl: row.image?.url ?? null,
            }))
                .sort((a, b) => {
                if (search) {
                    const qLower = search.toLowerCase();
                    const aStarts = a.name.toLowerCase().startsWith(qLower) ? 0 : 1;
                    const bStarts = b.name.toLowerCase().startsWith(qLower) ? 0 : 1;
                    if (aStarts !== bStarts)
                        return aStarts - bStarts;
                }
                const countDiff = b.propertyCount - a.propertyCount;
                if (countDiff !== 0)
                    return countDiff;
                return a.order - b.order || a.name.localeCompare(b.name);
            });
            const items = sortedItems.slice(0, limit);
            const result = {
                items,
                nextCursor: sortedItems.length > limit ? items.at(-1)?.id ?? null : null,
            };
            await this.cache.setJson(cacheKey, result, 300);
            return result;
        });
    }
    async areas(cityId, query) {
        const cityObjId = parseObjectId(cityId, 'cityId');
        const search = (query?.q ?? query?.name ?? '').trim();
        const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
        const cacheKey = `listings:areas:${cityObjId.toHexString()}:${search.toLowerCase()}:${limit}`;
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const filter = {
                city: cityObjId,
                isActive: true,
            };
            if (search) {
                filter['name'] = {
                    $regex: escapeRegex(search),
                    $options: 'i',
                };
            }
            const [areaDocs, areaCounts] = await Promise.all([
                db
                    .collection('areas')
                    .find(filter, { projection: { name: 1, order: 1, image: 1 } })
                    .sort({ order: 1, name: 1, _id: 1 })
                    .limit(200)
                    .maxTimeMS(3000)
                    .toArray(),
                db
                    .collection('properties')
                    .aggregate([
                    {
                        $match: {
                            status: 'approved',
                            cityId: cityObjId,
                            areaId: { $type: 'objectId' },
                        },
                    },
                    { $group: { _id: '$areaId', count: { $sum: 1 } } },
                ], { maxTimeMS: 3000 })
                    .toArray(),
            ]);
            const countMap = new Map(areaCounts.map((c) => [c._id.toHexString(), c.count]));
            const items = areaDocs
                .map((a) => ({
                id: a._id.toHexString(),
                name: a['name'],
                order: a['order'] ?? 99,
                propertyCount: countMap.get(a._id.toHexString()) ?? 0,
                imageUrl: a['image']?.url ?? null,
            }))
                .sort((a, b) => b.propertyCount - a.propertyCount ||
                a.order - b.order ||
                a.name.localeCompare(b.name))
                .slice(0, limit);
            const result = { items };
            await this.cache.setJson(cacheKey, result, 300);
            return result;
        });
    }
    async findOrCreateArea(cityId, rawName) {
        const cityObjId = parseObjectId(cityId, 'cityId');
        const name = rawName.trim();
        if (name.length < 2) {
            throw new BadRequestException('Area name must be at least 2 characters');
        }
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const city = await db
                .collection('cities')
                .findOne({ _id: cityObjId, isActive: true }, { projection: { name: 1 } });
            if (!city)
                throw new NotFoundException('Active city not found');
            const areasCol = db.collection('areas');
            const existing = await areasCol.findOne({
                city: cityObjId,
                name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
            }, { projection: { _id: 1, name: 1, isActive: 1 } });
            if (existing) {
                if (!existing['isActive']) {
                    await areasCol.updateOne({ _id: existing._id }, { $set: { isActive: true, updatedAt: new Date() } });
                }
                await this.cache.delByPrefix(`listings:areas:${cityObjId.toHexString()}`);
                return { id: existing._id.toHexString(), name: existing['name'] };
            }
            const now = new Date();
            const areaSlug = slugify(name);
            const res = await areasCol.findOneAndUpdate({ city: cityObjId, slug: areaSlug }, {
                $setOnInsert: {
                    city: cityObjId,
                    cityName: city.name,
                    name,
                    slug: areaSlug,
                    isActive: true,
                    order: 99,
                    isAutoCreated: true,
                    source: 'user',
                    createdAt: now,
                    updatedAt: now,
                },
            }, { upsert: true, returnDocument: 'after' });
            await this.cache.delByPrefix(`listings:areas:${cityObjId.toHexString()}`);
            return {
                id: res._id.toHexString(),
                name: res['name'],
            };
        });
    }
};
ListingsDirectoryService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ListingsMongoService,
        ListingsCacheService])
], ListingsDirectoryService);
export { ListingsDirectoryService };
//# sourceMappingURL=listings-directory.service.js.map