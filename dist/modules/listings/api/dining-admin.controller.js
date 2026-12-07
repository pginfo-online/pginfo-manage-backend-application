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
import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import { CurrentUserId, JwtAuthGuard, } from '../../../platform/authentication/index.js';
import { PlatformAdminGuard, RequirePlatformPermissions, } from '../../admin/authorization/admin-authorization.js';
import { ListingsMediaService, } from '../application/listings-media.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
const diningImageSchema = z.object({
    url: z.string().url().max(1000),
    publicId: z.string().max(300).optional().default(''),
    isMain: z.boolean().optional().default(false),
    caption: z.string().trim().max(200).optional().default(''),
});
const details = z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1500).optional(),
    pricePerPerson: z.number().nonnegative().max(1000000),
    originalPrice: z.number().nonnegative().max(1000000).nullable().optional(),
    maxCapacity: z.number().int().positive().max(100000),
    cuisine: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
    images: z.array(diningImageSchema).max(10).optional(),
    status: z.enum([
        'scheduled',
        'live',
        'draft',
        'paused',
        'submitted',
        'completed',
        'rejected',
    ]),
});
const service = details.extend({
    date: z.string().date(),
    type: z.enum(['breakfast', 'lunch', 'dinner']),
    foodType: z.enum(['veg', 'non-veg', 'both']),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
const create = service.extend({
    hotel: z.string().regex(/^[a-f\d]{24}$/i),
});
const edit = service.extend({
    updatedAt: z.string().datetime(),
});
const menuItemImageSchema = z
    .object({
    url: z.string().url().max(1000),
    publicId: z.string().max(300).optional().default(''),
})
    .nullable()
    .optional();
const menuItemSchema = z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional().default(''),
    isVeg: z.boolean().optional().default(true),
    isSpicy: z.boolean().optional().default(false),
    isSignature: z.boolean().optional().default(false),
    isAvailable: z.boolean().optional().default(true),
    order: z.number().int().min(0).max(9999).optional().default(0),
    image: menuItemImageSchema,
});
const menuSectionSchema = z.object({
    sectionName: z.string().trim().min(1).max(80),
    icon: z.string().trim().max(16).optional().default('🍽️'),
    order: z.number().int().min(0).max(9999).optional().default(0),
    items: z.array(menuItemSchema).max(100),
});
const upsertMenuSchema = z.object({
    isPublished: z.boolean().default(true),
    sections: z.array(menuSectionSchema).max(30),
});
const imageFilter = (_request, file, callback) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    callback(ok
        ? null
        : new BadRequestException('Only JPEG, PNG, and WebP images are allowed'), ok);
};
function serviceDates(input) {
    if (input.endTime <= input.startTime) {
        throw new BadRequestException('End time must follow start time');
    }
    const expiresAt = new Date(input.date + 'T' + input.endTime + ':00+05:30');
    if (['live', 'scheduled'].includes(input.status) && expiresAt <= new Date()) {
        throw new BadRequestException('Choose an upcoming service before publishing');
    }
    return { date: new Date(input.date), expiresAt };
}
let DiningAdminController = class DiningAdminController {
    mongo;
    media;
    constructor(mongo, media) {
        this.mongo = mongo;
        this.media = media;
    }
    async uploadImage(actor, file) {
        if (!file)
            throw new BadRequestException('An image file is required');
        const res = await this.media.uploadPhotos(actor, [file], 'pginfo/dining');
        return res.items[0];
    }
    async listHotels(all) {
        return this.mongo.wrap(async () => {
            const filter = all === 'true' ? {} : { status: 'approved', isActive: true };
            const items = await this.mongo
                .collection('hotels')
                .find(filter, {
                projection: {
                    name: 1,
                    tagline: 1,
                    city: 1,
                    area: 1,
                    address: 1,
                    logo: 1,
                    coverImage: 1,
                    cuisine: 1,
                    foodType: 1,
                    seatingCapacity: 1,
                    avgRating: 1,
                    reviewCount: 1,
                    status: 1,
                    isActive: 1,
                    activeBuffets: 1,
                    totalBuffets: 1,
                    contactPhone: 1,
                },
            })
                .sort({ name: 1 })
                .limit(100)
                .toArray();
            return { items };
        });
    }
    async list(after, status, type, foodType, hotelId, search) {
        if (after !== undefined && after !== '' && !/^[a-f\d]{24}$/i.test(after)) {
            throw new BadRequestException('Invalid cursor');
        }
        if (hotelId !== undefined && hotelId !== '' && !/^[a-f\d]{24}$/i.test(hotelId)) {
            throw new BadRequestException('Invalid hotelId');
        }
        return this.mongo.wrap(async () => {
            const match = {};
            if (after)
                match._id = { $lt: new ObjectId(after) };
            if (status)
                match.status = status;
            if (type)
                match.type = type;
            if (foodType)
                match.foodType = foodType;
            if (hotelId)
                match.hotel = new ObjectId(hotelId);
            if (search?.trim()) {
                const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                match.$or = [
                    { name: { $regex: escaped, $options: 'i' } },
                    { city: { $regex: escaped, $options: 'i' } },
                    { area: { $regex: escaped, $options: 'i' } },
                ];
            }
            const rows = await this.mongo
                .collection('buffets')
                .aggregate([
                { $match: match },
                { $sort: { _id: -1 } },
                { $limit: 31 },
                {
                    $lookup: {
                        from: 'hotels',
                        localField: 'hotel',
                        foreignField: '_id',
                        pipeline: [
                            { $project: { name: 1, city: 1, area: 1, logo: 1, coverImage: 1 } },
                        ],
                        as: 'venue',
                    },
                },
                {
                    $lookup: {
                        from: 'buffetmenus',
                        localField: '_id',
                        foreignField: 'buffet',
                        pipeline: [
                            {
                                $project: {
                                    isPublished: 1,
                                    sections: 1,
                                },
                            },
                        ],
                        as: 'menuDoc',
                    },
                },
                {
                    $project: {
                        name: 1,
                        description: 1,
                        hotel: 1,
                        city: 1,
                        area: 1,
                        date: 1,
                        startTime: 1,
                        endTime: 1,
                        expiresAt: 1,
                        foodType: 1,
                        type: 1,
                        pricePerPerson: 1,
                        originalPrice: 1,
                        maxCapacity: 1,
                        reservedCount: 1,
                        cuisine: 1,
                        images: 1,
                        status: 1,
                        isActive: 1,
                        updatedAt: 1,
                        hotelName: { $arrayElemAt: ['$venue.name', 0] },
                        hotelLogo: { $arrayElemAt: ['$venue.logo', 0] },
                        hotelCoverImage: { $arrayElemAt: ['$venue.coverImage', 0] },
                        menuPublished: {
                            $ifNull: [{ $arrayElemAt: ['$menuDoc.isPublished', 0] }, false],
                        },
                        menuSections: {
                            $ifNull: [{ $arrayElemAt: ['$menuDoc.sections', 0] }, []],
                        },
                    },
                },
            ])
                .toArray();
            const items = rows.slice(0, 30).map((row) => {
                const sections = Array.isArray(row.menuSections) ? row.menuSections : [];
                const menuItemCount = sections.reduce((sum, s) => sum + (Array.isArray(s?.items) ? s.items.length : 0), 0);
                return {
                    ...row,
                    menuSectionCount: sections.length,
                    menuItemCount,
                    menuSections: undefined,
                };
            });
            return {
                items,
                next: rows.length > 30 ? String(rows[29]._id) : null,
            };
        });
    }
    async detail(id) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid buffet');
        }
        return this.mongo.wrap(async () => {
            const buffet = await this.mongo
                .collection('buffets')
                .findOne({ _id: new ObjectId(id) });
            if (!buffet)
                throw new NotFoundException('Buffet not found');
            const [hotel, menu] = await Promise.all([
                buffet.hotel
                    ? this.mongo.collection('hotels').findOne({ _id: buffet.hotel }, {
                        projection: {
                            name: 1,
                            tagline: 1,
                            city: 1,
                            area: 1,
                            address: 1,
                            logo: 1,
                            coverImage: 1,
                            contactPhone: 1,
                        },
                    })
                    : null,
                this.mongo.collection('buffetmenus').findOne({ buffet: buffet._id }),
            ]);
            return {
                buffet,
                hotel,
                menu: menu
                    ? {
                        _id: menu._id,
                        isPublished: Boolean(menu.isPublished),
                        lastPublishedAt: menu.lastPublishedAt ?? null,
                        sections: Array.isArray(menu.sections) ? menu.sections : [],
                    }
                    : {
                        isPublished: false,
                        lastPublishedAt: null,
                        sections: [],
                    },
            };
        });
    }
    async create(input, actor) {
        const hotel = await this.mongo.collection('hotels').findOne({
            _id: new ObjectId(input.hotel),
            status: 'approved',
            isActive: true,
        });
        if (!hotel) {
            throw new BadRequestException('Select an active approved hotel');
        }
        const now = new Date();
        const dates = serviceDates(input);
        const result = await this.mongo.collection('buffets').insertOne({
            ...input,
            description: input.description ?? '',
            originalPrice: input.originalPrice ?? null,
            hotel: hotel._id,
            owner: hotel.owner,
            city: hotel.city,
            area: hotel.area,
            ...dates,
            isActive: !['completed', 'rejected'].includes(input.status),
            cuisine: input.cuisine && input.cuisine.length > 0
                ? input.cuisine
                : (hotel.cuisine ?? []),
            images: input.images ?? [],
            isWeeklyPlan: false,
            reservedCount: 0,
            views: 0,
            reservations: 0,
            createdAt: now,
            updatedAt: now,
            __v: 0,
            statusHistory: [
                { status: input.status, platformAdminId: actor, changedAt: now },
            ],
        });
        return { id: String(result.insertedId) };
    }
    async edit(id, input, actor) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid buffet');
        }
        const { updatedAt, ...changes } = input;
        const now = new Date();
        const setPayload = {
            ...changes,
            ...serviceDates(input),
            isActive: !['completed', 'rejected'].includes(input.status),
            updatedAt: now,
        };
        if (changes.images === undefined) {
            delete setPayload.images;
        }
        if (changes.cuisine === undefined) {
            delete setPayload.cuisine;
        }
        if (changes.description === undefined) {
            delete setPayload.description;
        }
        const result = await this.mongo
            .collection('buffets')
            .updateOne({
            _id: new ObjectId(id),
            updatedAt: new Date(updatedAt),
            reservedCount: { $lte: input.maxCapacity },
        }, {
            $set: setPayload,
            $inc: { __v: 1 },
            $push: {
                statusHistory: {
                    status: input.status,
                    changedAt: now,
                    platformAdminId: actor,
                },
            },
        });
        if (!result.matchedCount) {
            throw new ConflictException('Reload this buffet and check its reserved capacity');
        }
        return { id };
    }
    async upsertMenu(id, input) {
        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new BadRequestException('Invalid buffet');
        }
        return this.mongo.wrap(async () => {
            const buffet = await this.mongo
                .collection('buffets')
                .findOne({ _id: new ObjectId(id) });
            if (!buffet)
                throw new NotFoundException('Buffet not found');
            const now = new Date();
            const normalizedSections = input.sections.map((section, sIdx) => ({
                _id: new ObjectId(),
                sectionName: section.sectionName,
                icon: section.icon || '🍽️',
                order: section.order ?? sIdx,
                items: section.items.map((item, iIdx) => ({
                    _id: new ObjectId(),
                    name: item.name,
                    description: item.description ?? '',
                    isVeg: item.isVeg ?? true,
                    isSpicy: item.isSpicy ?? false,
                    isSignature: item.isSignature ?? false,
                    isAvailable: item.isAvailable ?? true,
                    order: item.order ?? iIdx,
                    ...(item.image?.url
                        ? {
                            image: {
                                url: item.image.url,
                                publicId: item.image.publicId ?? '',
                            },
                        }
                        : {}),
                })),
            }));
            const existing = await this.mongo
                .collection('buffetmenus')
                .findOne({ buffet: buffet._id });
            if (existing) {
                await this.mongo.collection('buffetmenus').updateOne({ _id: existing._id }, {
                    $set: {
                        sections: normalizedSections,
                        isPublished: input.isPublished,
                        lastPublishedAt: input.isPublished
                            ? now
                            : (existing.lastPublishedAt ?? null),
                        updatedAt: now,
                    },
                    $inc: { __v: 1 },
                });
            }
            else {
                await this.mongo.collection('buffetmenus').insertOne({
                    buffet: buffet._id,
                    hotel: buffet.hotel,
                    owner: buffet.owner,
                    sections: normalizedSections,
                    isPublished: input.isPublished,
                    lastPublishedAt: input.isPublished ? now : null,
                    createdAt: now,
                    updatedAt: now,
                    __v: 0,
                });
            }
            const itemCount = normalizedSections.reduce((sum, s) => sum + s.items.length, 0);
            return {
                buffetId: id,
                isPublished: input.isPublished,
                sectionCount: normalizedSections.length,
                itemCount,
            };
        });
    }
};
__decorate([
    Post('upload-image'),
    ApiOperation({ summary: 'Upload a buffet or menu item image to Cloudinary' }),
    ApiConsumes('multipart/form-data'),
    UseInterceptors(FileInterceptor('file', {
        limits: { fileSize: 8 * 1024 * 1024, files: 1 },
        fileFilter: imageFilter,
    })),
    __param(0, CurrentUserId()),
    __param(1, UploadedFile()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "uploadImage", null);
__decorate([
    Get('hotels'),
    ApiOperation({ summary: 'List partner hotels for buffet management' }),
    __param(0, Query('all')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "listHotels", null);
__decorate([
    Get(),
    ApiOperation({ summary: 'List buffets with hotel & menu summary for admin' }),
    __param(0, Query('after')),
    __param(1, Query('status')),
    __param(2, Query('type')),
    __param(3, Query('foodType')),
    __param(4, Query('hotelId')),
    __param(5, Query('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "list", null);
__decorate([
    Get(':id'),
    ApiOperation({ summary: 'Get full buffet detail including menu and hotel' }),
    __param(0, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "detail", null);
__decorate([
    Post(),
    ApiOperation({ summary: 'Create a new buffet' }),
    __param(0, Body(new ZodValidationPipe(create))),
    __param(1, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, String]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "create", null);
__decorate([
    Patch(':id'),
    ApiOperation({ summary: 'Update buffet details and images' }),
    __param(0, Param('id')),
    __param(1, Body(new ZodValidationPipe(edit))),
    __param(2, CurrentUserId()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, String]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "edit", null);
__decorate([
    Put(':id/menu'),
    ApiOperation({ summary: 'Create or update buffet menu sections & dish images' }),
    __param(0, Param('id')),
    __param(1, Body(new ZodValidationPipe(upsertMenuSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0]),
    __metadata("design:returntype", Promise)
], DiningAdminController.prototype, "upsertMenu", null);
DiningAdminController = __decorate([
    ApiTags('Platform Admin: Dining & Buffets'),
    ApiBearerAuth('JWT'),
    Controller('admin/dining'),
    UseGuards(JwtAuthGuard, PlatformAdminGuard),
    RequirePlatformPermissions('inventory.write'),
    __metadata("design:paramtypes", [ListingsMongoService,
        ListingsMediaService])
], DiningAdminController);
export { DiningAdminController };
//# sourceMappingURL=dining-admin.controller.js.map