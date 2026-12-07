import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { ZodValidationPipe } from '../../../common/validation/index.js';
import {
  CurrentUserId,
  JwtAuthGuard,
} from '../../../platform/authentication/index.js';
import {
  PlatformAdminGuard,
  RequirePlatformPermissions,
} from '../../admin/authorization/admin-authorization.js';
import {
  ListingsMediaService,
  type UploadedImageAsset,
} from '../application/listings-media.service.js';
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

const imageFilter = (
  _request: unknown,
  file: { mimetype: string },
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
  callback(
    ok
      ? null
      : new BadRequestException('Only JPEG, PNG, and WebP images are allowed'),
    ok,
  );
};

function serviceDates(input: z.infer<typeof service>) {
  if (input.endTime <= input.startTime) {
    throw new BadRequestException('End time must follow start time');
  }
  const expiresAt = new Date(input.date + 'T' + input.endTime + ':00+05:30');
  if (['live', 'scheduled'].includes(input.status) && expiresAt <= new Date()) {
    throw new BadRequestException(
      'Choose an upcoming service before publishing',
    );
  }
  return { date: new Date(input.date), expiresAt };
}

@ApiTags('Platform Admin: Dining & Buffets')
@ApiBearerAuth('JWT')
@Controller('admin/dining')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@RequirePlatformPermissions('inventory.write')
export class DiningAdminController {
  constructor(
    private readonly mongo: ListingsMongoService,
    private readonly media: ListingsMediaService,
  ) {}

  @Post('upload-image')
  @ApiOperation({ summary: 'Upload a buffet or menu item image to Cloudinary' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
      fileFilter: imageFilter,
    }),
  )
  async uploadImage(
    @CurrentUserId() actor: string,
    @UploadedFile() file: UploadedImageAsset | undefined,
  ) {
    if (!file) throw new BadRequestException('An image file is required');
    const res = await this.media.uploadPhotos(actor, [file], 'pginfo/dining');
    return res.items[0];
  }

  @Get('hotels')
  @ApiOperation({ summary: 'List partner hotels for buffet management' })
  async listHotels(@Query('all') all?: string) {
    return this.mongo.wrap(async () => {
      const filter =
        all === 'true' ? {} : { status: 'approved', isActive: true };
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

  @Get()
  @ApiOperation({ summary: 'List buffets with hotel & menu summary for admin' })
  async list(
    @Query('after') after?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('foodType') foodType?: string,
    @Query('hotelId') hotelId?: string,
    @Query('search') search?: string,
  ) {
    if (after !== undefined && after !== '' && !/^[a-f\d]{24}$/i.test(after)) {
      throw new BadRequestException('Invalid cursor');
    }
    if (hotelId !== undefined && hotelId !== '' && !/^[a-f\d]{24}$/i.test(hotelId)) {
      throw new BadRequestException('Invalid hotelId');
    }

    return this.mongo.wrap(async () => {
      const match: Record<string, unknown> = {};
      if (after) match._id = { $lt: new ObjectId(after) };
      if (status) match.status = status;
      if (type) match.type = type;
      if (foodType) match.foodType = foodType;
      if (hotelId) match.hotel = new ObjectId(hotelId);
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
        const menuItemCount = sections.reduce(
          (sum: number, s: { items?: unknown[] }) =>
            sum + (Array.isArray(s?.items) ? s.items.length : 0),
          0,
        );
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

  @Get(':id')
  @ApiOperation({ summary: 'Get full buffet detail including menu and hotel' })
  async detail(@Param('id') id: string) {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new BadRequestException('Invalid buffet');
    }
    return this.mongo.wrap(async () => {
      const buffet = await this.mongo
        .collection('buffets')
        .findOne({ _id: new ObjectId(id) });
      if (!buffet) throw new NotFoundException('Buffet not found');

      const [hotel, menu] = await Promise.all([
        buffet.hotel
          ? this.mongo.collection('hotels').findOne(
              { _id: buffet.hotel },
              {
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
              },
            )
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

  @Post()
  @ApiOperation({ summary: 'Create a new buffet' })
  async create(
    @Body(new ZodValidationPipe(create)) input: z.infer<typeof create>,
    @CurrentUserId() actor: string,
  ) {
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
      cuisine:
        input.cuisine && input.cuisine.length > 0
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

  @Patch(':id')
  @ApiOperation({ summary: 'Update buffet details and images' })
  async edit(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(edit)) input: z.infer<typeof edit>,
    @CurrentUserId() actor: string,
  ) {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new BadRequestException('Invalid buffet');
    }
    const { updatedAt, ...changes } = input;
    const now = new Date();
    const setPayload: Record<string, unknown> = {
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
      .collection<{
        updatedAt: Date;
        reservedCount: number;
        __v: number;
        statusHistory: {
          status: string;
          changedAt: Date;
          platformAdminId: string;
        }[];
      }>('buffets')
      .updateOne(
        {
          _id: new ObjectId(id),
          updatedAt: new Date(updatedAt),
          reservedCount: { $lte: input.maxCapacity },
        },
        {
          $set: setPayload,
          $inc: { __v: 1 },
          $push: {
            statusHistory: {
              status: input.status,
              changedAt: now,
              platformAdminId: actor,
            },
          },
        },
      );
    if (!result.matchedCount) {
      throw new ConflictException(
        'Reload this buffet and check its reserved capacity',
      );
    }
    return { id };
  }

  @Put(':id/menu')
  @ApiOperation({ summary: 'Create or update buffet menu sections & dish images' })
  async upsertMenu(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(upsertMenuSchema))
    input: z.infer<typeof upsertMenuSchema>,
  ) {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new BadRequestException('Invalid buffet');
    }
    return this.mongo.wrap(async () => {
      const buffet = await this.mongo
        .collection('buffets')
        .findOne({ _id: new ObjectId(id) });
      if (!buffet) throw new NotFoundException('Buffet not found');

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
        await this.mongo.collection('buffetmenus').updateOne(
          { _id: existing._id },
          {
            $set: {
              sections: normalizedSections,
              isPublished: input.isPublished,
              lastPublishedAt: input.isPublished
                ? now
                : (existing.lastPublishedAt ?? null),
              updatedAt: now,
            },
            $inc: { __v: 1 },
          },
        );
      } else {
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

      const itemCount = normalizedSections.reduce(
        (sum, s) => sum + s.items.length,
        0,
      );
      return {
        buffetId: id,
        isPublished: input.isPublished,
        sectionCount: normalizedSections.length,
        itemCount,
      };
    });
  }
}
