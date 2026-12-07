var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { BadRequestException, Controller, Get, Header, NotFoundException, Param, Query, } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ObjectId } from 'mongodb';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
let BuffetsController = class BuffetsController {
    mongo;
    constructor(mongo) {
        this.mongo = mongo;
    }
    async buffetDetail(id) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid buffet');
        }
        return this.mongo.wrap(async () => {
            const [row] = await this.mongo
                .collection('buffets')
                .aggregate([
                {
                    $match: {
                        _id: new ObjectId(id),
                        status: { $in: ['live', 'scheduled'] },
                        isActive: true,
                        expiresAt: { $gt: new Date() },
                    },
                },
                {
                    $lookup: {
                        from: 'hotels',
                        localField: 'hotel',
                        foreignField: '_id',
                        pipeline: [
                            { $match: { status: 'approved', isActive: true } },
                            {
                                $project: {
                                    name: 1,
                                    tagline: 1,
                                    description: 1,
                                    area: 1,
                                    city: 1,
                                    address: 1,
                                    logo: 1,
                                    coverImage: 1,
                                    cuisine: 1,
                                    facilities: 1,
                                    parkingAvailable: 1,
                                    avgRating: 1,
                                    reviewCount: 1,
                                    googleMapsLink: 1,
                                    contactPhone: 1,
                                    contactWhatsapp: 1,
                                    seatingCapacity: 1,
                                },
                            },
                        ],
                        as: 'venue',
                    },
                },
                { $unwind: '$venue' },
                {
                    $lookup: {
                        from: 'buffetmenus',
                        localField: '_id',
                        foreignField: 'buffet',
                        pipeline: [
                            { $match: { isPublished: true } },
                            {
                                $project: {
                                    _id: 0,
                                    isPublished: 1,
                                    lastPublishedAt: 1,
                                    'sections.sectionName': 1,
                                    'sections.icon': 1,
                                    'sections.order': 1,
                                    'sections.items._id': 1,
                                    'sections.items.name': 1,
                                    'sections.items.description': 1,
                                    'sections.items.isVeg': 1,
                                    'sections.items.isSpicy': 1,
                                    'sections.items.isSignature': 1,
                                    'sections.items.image': 1,
                                    'sections.items.order': 1,
                                    'sections.items.isAvailable': 1,
                                },
                            },
                        ],
                        as: 'menu',
                    },
                },
                {
                    $project: {
                        name: 1,
                        description: 1,
                        type: 1,
                        foodType: 1,
                        date: 1,
                        startTime: 1,
                        endTime: 1,
                        expiresAt: 1,
                        pricePerPerson: 1,
                        originalPrice: 1,
                        maxCapacity: 1,
                        reservedCount: 1,
                        cuisine: 1,
                        images: 1,
                        status: 1,
                        city: 1,
                        area: 1,
                        hotel: '$venue',
                        sections: {
                            $ifNull: [{ $arrayElemAt: ['$menu.sections', 0] }, []],
                        },
                    },
                },
            ], { maxTimeMS: 2500 })
                .toArray();
            if (!row)
                throw new NotFoundException('Buffet is no longer available');
            return row;
        });
    }
    async hotelDetail(id) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid hotel');
        }
        return this.mongo.wrap(async () => {
            const hotel = await this.mongo.collection('hotels').findOne({ _id: new ObjectId(id), status: 'approved', isActive: true }, {
                projection: {
                    name: 1,
                    tagline: 1,
                    description: 1,
                    area: 1,
                    city: 1,
                    address: 1,
                    landmark: 1,
                    cuisine: 1,
                    foodType: 1,
                    seatingCapacity: 1,
                    logo: 1,
                    coverImage: 1,
                    gallery: 1,
                    facilities: 1,
                    priceRange: 1,
                    parkingAvailable: 1,
                    avgRating: 1,
                    reviewCount: 1,
                    googleMapsLink: 1,
                    contactPhone: 1,
                    contactWhatsapp: 1,
                    contactEmail: 1,
                    website: 1,
                    isVerified: 1,
                },
            });
            if (!hotel)
                throw new NotFoundException('Hotel not found');
            const buffets = await this.mongo
                .collection('buffets')
                .find({
                hotel: hotel._id,
                status: { $in: ['live', 'scheduled'] },
                isActive: true,
                expiresAt: { $gt: new Date() },
            }, {
                projection: {
                    name: 1,
                    description: 1,
                    type: 1,
                    foodType: 1,
                    date: 1,
                    startTime: 1,
                    endTime: 1,
                    pricePerPerson: 1,
                    originalPrice: 1,
                    maxCapacity: 1,
                    reservedCount: 1,
                    images: 1,
                    status: 1,
                    cuisine: 1,
                },
            })
                .sort({ date: 1, _id: -1 })
                .limit(20)
                .toArray();
            return { hotel, buffets };
        });
    }
    async menu(id) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid buffet');
        }
        return this.mongo.wrap(async () => {
            const [row] = await this.mongo
                .collection('buffets')
                .aggregate([
                {
                    $match: {
                        _id: new ObjectId(id),
                        status: { $in: ['live', 'scheduled'] },
                        isActive: true,
                        expiresAt: { $gt: new Date() },
                    },
                },
                {
                    $lookup: {
                        from: 'hotels',
                        localField: 'hotel',
                        foreignField: '_id',
                        pipeline: [
                            { $match: { status: 'approved', isActive: true } },
                            { $project: { _id: 1 } },
                        ],
                        as: 'venue',
                    },
                },
                { $unwind: '$venue' },
                {
                    $lookup: {
                        from: 'buffetmenus',
                        localField: '_id',
                        foreignField: 'buffet',
                        pipeline: [
                            { $match: { isPublished: true } },
                            {
                                $project: {
                                    _id: 0,
                                    'sections.sectionName': 1,
                                    'sections.icon': 1,
                                    'sections.order': 1,
                                    'sections.items._id': 1,
                                    'sections.items.name': 1,
                                    'sections.items.description': 1,
                                    'sections.items.isVeg': 1,
                                    'sections.items.isSpicy': 1,
                                    'sections.items.isSignature': 1,
                                    'sections.items.image': 1,
                                    'sections.items.order': 1,
                                    'sections.items.isAvailable': 1,
                                },
                            },
                        ],
                        as: 'menu',
                    },
                },
                {
                    $project: {
                        _id: 0,
                        sections: {
                            $ifNull: [{ $arrayElemAt: ['$menu.sections', 0] }, []],
                        },
                    },
                },
            ], { maxTimeMS: 2000 })
                .toArray();
            if (!row)
                throw new NotFoundException('Buffet is no longer available');
            return row;
        });
    }
    async browse(kind, after, city, foodType, type, q) {
        if (kind !== 'hotels' && kind !== 'buffets' && kind !== 'menus') {
            throw new BadRequestException('Unknown directory');
        }
        if (after !== undefined && after !== '' && !/^[a-f\d]{24}$/i.test(after)) {
            throw new BadRequestException('Invalid cursor');
        }
        return this.mongo.wrap(async () => {
            const searchRegex = q?.trim()
                ? q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                : null;
            if (kind === 'menus') {
                const menuFilter = {
                    isPublished: true,
                    ...(after ? { _id: { $lt: new ObjectId(after) } } : {}),
                };
                const rows = await this.mongo
                    .collection('buffetmenus')
                    .aggregate([
                    { $match: menuFilter },
                    { $sort: { _id: -1 } },
                    {
                        $lookup: {
                            from: 'buffets',
                            localField: 'buffet',
                            foreignField: '_id',
                            pipeline: [
                                {
                                    $match: {
                                        status: { $in: ['live', 'scheduled'] },
                                        isActive: true,
                                        expiresAt: { $gt: new Date() },
                                        ...(city?.trim() ? { city: city.trim() } : {}),
                                        ...(foodType ? { foodType } : {}),
                                        ...(type ? { type } : {}),
                                    },
                                },
                                {
                                    $project: {
                                        name: 1,
                                        type: 1,
                                        foodType: 1,
                                        pricePerPerson: 1,
                                        originalPrice: 1,
                                        date: 1,
                                        startTime: 1,
                                        endTime: 1,
                                        city: 1,
                                        area: 1,
                                        images: 1,
                                    },
                                },
                            ],
                            as: 'buffetDoc',
                        },
                    },
                    { $unwind: '$buffetDoc' },
                    {
                        $lookup: {
                            from: 'hotels',
                            localField: 'hotel',
                            foreignField: '_id',
                            pipeline: [
                                { $match: { status: 'approved', isActive: true } },
                                { $project: { name: 1, logo: 1, coverImage: 1 } },
                            ],
                            as: 'venue',
                        },
                    },
                    { $unwind: '$venue' },
                    ...(searchRegex
                        ? [
                            {
                                $match: {
                                    $or: [
                                        { 'buffetDoc.name': { $regex: searchRegex, $options: 'i' } },
                                        { 'venue.name': { $regex: searchRegex, $options: 'i' } },
                                        { 'sections.sectionName': { $regex: searchRegex, $options: 'i' } },
                                        { 'sections.items.name': { $regex: searchRegex, $options: 'i' } },
                                    ],
                                },
                            },
                        ]
                        : []),
                    { $limit: 31 },
                    {
                        $project: {
                            buffetId: '$buffetDoc._id',
                            buffetName: '$buffetDoc.name',
                            buffetType: '$buffetDoc.type',
                            foodType: '$buffetDoc.foodType',
                            pricePerPerson: '$buffetDoc.pricePerPerson',
                            originalPrice: '$buffetDoc.originalPrice',
                            date: '$buffetDoc.date',
                            startTime: '$buffetDoc.startTime',
                            endTime: '$buffetDoc.endTime',
                            city: '$buffetDoc.city',
                            area: '$buffetDoc.area',
                            buffetImages: '$buffetDoc.images',
                            hotelId: '$venue._id',
                            hotelName: '$venue.name',
                            hotelLogo: '$venue.logo',
                            hotelCoverImage: '$venue.coverImage',
                            sections: 1,
                        },
                    },
                ], { maxTimeMS: 2500 })
                    .toArray();
                return {
                    items: rows.slice(0, 30),
                    next: rows.length > 30 ? String(rows[29]._id) : null,
                };
            }
            const hotels = kind === 'hotels';
            const filter = {
                status: hotels ? 'approved' : { $in: ['live', 'scheduled'] },
                isActive: true,
                ...(after ? { _id: { $lt: new ObjectId(after) } } : {}),
                ...(!hotels ? { expiresAt: { $gt: new Date() } } : {}),
                ...(city?.trim() ? { city: city.trim() } : {}),
                ...(foodType ? { foodType } : {}),
                ...(!hotels && type ? { type } : {}),
                ...(searchRegex
                    ? {
                        $or: [
                            { name: { $regex: searchRegex, $options: 'i' } },
                            { area: { $regex: searchRegex, $options: 'i' } },
                            { city: { $regex: searchRegex, $options: 'i' } },
                        ],
                    }
                    : {}),
            };
            const rows = await this.mongo
                .collection(kind)
                .aggregate([
                { $match: filter },
                { $sort: { _id: -1 } },
                ...(hotels
                    ? []
                    : [
                        {
                            $lookup: {
                                from: 'hotels',
                                localField: 'hotel',
                                foreignField: '_id',
                                pipeline: [
                                    { $match: { status: 'approved', isActive: true } },
                                    {
                                        $project: {
                                            name: 1,
                                            logo: 1,
                                            coverImage: 1,
                                            avgRating: 1,
                                            reviewCount: 1,
                                        },
                                    },
                                ],
                                as: 'venue',
                            },
                        },
                        { $unwind: '$venue' },
                        {
                            $lookup: {
                                from: 'buffetmenus',
                                localField: '_id',
                                foreignField: 'buffet',
                                pipeline: [
                                    { $match: { isPublished: true } },
                                    { $project: { _id: 1, sections: 1 } },
                                ],
                                as: 'menuDoc',
                            },
                        },
                    ]),
                { $limit: 31 },
                {
                    $project: {
                        name: 1,
                        area: 1,
                        city: 1,
                        foodType: 1,
                        cuisine: 1,
                        ...(hotels
                            ? {
                                tagline: 1,
                                description: 1,
                                address: 1,
                                seatingCapacity: 1,
                                logo: 1,
                                coverImage: 1,
                                facilities: 1,
                                priceRange: 1,
                                parkingAvailable: 1,
                                avgRating: 1,
                                reviewCount: 1,
                                isVerified: 1,
                                activeBuffets: 1,
                            }
                            : {
                                description: 1,
                                type: 1,
                                status: 1,
                                images: 1,
                                hotelId: '$venue._id',
                                hotelName: '$venue.name',
                                hotelLogo: '$venue.logo',
                                hotelCoverImage: '$venue.coverImage',
                                hotelRating: '$venue.avgRating',
                                pricePerPerson: 1,
                                originalPrice: 1,
                                maxCapacity: 1,
                                reservedCount: 1,
                                startTime: 1,
                                endTime: 1,
                                date: 1,
                                expiresAt: 1,
                                hasMenu: { $gt: [{ $size: '$menuDoc' }, 0] },
                            }),
                    },
                },
            ], { maxTimeMS: 2500 })
                .toArray();
            return {
                items: rows.slice(0, 30),
                next: rows.length > 30 ? String(rows[29]._id) : null,
            };
        });
    }
};
__decorate([
    Get('buffets/:id'),
    Header('Cache-Control', 'public, max-age=30'),
    ApiOperation({ summary: 'Get full buffet detail with hotel & menu' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BuffetsController.prototype, "buffetDetail", null);
__decorate([
    Get('hotels/:id'),
    Header('Cache-Control', 'public, max-age=30'),
    ApiOperation({ summary: 'Get full hotel detail with upcoming buffets' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BuffetsController.prototype, "hotelDetail", null);
__decorate([
    Get('buffets/:id/menu'),
    Header('Cache-Control', 'public, max-age=30'),
    ApiOperation({ summary: 'Get published buffet menu sections and items' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BuffetsController.prototype, "menu", null);
__decorate([
    Get(':kind'),
    Header('Cache-Control', 'public, max-age=30'),
    ApiOperation({ summary: 'Browse live buffets, published menus, or partner hotels' }),
    __param(0, Param('kind')),
    __param(1, Query('after')),
    __param(2, Query('city')),
    __param(3, Query('foodType')),
    __param(4, Query('type')),
    __param(5, Query('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], BuffetsController.prototype, "browse", null);
BuffetsController = __decorate([
    ApiTags('Listings: Dining & Buffets'),
    Controller('listings/dining'),
    __metadata("design:paramtypes", [ListingsMongoService])
], BuffetsController);
export { BuffetsController };
//# sourceMappingURL=buffets.controller.js.map