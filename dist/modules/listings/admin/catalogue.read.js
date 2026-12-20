var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import ExcelJS from 'exceljs';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
import { escapeRegex, expandAmenityFilterValues, parseObjectId, LISTING_CATEGORIES, } from '../domain/listings.constants.js';
import { changes } from './catalogue.schema.js';
export const collections = {
    properties: 'properties',
    requests: 'propertyupdaterequests',
    cities: 'cities',
    areas: 'areas',
    users: 'users',
};
const columns = {
    properties: '_id title status category purpose city area state address landmark postalCode latitude longitude pricing.expectedPrice pricing.securityDeposit pricing.maintenanceCharges pgDetails.gender pgDetails.food pgDetails.isAvailable pgDetails.propertySubtype pgDetails.roomConfigs residentialDetails.bhk commercialDetails.commercialSubtype amenities contactPhone contactWhatsapp contactEmail owner isVerified views inquiries wishlistCount photos description cityId areaId createdAt updatedAt mapsLink fullAddress district country preferredContactHours listedBy isFeatured verifiedAt dataQualityScore pricing.maintenanceType pricing.pricingNegotiable pricing.bookingAmount pgDetails.foodIncluded pgDetails.availableRooms pgDetails.preferredTenants pgDetails.noticePeriod pgDetails.minStay pgDetails.ac pgDetails.rules pgDetails.foodInfo nearbyPlaces',
    requests: '_id property owner category status originalSnapshot.title originalSnapshot.city originalSnapshot.area proposedChanges.title adminComment submittedAt reviewedAt createdAt updatedAt',
    cities: '_id name state slug order isActive image.url createdAt updatedAt',
    areas: '_id name cityName city slug order isActive image.url createdAt updatedAt',
    users: '_id name phone email role roles city state isActive phoneVerified emailVerified createdAt updatedAt',
};
export const projection = (fields) => Object.fromEntries(fields.split(' ').map((k) => [k, 1]));
export const listingFields = projection('_id owner title category purpose description address landmark postalCode city area state cityId areaId latitude longitude contactPhone contactWhatsapp contactEmail preferredContactHours pricing amenities photos pgDetails residentialDetails commercialDetails status isVerified views inquiries createdAt updatedAt rejectionReason correctionComments statusHistory');
export function checkAccess(kind, admin) {
    if (kind === 'users' && !admin.permissions.includes('users.read'))
        throw new ForbiddenException('User access required');
}
export function match(kind, f) {
    const query = {};
    const prop = kind === 'properties', req = kind === 'requests';
    if (prop || req) {
        query.category = f.category ?? { $in: [...LISTING_CATEGORIES] };
        if (prop && f.status === 'review_queue')
            query.status = { $in: ['pending', 'pending_review', 'submitted'] };
        else if (f.status)
            query.status = f.status;
        else if (prop)
            query.status = { $ne: 'deleted' };
        if (f.owner)
            query.owner = new ObjectId(f.owner);
        for (const key of ['cityId', 'areaId'])
            if (f[key])
                query[(req ? 'originalSnapshot.' : '') + key] = new ObjectId(f[key]);
    }
    if (prop) {
        if (f.sharing)
            query['pgDetails.roomConfigs.shareType'] = f.sharing;
        if (f.amenity)
            query.amenities = { $in: expandAmenityFilterValues(f.amenity) };
        if (f.available)
            query['pgDetails.isAvailable'] = f.available === 'true';
        if (f.hasPhotos)
            query['photos.0'] = { $exists: f.hasPhotos === 'true' };
        if (f.purpose)
            query.purpose = f.purpose;
        if (f.gender)
            query['pgDetails.gender'] = f.gender;
        if (f.verified)
            query.isVerified = f.verified === 'true' ? true : { $ne: true };
        if (f.min !== undefined || f.max !== undefined)
            query['pricing.expectedPrice'] = {
                ...(f.min !== undefined && { $gte: f.min }),
                ...(f.max !== undefined && { $lte: f.max }),
            };
    }
    if (kind === 'areas' && f.cityId)
        query.city = new ObjectId(f.cityId);
    if (f.active)
        query.isActive = f.active === 'true';
    if (kind === 'users' && f.role)
        query.$or = [{ role: f.role }, { roles: f.role }];
    if (f.from || f.to)
        query.createdAt = {
            ...(f.from && { $gte: new Date(f.from) }),
            ...(f.to && { $lt: new Date(Date.parse(f.to) + 86400000) }),
        };
    if (f.q) {
        const regex = new RegExp(escapeRegex(f.q), 'i');
        const fields = {
            properties: 'title address city area contactPhone contactEmail slug',
            requests: 'originalSnapshot.title proposedChanges.title originalSnapshot.city adminComment',
            cities: 'name state slug aliases',
            areas: 'name cityName slug',
            users: 'name phone email city',
        }[kind];
        const or = fields.split(' ').map((key) => ({ [key]: regex }));
        if (/^[a-f0-9]{24}$/i.test(f.q))
            for (const key of [
                '_id',
                ...(req ? ['property', 'owner'] : prop ? ['owner'] : []),
            ])
                or.push({ [key]: new ObjectId(f.q) });
        query.$and = [{ $or: or }];
    }
    return query;
}
let CatalogueRead = class CatalogueRead {
    mongo;
    constructor(mongo) {
        this.mongo = mongo;
    }
    async dashboard() {
        const properties = this.mongo.collection('properties');
        const [cities, requests] = await Promise.all([
            properties
                .aggregate([
                { $match: match('properties', { sort: 'newest', page: 1 }) },
                {
                    $group: {
                        _id: '$cityId',
                        name: { $first: '$city' },
                        total: { $sum: 1 },
                        published: {
                            $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] },
                        },
                        pending: {
                            $sum: {
                                $cond: [
                                    {
                                        $in: [
                                            '$status',
                                            ['pending', 'submitted', 'pending_review'],
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                        verified: {
                            $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] },
                        },
                        views: { $sum: '$views' },
                        inquiries: { $sum: '$inquiries' },
                        avg: {
                            $avg: {
                                $cond: [
                                    { $eq: ['$status', 'approved'] },
                                    '$pricing.expectedPrice',
                                    null,
                                ],
                            },
                        },
                    },
                },
                { $sort: { total: -1, name: 1 } },
            ], { maxTimeMS: 5000 })
                .toArray(),
            this.mongo
                .collection(collections.requests)
                .countDocuments({ status: 'pending' }),
        ]);
        return { cities, requests };
    }
    async options(cityId) {
        const rows = await this.mongo
            .collection(cityId ? 'areas' : 'cities')
            .find(cityId ? { city: parseObjectId(cityId) } : {}, {
            projection: projection('name state isActive'),
            maxTimeMS: 5000,
        })
            .sort({ name: 1 })
            .toArray();
        return rows;
    }
    async list(kind, f) {
        const sortKey = {
            newest: 'createdAt',
            oldest: 'createdAt',
            price: 'pricing.expectedPrice',
            views: 'views',
            name: 'name',
        }[f.sort];
        const filter = match(kind, f);
        const table = this.mongo.collection(collections[kind]);
        const [ids, total] = await Promise.all([
            table
                .aggregate([
                { $match: filter },
                { $project: { _id: 1, sortValue: '$' + sortKey } },
                {
                    $sort: {
                        sortValue: ['newest', 'views'].includes(f.sort) ? -1 : 1,
                        _id: -1,
                    },
                },
                { $skip: (f.page - 1) * 25 },
                { $limit: 25 },
            ], { maxTimeMS: 5000, allowDiskUse: true })
                .toArray(),
            table.countDocuments(filter, { maxTimeMS: 5000 }),
        ]);
        const fields = kind === 'properties'
            ? 'title status city area category owner isVerified pricing.expectedPrice views updatedAt contactPhone'
            : columns[kind];
        const rows = await table
            .find({ ...filter, _id: { $in: ids.map((r) => r._id) } }, {
            projection: {
                ...projection(fields),
                ...(kind === 'properties' && { photos: { $slice: 1 } }),
                ...(['areas', 'cities'].includes(kind) && { 'image.publicId': 1 }),
            },
            maxTimeMS: 5000,
        })
            .toArray();
        const index = new Map(rows.map((r) => [String(r._id), r]));
        return {
            items: ids
                .map((r) => index.get(String(r._id)))
                .filter((r) => r !== undefined),
            total,
        };
    }
    async detail(kind, id) {
        const item = await this.mongo.collection(collections[kind]).findOne({ _id: parseObjectId(id), category: { $in: [...LISTING_CATEGORIES] } }, {
            projection: kind === 'properties'
                ? listingFields
                : projection('property owner status category submittedAt updatedAt adminComment proposedChanges originalSnapshot auditLog'),
        });
        if (!item)
            throw new NotFoundException('Record unavailable');
        if (kind === 'properties')
            return item;
        const current = item.property instanceof ObjectId
            ? await this.mongo.collection('properties').findOne({
                _id: item.property,
                category: { $in: [...LISTING_CATEGORIES] },
            }, { projection: listingFields })
            : null;
        const snapshot = Object.fromEntries(Object.keys(listingFields).map((k) => [k, item.originalSnapshot?.[k]]));
        const allowed = Object.keys(changes.shape);
        const proposedChanges = Object.fromEntries(Object.entries(item.proposedChanges ?? {}).filter(([k]) => allowed.includes(k)));
        return { ...item, proposedChanges, originalSnapshot: snapshot, current };
    }
    async export(kind, f, stream) {
        const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
            stream,
            useStyles: true,
        });
        await this.writeCollection(workbook, stream, kind, match(kind, f));
        await workbook.commit();
    }
    async exportCity(id, stream) {
        const cityId = parseObjectId(id, 'cityId');
        const city = await this.mongo
            .collection('cities')
            .findOne({ _id: cityId }, { projection: projection(columns.cities) });
        if (!city)
            throw new NotFoundException('City unavailable');
        const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
            stream,
            useStyles: true,
        });
        const scope = match('properties', { cityId: id, page: 1, sort: 'newest' });
        const owners = new Map();
        await this.writeCollection(workbook, stream, 'properties', scope, (row) => {
            if (row.owner instanceof ObjectId)
                owners.set(String(row.owner), row.owner);
        });
        for (const [name, path, keys] of [
            [
                'Rooms',
                'pgDetails.roomConfigs',
                'shareType rent depositAmount totalBeds availableBeds bathroomType acIncluded furnitureIncluded roomSize amenities _id',
            ],
            ['Photos', 'photos', 'url caption isMain order publicId _id'],
        ]) {
            const sheet = this.makeSheet(workbook, name, 'propertyId title area ' + keys);
            const cursor = this.mongo
                .collection('properties')
                .find(scope, {
                projection: projection('title area ' + path),
                maxTimeMS: 90000,
            })
                .sort({ _id: 1 })
                .batchSize(100);
            for await (const p of cursor) {
                if (stream.destroyed)
                    throw new Error('Download interrupted');
                const items = path === 'photos' ? p.photos : p.pgDetails?.roomConfigs;
                if (Array.isArray(items))
                    for (const item of items)
                        sheet.add({
                            ...item,
                            propertyId: p._id,
                            title: p.title,
                            area: p.area,
                        });
            }
            sheet.finish();
        }
        const users = this.makeSheet(workbook, 'Owners', columns.users + ' recordFound');
        const ids = [...owners.values()];
        for (let i = 0; i < ids.length; i += 500) {
            if (stream.destroyed)
                throw new Error('Download interrupted');
            const batch = ids.slice(i, i + 500);
            const rows = await this.mongo
                .collection('users')
                .find({ _id: { $in: batch } }, { projection: projection(columns.users), maxTimeMS: 9000 })
                .toArray();
            const found = new Map(rows.map((row) => [String(row._id), row]));
            for (const _id of batch) {
                const owner = found.get(String(_id));
                users.add({ _id, ...owner, recordFound: !!owner });
            }
        }
        users.finish();
        await this.writeCollection(workbook, stream, 'areas', { city: cityId });
        await this.writeCollection(workbook, stream, 'requests', {
            'originalSnapshot.cityId': cityId,
        });
        const info = this.makeSheet(workbook, 'City', columns.cities);
        info.add(city);
        info.finish();
        await workbook.commit();
    }
    makeSheet(workbook, name, keys) {
        const fields = keys.split(' ');
        const sheet = workbook.addWorksheet(name, {
            views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }],
        });
        sheet.columns = fields.map((k) => ({
            header: k
                .replace(/^_/, '')
                .replaceAll('.', ' ')
                .replace(/([A-Z])/g, ' $1')
                .toUpperCase(),
            width: ['title', 'address', 'photos', 'description'].includes(k)
                ? 45
                : 26,
        }));
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0F172A' },
        };
        sheet.autoFilter = {
            from: { row: 1, column: 1 },
            to: { row: 1, column: fields.length },
        };
        let count = 0;
        return {
            add(row) {
                if (++count > 1048575)
                    throw new BadRequestException('Narrow the export filters');
                sheet
                    .addRow(fields.map((key) => {
                    const v = key.split('.').reduce((obj, k) => obj?.[k], row);
                    if (v == null)
                        return null;
                    if (typeof v === 'number' || typeof v === 'boolean')
                        return v;
                    if (v instanceof Date)
                        return v.toISOString();
                    const text = (x) => x instanceof ObjectId
                        ? String(x)
                        : typeof x === 'object'
                            ? JSON.stringify(x)
                            : String(x);
                    return (Array.isArray(v)
                        ? v.map((x) => x?.url ?? text(x)).join('\n')
                        : text(v)).slice(0, 32767);
                }))
                    .commit();
            },
            finish() {
                sheet.commit();
            },
        };
    }
    async writeCollection(workbook, stream, kind, filter, visit) {
        const sheet = this.makeSheet(workbook, kind, columns[kind]);
        const cursor = this.mongo
            .collection(collections[kind])
            .find(filter, { projection: projection(columns[kind]), maxTimeMS: 90000 })
            .sort({ _id: 1 })
            .batchSize(100);
        for await (const row of cursor) {
            if (stream.destroyed)
                throw new Error('Download interrupted');
            visit?.(row);
            sheet.add(row);
        }
        sheet.finish();
    }
};
CatalogueRead = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ListingsMongoService])
], CatalogueRead);
export { CatalogueRead };
//# sourceMappingURL=catalogue.read.js.map