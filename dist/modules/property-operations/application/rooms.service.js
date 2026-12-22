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
var RoomsService_1;
import { invalidatePropertyLists } from './property-list-cache.js';
import { compareFloors, compareNatural } from './room-sort.js';
import { Injectable, Logger, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { NotFoundError, ConflictError } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { Prisma, SharingType } from '@prisma/client';
import { REDIS_CLIENT } from '../../../platform/cache/index.js';
const SHARING_BED_COUNT = {
    SINGLE: 1,
    DOUBLE: 2,
    TRIPLE: 3,
    FOUR_SHARING: 4,
    FIVE_SHARING: 5,
    SIX_SHARING: 6,
    SEVEN_SHARING: 7,
    EIGHT_SHARING: 8,
    NINE_SHARING: 9,
    TEN_SHARING: 10,
};
function generateBedName(usedNames, index) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let cursor = index;
    while (true) {
        const candidate = cursor < letters.length ? `Bed${letters[cursor]}` : `Bed${cursor + 1}`;
        if (!usedNames.has(candidate.toLowerCase())) {
            usedNames.add(candidate.toLowerCase());
            return candidate;
        }
        cursor++;
    }
}
let RoomsService = RoomsService_1 = class RoomsService {
    prisma;
    redis;
    logger = new Logger(RoomsService_1.name);
    constructor(prisma, redis) {
        this.prisma = prisma;
        this.redis = redis;
    }
    async getCached(key) {
        if (this.redis?.status !== 'ready')
            return null;
        try {
            const data = await this.redis.get(key);
            return data ? JSON.parse(data) : null;
        }
        catch {
            return null;
        }
    }
    async setCached(key, data, ttlSeconds = 180) {
        if (this.redis?.status !== 'ready')
            return;
        try {
            await this.redis.set(key, JSON.stringify(data), 'EX', ttlSeconds);
        }
        catch (err) {
            this.logger.warn(`Redis set error for ${key}: ${err.message}`);
        }
    }
    async invalidateRoomCache(propertyId, orgId) {
        if (this.redis?.status !== 'ready')
            return;
        try {
            await Promise.all([
                this.redis.del(`property:stats:${propertyId}:${orgId}`, `property:stats:all:${orgId}`),
                invalidatePropertyLists(this.redis, orgId),
            ]);
        }
        catch (err) {
            this.logger.warn(`Redis invalidation error: ${err.message}`);
        }
    }
    logAudit(data) {
        if (this.prisma.auditLog?.create) {
            void Promise.resolve(this.prisma.auditLog.create({
                data: {
                    ...data,
                    metadata: (data.metadata ?? undefined),
                },
            })).catch((err) => this.logger.warn(`Failed to write audit log: ${err?.message ?? err}`));
        }
    }
    async create(propertyId, dto, orgId, userId) {
        const [property, existing] = await Promise.all([
            this.prisma.property.findFirst({
                where: { id: propertyId, organizationId: orgId },
                select: { id: true },
            }),
            this.prisma.room.findUnique({
                where: {
                    propertyId_roomNumber: { propertyId, roomNumber: dto.roomNumber },
                },
                select: { id: true },
            }),
        ]);
        if (!property) {
            throw new NotFoundError('Property', propertyId);
        }
        if (existing) {
            throw new ConflictError(`Room '${dto.roomNumber}' already exists in this property`);
        }
        const bedNames = dto.bedNames && dto.bedNames.length > 0
            ? dto.bedNames
            : dto.initialBedCount && dto.initialBedCount > 0
                ? Array.from({ length: dto.initialBedCount }, (_, i) => {
                    const bedLetters = [
                        'A',
                        'B',
                        'C',
                        'D',
                        'E',
                        'F',
                        'G',
                        'H',
                        'I',
                        'J',
                        'K',
                        'L',
                    ];
                    return `Bed${bedLetters[i] ?? `${i + 1}`}`;
                })
                : [];
        const bedsData = bedNames.map((name) => ({
            organizationId: orgId,
            bedNumber: name,
            status: 'AVAILABLE',
            rentAmount: dto.bedRents && dto.bedRents[name] ? dto.bedRents[name] : null,
        }));
        const room = await this.prisma.room.create({
            data: {
                propertyId,
                organizationId: orgId,
                roomNumber: dto.roomNumber,
                floor: dto.floor,
                sharingType: dto.sharingType,
                rentAmount: dto.rentAmount,
                amenities: dto.amenities,
                typeTags: dto.typeTags ?? [],
                description: dto.description,
                unitType: dto.unitType || 'Room',
                gender: dto.gender || 'UNISEX',
                remarks: dto.remarks,
                lockInPeriod: dto.lockInPeriod || 'No Lock-in',
                dailyStayMinPaise: dto.dailyStayMinPaise,
                dailyStayMaxPaise: dto.dailyStayMaxPaise,
                areaSqft: dto.areaSqft,
                isDisabledForRent: dto.isDisabledForRent ?? false,
                isPublished: dto.isPublished ?? true,
                images: dto.images ?? [],
                isVerified: dto.isVerified ?? true,
                availableFrom: dto.availableFrom,
                beds: bedsData.length > 0 ? { create: bedsData } : undefined,
            },
            include: {
                beds: {
                    where: { status: { not: 'ARCHIVED' } },
                    select: {
                        id: true,
                        bedNumber: true,
                        isDisabledForRent: true,
                        status: true,
                        rentAmount: true,
                    },
                    orderBy: { bedNumber: 'asc' },
                },
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId,
            userId,
            action: 'room.create',
            entityType: 'Room',
            entityId: room.id,
            metadata: { roomNumber: room.roomNumber, floor: room.floor, rentAmount: room.rentAmount },
        });
        await this.invalidateRoomCache(propertyId, orgId);
        return room;
    }
    async floors(propertyId, organizationId) {
        const rows = await this.prisma.room.groupBy({
            by: ['floor'], where: { propertyId, organizationId, status: { not: 'ARCHIVED' } }, orderBy: { floor: 'asc' },
        });
        return rows.map((row) => row.floor).sort(compareFloors);
    }
    async findAll(propertyId, orgId, query) {
        const vacant = { status: 'AVAILABLE', isDisabledForRent: false };
        const held = { status: { in: ['OCCUPIED', 'RESERVED'] } };
        const propertyScope = query?.propertyIds?.length
            ? { propertyId: { in: query.propertyIds } }
            : propertyId
                ? { propertyId }
                : {};
        const where = {
            ...propertyScope,
            organizationId: orgId,
            status: query?.status ?? (query?.statuses ? { in: query.statuses } : { not: 'ARCHIVED' }),
            ...(query?.sharingType ? { sharingType: query.sharingType } : query?.sharingTypes ? { sharingType: { in: query.sharingTypes } } : {}),
            ...(query?.gender ? { gender: query.gender } : query?.genders ? { gender: { in: query.genders } } : {}),
            ...(query?.floor ? { floor: query.floor } : {}),
            ...(query?.typeTags?.length ? { typeTags: { hasSome: query.typeTags } } : {}),
            ...(query?.unitType ? { unitType: query.unitType } : query?.unitTypes?.length ? { unitType: { in: query.unitTypes } } : {}),
            ...(query?.published ? { isPublished: query.published === 'true' } : {}),
            ...(query?.search ? { roomNumber: { contains: query.search, mode: 'insensitive' } } : {}),
        };
        const filters = [];
        if (query?.vacancy === 'VACANT') {
            filters.push({
                isDisabledForRent: false,
                status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                beds: { some: vacant },
            });
        }
        else if (query?.vacancy) {
            filters.push({
                OR: [
                    { isDisabledForRent: true },
                    { status: 'UNDER_MAINTENANCE' },
                    { beds: { none: vacant } },
                ],
            });
            if (query.vacancy === 'FULL')
                filters.push({ beds: { some: { status: { not: 'ARCHIVED' } } } });
        }
        if (query?.vacancyTypes?.length) {
            const vacancyOr = [];
            for (const vt of query.vacancyTypes) {
                if (vt === 'VACANT_ROOMS') {
                    vacancyOr.push({
                        isDisabledForRent: false,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                        beds: { some: { status: { not: 'ARCHIVED' } }, none: held },
                    });
                }
                else if (vt === 'OCCUPIED_ROOMS') {
                    vacancyOr.push({
                        beds: {
                            some: { status: { not: 'ARCHIVED' } },
                            none: { status: { notIn: ['OCCUPIED', 'RESERVED', 'ARCHIVED'] } },
                        },
                    });
                }
                else if (vt === 'SEMI_VACANT_ROOMS') {
                    vacancyOr.push({
                        isDisabledForRent: false,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                        AND: [{ beds: { some: held } }, { beds: { some: vacant } }],
                    });
                }
                else if (vt === 'VACANT_BEDS') {
                    vacancyOr.push({
                        isDisabledForRent: false,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                        beds: { some: vacant },
                    });
                }
                else if (vt === 'OCCUPIED_BEDS') {
                    vacancyOr.push({ beds: { some: held } });
                }
            }
            if (vacancyOr.length)
                filters.push({ OR: vacancyOr });
        }
        if (query?.roomStatuses?.length) {
            const statusOr = [];
            for (const rs of query.roomStatuses) {
                if (rs === 'DISABLED_FOR_RENT') {
                    statusOr.push({ isDisabledForRent: true });
                }
                else if (rs === 'UNDER_EVICTION') {
                    statusOr.push({ residents: { some: { status: 'NOTICE_PERIOD' } } });
                }
                else if (rs === 'NEW_BOOKINGS') {
                    statusOr.push({
                        OR: [
                            { beds: { some: { bookings: { some: { status: 'CONFIRMED' } } } } },
                            { residents: { some: { status: 'PENDING_MOVE_IN' } } },
                        ],
                    });
                }
                else if (rs === 'UNPAID_DUES') {
                    statusOr.push({
                        residents: {
                            some: {
                                status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                                billingRecords: {
                                    some: {
                                        status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
                                    },
                                },
                            },
                        },
                    });
                }
            }
            if (statusOr.length)
                filters.push({ OR: statusOr });
        }
        if (query?.inventory && query.search) {
            delete where.roomNumber;
            const contains = { contains: query.search, mode: 'insensitive' };
            const sharing = Object.values(SharingType).filter(type => type.toLowerCase().includes(query.search.toLowerCase()));
            filters.push({ OR: [{ roomNumber: contains }, { remarks: contains }, { floor: contains }, { sharingType: { in: sharing } }] });
        }
        if (query?.verified)
            filters.push({ isVerified: false });
        if (query?.renting === 'UNPUBLISHED')
            filters.push({ isPublished: false });
        else if (query?.renting)
            filters.push({ isDisabledForRent: query.renting === 'DISABLED' });
        if (query?.occupancy === 'EMPTY' || query?.occupancy === 'PARTIAL') {
            filters.push({ isDisabledForRent: false, status: { not: 'UNDER_MAINTENANCE' }, beds: { some: vacant } });
        }
        if (query?.occupancy === 'EMPTY')
            filters.push({ beds: { none: held } });
        else if (query?.occupancy)
            filters.push({ beds: { some: held } });
        if (query?.occupancy === 'FULL')
            filters.push({ beds: { none: { status: { notIn: ['OCCUPIED', 'RESERVED', 'ARCHIVED'] } } } });
        const scopedWhere = filters.length ? { AND: [where, ...filters] } : where;
        const include = {
            property: {
                select: { id: true, name: true, type: true, timezone: true },
            },
            beds: {
                where: { status: { not: 'ARCHIVED' } },
                select: {
                    id: true,
                    bedNumber: true,
                    isDisabledForRent: true,
                    status: true,
                },
            },
        };
        const withSortedBeds = (room) => ({
            ...room,
            beds: [...room.beds].sort((a, b) => compareNatural(a.bedNumber, b.bedNumber)),
        });
        const direction = query?.direction === 'desc' ? -1 : 1;
        const order = query?.order ?? 'roomNumber';
        const compare = (a, b) => {
            if (order === 'rentAmount') {
                const difference = (a.rentAmount - b.rentAmount) * direction;
                if (difference !== 0)
                    return difference;
            }
            else if (order === 'status') {
                const occupancy = ((a._count?.beds ?? 0) - (b._count?.beds ?? 0)) * direction;
                if (occupancy !== 0)
                    return occupancy;
                const status = compareNatural(a.status, b.status) * direction;
                if (status !== 0)
                    return status;
            }
            const floor = compareFloors(a.floor, b.floor);
            if (floor !== 0)
                return floor;
            return compareNatural(a.roomNumber, b.roomNumber) * direction || a.id.localeCompare(b.id);
        };
        if (!query) {
            const rooms = await this.prisma.room.findMany({
                where: scopedWhere,
                include,
            });
            return rooms.sort(compare).map(withSortedBeds);
        }
        return this.prisma.$transaction(async (tx) => {
            const keys = await tx.room.findMany({
                where: scopedWhere,
                select: {
                    id: true,
                    floor: true,
                    roomNumber: true,
                    rentAmount: true,
                    status: true,
                    ...(order === 'status' ? {
                        _count: { select: { beds: { where: held } } },
                    } : {}),
                },
            });
            const start = (query.page - 1) * query.limit;
            const ids = keys.sort(compare).slice(start, start + query.limit).map((room) => room.id);
            const rooms = ids.length === 0 ? [] : await tx.room.findMany({
                where: { ...propertyScope, organizationId: orgId, id: { in: ids } },
                include,
            });
            const byId = new Map(rooms.map((room) => [room.id, withSortedBeds(room)]));
            const data = ids.flatMap((id) => {
                const room = byId.get(id);
                return room ? [room] : [];
            });
            return buildOffsetResponse(data, keys.length, query.page, query.limit);
        }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    }
    async findById(id, orgId) {
        const room = await this.prisma.room.findFirst({
            where: { id, organizationId: orgId },
            include: {
                property: {
                    select: {
                        id: true,
                        name: true,
                        type: true,
                        timezone: true,
                    },
                },
                beds: {
                    where: { status: { not: 'ARCHIVED' } },
                    include: {
                        residents: {
                            where: {
                                status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                            },
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                mobile: true,
                                status: true,
                                monthlyRent: true,
                                joiningDate: true,
                            },
                        },
                        bookings: {
                            where: { status: { in: ['CONFIRMED'] } },
                            select: {
                                id: true,
                                guestName: true,
                                guestMobile: true,
                                expectedMoveIn: true,
                                status: true,
                            },
                        },
                    },
                    orderBy: { bedNumber: 'asc' },
                },
            },
        });
        if (!room) {
            throw new NotFoundError('Room', id);
        }
        return room;
    }
    async update(id, dto, orgId, userId) {
        if (dto.status === 'ARCHIVED') {
            throw new ConflictError('Use the delete room action to archive a room');
        }
        const room = await this.prisma.room.findFirst({
            where: { id, organizationId: orgId },
            select: { id: true, propertyId: true, roomNumber: true, status: true },
        });
        if (!room) {
            throw new NotFoundError('Room', id);
        }
        if (dto.roomNumber && dto.roomNumber !== room.roomNumber) {
            const existing = await this.prisma.room.findUnique({
                where: {
                    propertyId_roomNumber: {
                        propertyId: room.propertyId,
                        roomNumber: dto.roomNumber,
                    },
                },
                select: { id: true },
            });
            if (existing) {
                throw new ConflictError(`Room '${dto.roomNumber}' already exists in this property`);
            }
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM rooms WHERE id = ${id}::uuid AND organization_id = ${orgId}::uuid FOR NO KEY UPDATE`;
            const targetBedCount = dto.sharingType
                ? SHARING_BED_COUNT[dto.sharingType]
                : undefined;
            let nextStatus = dto.status;
            if (targetBedCount !== undefined) {
                const allBeds = await tx.bed.findMany({
                    where: { roomId: id, organizationId: orgId },
                    include: {
                        residents: {
                            where: {
                                status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                            },
                            select: { id: true },
                        },
                        bookings: {
                            where: { status: 'CONFIRMED' },
                            select: { id: true },
                        },
                    },
                });
                const activeBeds = allBeds.filter((b) => b.status !== 'ARCHIVED');
                const archivedBeds = allBeds
                    .filter((b) => b.status === 'ARCHIVED')
                    .sort((a, b) => compareNatural(a.bedNumber, b.bedNumber));
                const usedNames = new Set(allBeds.map((b) => b.bedNumber.trim().toLowerCase()));
                if (targetBedCount > activeBeds.length) {
                    let toAdd = targetBedCount - activeBeds.length;
                    for (const bed of archivedBeds) {
                        if (toAdd <= 0)
                            break;
                        await tx.bed.update({
                            where: { id: bed.id },
                            data: { status: 'AVAILABLE', isDisabledForRent: false },
                        });
                        toAdd--;
                    }
                    if (toAdd > 0) {
                        const newBeds = Array.from({ length: toAdd }, () => ({
                            roomId: id,
                            organizationId: orgId,
                            bedNumber: generateBedName(usedNames, activeBeds.length),
                            status: 'AVAILABLE',
                        }));
                        await tx.bed.createMany({ data: newBeds });
                    }
                }
                else if (targetBedCount < activeBeds.length) {
                    const toRemove = activeBeds.length - targetBedCount;
                    const removable = activeBeds
                        .filter((b) => b.status === 'AVAILABLE' &&
                        b.residents.length === 0 &&
                        b.bookings.length === 0)
                        .sort((a, b) => compareNatural(b.bedNumber, a.bedNumber));
                    if (removable.length < toRemove) {
                        const protectedCount = activeBeds.length - removable.length;
                        throw new ConflictError(`Cannot reduce sharing type to ${targetBedCount} while ${protectedCount} beds are occupied, reserved, or booked. Move tenants or cancel bookings first.`);
                    }
                    await tx.bed.updateMany({
                        where: { id: { in: removable.slice(0, toRemove).map((b) => b.id) } },
                        data: { status: 'ARCHIVED' },
                    });
                }
                if (targetBedCount !== activeBeds.length &&
                    nextStatus === undefined &&
                    room.status !== 'UNDER_MAINTENANCE' &&
                    room.status !== 'ARCHIVED') {
                    const refreshedBeds = await tx.bed.findMany({
                        where: {
                            roomId: id,
                            organizationId: orgId,
                            status: { not: 'ARCHIVED' },
                        },
                        select: { status: true },
                    });
                    const occupied = refreshedBeds.filter((b) => b.status === 'OCCUPIED' || b.status === 'RESERVED').length;
                    nextStatus =
                        refreshedBeds.length === 0 || occupied === 0
                            ? 'AVAILABLE'
                            : occupied >= refreshedBeds.length
                                ? 'OCCUPIED'
                                : 'PARTIALLY_OCCUPIED';
                }
            }
            const saved = await tx.room.update({
                where: { id },
                data: {
                    ...dto,
                    ...(nextStatus !== undefined ? { status: nextStatus } : {}),
                },
                include: {
                    beds: {
                        where: { status: { not: 'ARCHIVED' } },
                        select: {
                            id: true,
                            bedNumber: true,
                            isDisabledForRent: true,
                            status: true,
                        },
                    },
                },
            });
            return {
                ...saved,
                beds: [...saved.beds].sort((a, b) => compareNatural(a.bedNumber, b.bedNumber)),
            };
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: room.propertyId,
            userId,
            action: 'room.update',
            entityType: 'Room',
            entityId: id,
            metadata: { roomNumber: updated.roomNumber, floor: updated.floor, rentAmount: updated.rentAmount },
        });
        await this.invalidateRoomCache(room.propertyId, orgId);
        return updated;
    }
    async archive(id, orgId, userId) {
        const room = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM rooms WHERE id = ${id}::uuid AND organization_id = ${orgId}::uuid FOR NO KEY UPDATE`;
            const [room, activeResidents, bookings] = await Promise.all([
                tx.room.findFirst({
                    where: { id, organizationId: orgId },
                    select: { id: true, propertyId: true },
                }),
                tx.resident.count({
                    where: {
                        organizationId: orgId,
                        roomId: id,
                        status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                    },
                }),
                tx.booking.count({
                    where: {
                        organizationId: orgId,
                        status: 'CONFIRMED',
                        OR: [{ roomId: id }, { bed: { roomId: id } }],
                    },
                }),
            ]);
            if (bookings)
                throw new ConflictError('Cancel or move confirmed bookings before archiving the room');
            if (!room) {
                throw new NotFoundError('Room', id);
            }
            if (activeResidents > 0) {
                throw new ConflictError(`Cannot archive room with ${activeResidents} active residents. Reallocate them first.`);
            }
            await tx.room.update({
                where: { id },
                data: { status: 'ARCHIVED' },
            });
            return room;
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: room.propertyId,
            userId,
            action: 'room.archive',
            entityType: 'Room',
            entityId: id,
        });
        await this.invalidateRoomCache(room.propertyId, orgId);
        return { success: true, message: 'Room archived successfully' };
    }
    async addBed(roomId, dto, orgId, userId) {
        const room = await this.prisma.room.findFirst({
            where: { id: roomId, organizationId: orgId },
            select: { id: true, roomNumber: true, propertyId: true },
        });
        if (!room) {
            throw new NotFoundError('Room', roomId);
        }
        const existing = await this.prisma.bed.findUnique({
            where: {
                roomId_bedNumber: {
                    roomId,
                    bedNumber: dto.bedNumber,
                },
            },
            select: { id: true },
        });
        if (existing) {
            throw new ConflictError(`Bed '${dto.bedNumber}' already exists in room '${room.roomNumber}'`);
        }
        const bed = await this.prisma.bed.create({
            data: {
                roomId,
                organizationId: orgId,
                bedNumber: dto.bedNumber,
                rentAmount: dto.rentAmount,
                isDisabledForRent: dto.isDisabledForRent ?? false,
                remarks: dto.remarks,
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: room.propertyId,
            userId,
            action: 'bed.create',
            entityType: 'Bed',
            entityId: bed.id,
            metadata: { bedNumber: bed.bedNumber, roomNumber: room.roomNumber },
        });
        await this.invalidateRoomCache(room.propertyId, orgId);
        return bed;
    }
    async updateBed(bedId, dto, orgId, userId) {
        const bed = await this.prisma.bed.findFirst({
            where: { id: bedId, organizationId: orgId },
            include: { room: { select: { id: true, propertyId: true } } },
        });
        if (!bed) {
            throw new NotFoundError('Bed', bedId);
        }
        if (dto.bedNumber && dto.bedNumber !== bed.bedNumber) {
            const existing = await this.prisma.bed.findUnique({
                where: {
                    roomId_bedNumber: {
                        roomId: bed.roomId,
                        bedNumber: dto.bedNumber,
                    },
                },
                select: { id: true },
            });
            if (existing) {
                throw new ConflictError(`Bed '${dto.bedNumber}' already exists in this room`);
            }
        }
        const updated = await this.prisma.bed.update({
            where: { id: bedId },
            data: dto,
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: bed.room.propertyId,
            userId,
            action: 'bed.update',
            entityType: 'Bed',
            entityId: bedId,
            metadata: { bedNumber: updated.bedNumber },
        });
        await this.invalidateRoomCache(bed.room.propertyId, orgId);
        return updated;
    }
    async archiveBed(bedId, orgId, userId) {
        const [bed, activeResident] = await Promise.all([
            this.prisma.bed.findFirst({
                where: { id: bedId, organizationId: orgId },
                include: { room: { select: { id: true, propertyId: true } } },
            }),
            this.prisma.resident.findFirst({
                where: {
                    bedId,
                    status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                },
                select: { firstName: true },
            }),
        ]);
        if (!bed) {
            throw new NotFoundError('Bed', bedId);
        }
        if (activeResident) {
            throw new ConflictError(`Cannot archive occupied bed (Resident: ${activeResident.firstName}). Please reallocate first.`);
        }
        await this.prisma.bed.update({
            where: { id: bedId },
            data: { status: 'ARCHIVED' },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: bed.room.propertyId,
            userId,
            action: 'bed.archive',
            entityType: 'Bed',
            entityId: bedId,
            metadata: { bedNumber: bed.bedNumber },
        });
        await this.invalidateRoomCache(bed.room.propertyId, orgId);
        return { success: true, message: 'Bed archived successfully' };
    }
    async toggleDisableRent(id, orgId, userId) {
        const room = await this.prisma.room.findFirst({
            where: { id, organizationId: orgId },
            select: { id: true, isDisabledForRent: true, propertyId: true },
        });
        if (!room) {
            throw new NotFoundError('Room', id);
        }
        const updated = await this.prisma.room.update({
            where: { id },
            data: { isDisabledForRent: !room.isDisabledForRent },
            include: {
                beds: {
                    where: { status: { not: 'ARCHIVED' } },
                    select: {
                        id: true,
                        bedNumber: true,
                        isDisabledForRent: true,
                        status: true,
                    },
                    orderBy: { bedNumber: 'asc' },
                },
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: room.propertyId,
            userId,
            action: updated.isDisabledForRent
                ? 'room.disable_rent'
                : 'room.enable_rent',
            entityType: 'Room',
            entityId: id,
            metadata: { roomNumber: updated.roomNumber },
        });
        await this.invalidateRoomCache(room.propertyId, orgId);
        return updated;
    }
    async togglePublish(id, orgId, userId) {
        const room = await this.prisma.room.findFirst({
            where: { id, organizationId: orgId },
            select: { id: true, isPublished: true, propertyId: true },
        });
        if (!room) {
            throw new NotFoundError('Room', id);
        }
        const updated = await this.prisma.room.update({
            where: { id },
            data: { isPublished: !room.isPublished },
            include: {
                beds: {
                    where: { status: { not: 'ARCHIVED' } },
                    select: {
                        id: true,
                        bedNumber: true,
                        isDisabledForRent: true,
                        status: true,
                    },
                    orderBy: { bedNumber: 'asc' },
                },
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: room.propertyId,
            userId,
            action: updated.isPublished ? 'room.publish' : 'room.unpublish',
            entityType: 'Room',
            entityId: id,
            metadata: { roomNumber: updated.roomNumber },
        });
        await this.invalidateRoomCache(room.propertyId, orgId);
        return updated;
    }
    async getInventoryStats(propertyId, orgId) {
        const cacheKey = `property:stats:${propertyId ?? "all"}:${orgId}`;
        const cached = await this.getCached(cacheKey);
        if (cached) {
            return cached;
        }
        const property = propertyId && await this.prisma.property.findFirst({
            where: { id: propertyId, organizationId: orgId },
            select: { id: true },
        });
        if (propertyId && !property) {
            throw new NotFoundError('Property', propertyId);
        }
        const [rooms, confirmedBookingsCount, pendingResidentsCount] = await Promise.all([
            this.prisma.room.findMany({
                where: {
                    propertyId,
                    organizationId: orgId,
                    status: { not: 'ARCHIVED' },
                },
                select: {
                    isDisabledForRent: true, isVerified: true, gender: true, status: true,
                    beds: {
                        where: { status: { not: 'ARCHIVED' } },
                        select: {
                            status: true, isDisabledForRent: true,
                            residents: {
                                select: { status: true },
                                where: {
                                    status: {
                                        in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'],
                                    },
                                },
                            },
                            bookings: {
                                select: { id: true },
                                where: { status: { in: ['CONFIRMED'] } },
                            },
                        },
                    },
                },
            }),
            this.prisma.booking.count({
                where: {
                    propertyId,
                    organizationId: orgId,
                    status: 'CONFIRMED',
                },
            }),
            this.prisma.resident.count({
                where: {
                    propertyId,
                    organizationId: orgId,
                    status: 'PENDING_MOVE_IN',
                },
            }),
        ]);
        const newBookingsCount = (confirmedBookingsCount || 0) + (pendingResidentsCount || 0);
        let totalBeds = 0;
        let vacantRooms = 0;
        let semiVacantRooms = 0;
        let vacantBeds = 0;
        let overbookedRooms = 0;
        let overbookedBeds = 0;
        let occupiedRooms = 0;
        let occupiedBeds = 0;
        let underNoticeTenants = 0;
        let unverifiedRooms = 0;
        let maleRooms = 0;
        let femaleRooms = 0;
        let underNoticeWithBooking = 0;
        let disabledForRent = 0;
        let disabledForRentBeds = 0;
        for (const room of rooms) {
            if (room.isDisabledForRent) {
                disabledForRent++;
            }
            if (!room.isVerified) {
                unverifiedRooms++;
            }
            if (room.gender === 'MALE') {
                maleRooms++;
            }
            else if (room.gender === 'FEMALE') {
                femaleRooms++;
            }
            const roomBedCount = room.beds.length;
            totalBeds += roomBedCount;
            let roomVacancies = 0;
            let roomOccupiedBeds = 0;
            let roomBookings = 0;
            for (const bed of room.beds) {
                const isBedDisabled = bed.isDisabledForRent || room.isDisabledForRent;
                if (isBedDisabled) {
                    disabledForRentBeds++;
                }
                const activeResidents = bed.residents.filter((r) => r.status === 'ACTIVE');
                const noticeResidents = bed.residents.filter((r) => r.status === 'NOTICE_PERIOD');
                const pendingResidents = bed.residents.filter((r) => r.status === 'PENDING_MOVE_IN');
                const totalResidents = activeResidents.length +
                    noticeResidents.length +
                    pendingResidents.length;
                const totalBookings = bed.bookings.length;
                underNoticeTenants += noticeResidents.length;
                if (noticeResidents.length > 0 && totalBookings > 0) {
                    underNoticeWithBooking += 1;
                }
                const isAllocated = totalResidents > 0 ||
                    bed.status === 'OCCUPIED' ||
                    bed.status === 'RESERVED';
                if (isAllocated) {
                    const count = Math.max(1, totalResidents);
                    occupiedBeds += count;
                    roomOccupiedBeds += count;
                }
                else if (!isBedDisabled &&
                    room.status !== 'UNDER_MAINTENANCE' &&
                    bed.status === 'AVAILABLE' &&
                    totalBookings === 0) {
                    vacantBeds++;
                    roomVacancies++;
                }
                if (totalResidents > 1 || (totalResidents >= 1 && totalBookings > 0)) {
                    overbookedBeds++;
                }
                roomBookings += totalBookings;
            }
            if (roomOccupiedBeds > 0) {
                occupiedRooms++;
            }
            if (roomVacancies > 0 &&
                roomOccupiedBeds === 0 &&
                !room.isDisabledForRent) {
                vacantRooms++;
            }
            else if (roomOccupiedBeds > 0 && roomVacancies > 0) {
                semiVacantRooms++;
            }
            if (roomOccupiedBeds + roomBookings > roomBedCount && roomBedCount > 0) {
                overbookedRooms++;
            }
        }
        const result = {
            totalRooms: rooms.length,
            totalBeds,
            vacantRooms,
            semiVacantRooms,
            vacantBeds,
            overbookedRooms,
            overbookedBeds,
            occupiedRooms,
            occupiedBeds,
            newBookings: newBookingsCount,
            underNoticeTenants,
            unverifiedRooms,
            maleRooms,
            femaleRooms,
            underNoticeWithBooking,
            disabledForRent,
            disabledForRentBeds,
        };
        await this.setCached(cacheKey, result, 60);
        return result;
    }
};
RoomsService = RoomsService_1 = __decorate([
    Injectable(),
    __param(1, Optional()),
    __param(1, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [PrismaService, Function])
], RoomsService);
export { RoomsService };
//# sourceMappingURL=rooms.service.js.map