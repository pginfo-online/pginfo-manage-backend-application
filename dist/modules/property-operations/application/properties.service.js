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
var PropertiesService_1;
import { invalidatePropertyLists, propertyListRevisionKey, } from './property-list-cache.js';
import { Injectable, Logger, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { NotFoundError, ConflictError } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { Monetary } from '../../finance/domain/monetary.js';
import { REDIS_CLIENT } from '../../../platform/cache/index.js';
import { Prisma } from '@prisma/client';
let PropertiesService = PropertiesService_1 = class PropertiesService {
    prisma;
    redis;
    logger = new Logger(PropertiesService_1.name);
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
    async setCached(key, data, ttlSeconds = 60) {
        if (this.redis?.status !== 'ready')
            return;
        try {
            await this.redis.set(key, JSON.stringify(data), 'EX', ttlSeconds);
        }
        catch (err) {
            this.logger.warn(`Redis set error for ${key}: ${err.message}`);
        }
    }
    async invalidatePropertyCache(orgId) {
        if (this.redis?.status !== 'ready')
            return;
        try {
            await invalidatePropertyLists(this.redis, orgId);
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
    async create(dto, orgId, userId) {
        const existing = await this.prisma.property.findUnique({
            where: {
                organizationId_name: {
                    organizationId: orgId,
                    name: dto.name,
                },
            },
            select: { id: true },
        });
        if (existing) {
            throw new ConflictError(`A property named '${dto.name}' already exists in this organization`);
        }
        const property = await this.prisma.property.create({
            data: {
                ...dto,
                rules: (dto.rules ?? undefined),
                foodSettings: (dto.foodSettings ?? undefined),
                organizationId: orgId,
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: property.id,
            userId,
            action: 'property.create',
            entityType: 'Property',
            entityId: property.id,
            metadata: { name: property.name, city: property.city, type: property.type },
        });
        await this.invalidatePropertyCache(orgId);
        this.logger.log(`Created property '${property.name}' (${property.id}) in org ${orgId}`);
        return property;
    }
    async findAll(orgId, query) {
        const revision = this.redis?.status === 'ready'
            ? await this.redis.get(propertyListRevisionKey(orgId)).catch(() => null)
            : null;
        const cacheKey = `org:properties:${orgId}:${revision ?? 'initial'}:${JSON.stringify(query || {})}`;
        const cached = await this.getCached(cacheKey);
        if (cached) {
            return cached;
        }
        const where = {
            organizationId: orgId,
            ...(query.status
                ? { status: query.status }
                : { status: { not: 'ARCHIVED' } }),
            ...(query.type ? { type: query.type } : {}),
            ...(query.search
                ? {
                    OR: [
                        { name: { contains: query.search, mode: 'insensitive' } },
                        { city: { contains: query.search, mode: 'insensitive' } },
                        { addressLine1: { contains: query.search, mode: 'insensitive' } },
                    ],
                }
                : {}),
        };
        if (query.view === 'selector') {
            const [total, rows] = await Promise.all([
                this.prisma.property.count({ where }),
                this.prisma.property.findMany({
                    where,
                    select: {
                        id: true,
                        name: true,
                        city: true,
                        state: true,
                        addressLine2: true,
                        type: true,
                        _count: {
                            select: { rooms: { where: { status: { not: 'ARCHIVED' } } } },
                        },
                    },
                    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
                    skip: (query.page - 1) * query.limit,
                    take: query.limit,
                }),
            ]);
            const result = buildOffsetResponse(rows.map(({ _count, ...property }) => ({
                ...property,
                roomCount: _count.rooms,
            })), total, query.page, query.limit);
            await this.setCached(cacheKey, result, 60);
            return result;
        }
        const [total, properties] = await Promise.all([
            this.prisma.property.count({ where }),
            this.prisma.property.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: { createdAt: 'desc' },
            }),
        ]);
        const propertyIds = properties.map((p) => p.id);
        const [roomsByProperty, bedsByPropertyStatus, residentsByProperty, bookingsByProperty, unpaidDuesByProperty,] = propertyIds.length > 0
            ? await Promise.all([
                this.prisma.room.groupBy({
                    by: ['propertyId'],
                    where: {
                        organizationId: orgId,
                        propertyId: { in: propertyIds },
                        status: { not: 'ARCHIVED' },
                    },
                    _count: true,
                }),
                this.prisma.$queryRaw `
              SELECT r.property_id AS "propertyId", b.status::text AS status, COUNT(*)::integer AS count
              FROM beds b JOIN rooms r ON r.id = b.room_id
              WHERE r.organization_id = ${orgId}::uuid
                AND b.organization_id = ${orgId}::uuid
                AND r.property_id IN (${Prisma.join(propertyIds.map((id) => Prisma.sql `${id}::uuid`))})
                AND r.status <> 'ARCHIVED'
                AND b.status <> 'ARCHIVED'
              GROUP BY r.property_id, b.status
            `,
                this.prisma.resident.groupBy({
                    by: ['propertyId'],
                    where: {
                        organizationId: orgId,
                        propertyId: { in: propertyIds },
                        status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                    },
                    _count: true,
                }),
                this.prisma.booking.groupBy({
                    by: ['propertyId'],
                    where: {
                        organizationId: orgId,
                        propertyId: { in: propertyIds },
                        status: 'CONFIRMED',
                    },
                    _count: true,
                }),
                this.prisma.billingRecord.groupBy({
                    by: ['propertyId'],
                    where: {
                        propertyId: { in: propertyIds },
                        organizationId: orgId,
                        status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
                    },
                    _sum: {
                        amount: true,
                        paidAmount: true,
                    },
                }),
            ])
            : [[], [], [], [], []];
        const roomCount = new Map(roomsByProperty.map((item) => [item.propertyId, item._count]));
        const bedsByProperty = new Map();
        for (const stat of bedsByPropertyStatus) {
            const counts = bedsByProperty.get(stat.propertyId) ?? {
                total: 0,
                occupied: 0,
            };
            counts.total += stat.count;
            if (stat.status === 'OCCUPIED' || stat.status === 'RESERVED')
                counts.occupied += stat.count;
            bedsByProperty.set(stat.propertyId, counts);
        }
        const propertyDuesMap = new Map();
        for (const rec of unpaidDuesByProperty) {
            const amount = rec._sum.amount ?? 0;
            const paid = rec._sum.paidAmount ?? 0;
            propertyDuesMap.set(rec.propertyId, Math.max(0, amount - paid));
        }
        const formatted = properties.map((p) => {
            const roomsCount = roomCount.get(p.id) ?? 0;
            const totalBeds = bedsByProperty.get(p.id)?.total ?? 0;
            const occupiedBeds = bedsByProperty.get(p.id)?.occupied ?? 0;
            const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
            const activeTenants = residentsByProperty.find((r) => r.propertyId === p.id)?._count ?? 0;
            const bookingsCount = bookingsByProperty.find((r) => r.propertyId === p.id)?._count ?? 0;
            const pendingDuesPaise = propertyDuesMap.get(p.id) ?? 0;
            return {
                ...p,
                roomCount: roomsCount,
                roomsCount,
                totalRooms: roomsCount,
                totalBeds,
                occupiedBeds,
                vacantBeds,
                activeTenants,
                activeResidentCount: activeTenants,
                currentResidents: activeTenants,
                bookingsCount,
                pendingDuesPaise,
                pendingDuesFormatted: Monetary.formatINR(pendingDuesPaise),
            };
        });
        const result = buildOffsetResponse(formatted, total, query.page, query.limit);
        await this.setCached(cacheKey, result, 60);
        return result;
    }
    async findById(id, orgId) {
        const property = await this.prisma.property.findFirst({
            where: { id, organizationId: orgId },
            include: {
                _count: {
                    select: {
                        rooms: { where: { status: { not: 'ARCHIVED' } } },
                        residents: {
                            where: {
                                status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'] },
                            },
                        },
                        staff: { where: { status: 'ACTIVE' } },
                        complaints: { where: { status: { not: 'RESOLVED' } } },
                    },
                },
            },
        });
        if (!property) {
            throw new NotFoundError('Property', id);
        }
        const bedStats = await this.prisma.bed.groupBy({
            by: ['status'],
            where: {
                room: {
                    propertyId: id,
                    status: { not: 'ARCHIVED' },
                },
            },
            _count: true,
        });
        let totalBeds = 0;
        let occupiedBeds = 0;
        let availableBeds = 0;
        for (const stat of bedStats) {
            totalBeds += stat._count;
            if (stat.status === 'OCCUPIED' || stat.status === 'RESERVED')
                occupiedBeds += stat._count;
            if (stat.status === 'AVAILABLE')
                availableBeds += stat._count;
        }
        const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
        return {
            ...property,
            stats: {
                totalRooms: property._count.rooms,
                totalBeds,
                occupiedBeds,
                availableBeds,
                occupancyRate,
                activeResidents: property._count.residents,
                activeStaff: property._count.staff,
                pendingComplaints: property._count.complaints,
            },
            _count: undefined,
        };
    }
    async update(id, dto, orgId, userId) {
        const property = await this.prisma.property.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!property) {
            throw new NotFoundError('Property', id);
        }
        if (dto.name && dto.name !== property.name) {
            const existing = await this.prisma.property.findUnique({
                where: {
                    organizationId_name: {
                        organizationId: orgId,
                        name: dto.name,
                    },
                },
            });
            if (existing) {
                throw new ConflictError(`A property named '${dto.name}' already exists in this organization`);
            }
        }
        const updated = await this.prisma.property.update({
            where: { id },
            data: {
                ...dto,
                ...(dto.rules !== undefined
                    ? { rules: dto.rules }
                    : {}),
                ...(dto.foodSettings !== undefined
                    ? { foodSettings: dto.foodSettings }
                    : {}),
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: id,
            userId,
            action: 'property.update',
            entityType: 'Property',
            entityId: id,
            metadata: { name: updated.name },
        });
        await this.invalidatePropertyCache(orgId);
        return updated;
    }
    async archive(id, orgId, userId) {
        const property = await this.prisma.property.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!property) {
            throw new NotFoundError('Property', id);
        }
        const activeResidents = await this.prisma.resident.count({
            where: {
                propertyId: id,
                status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
            },
        });
        if (activeResidents > 0) {
            throw new ConflictError(`Cannot archive property with ${activeResidents} active residents. Please move them out first.`);
        }
        await this.prisma.property.update({
            where: { id },
            data: { status: 'ARCHIVED' },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId: id,
            userId,
            action: 'property.archive',
            entityType: 'Property',
            entityId: id,
            metadata: { name: property.name },
        });
        await this.invalidatePropertyCache(orgId);
        return { success: true, message: 'Property archived successfully' };
    }
    async getOccupancyMap(propertyId, orgId) {
        const property = await this.prisma.property.findFirst({
            where: { id: propertyId, organizationId: orgId },
        });
        if (!property) {
            throw new NotFoundError('Property', propertyId);
        }
        const rooms = await this.prisma.room.findMany({
            where: { propertyId, status: { not: 'ARCHIVED' } },
            include: {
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
                    },
                    orderBy: { bedNumber: 'asc' },
                },
            },
            orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
        });
        const floorsMap = new Map();
        let totalBeds = 0;
        let occupiedBeds = 0;
        for (const room of rooms) {
            const floor = room.floor;
            if (!floorsMap.has(floor)) {
                floorsMap.set(floor, []);
            }
            floorsMap.get(floor).push(room);
            for (const bed of room.beds) {
                totalBeds++;
                const isBedOccupied = bed.residents.length > 0 ||
                    bed.status === 'OCCUPIED' ||
                    bed.status === 'RESERVED';
                if (isBedOccupied) {
                    occupiedBeds++;
                }
            }
        }
        const floors = Array.from(floorsMap.entries()).map(([floor, floorRooms]) => ({
            floor,
            rooms: floorRooms.map((r) => ({
                id: r.id,
                roomNumber: r.roomNumber,
                sharingType: r.sharingType,
                rentAmount: r.rentAmount,
                status: r.status,
                amenities: r.amenities,
                beds: r.beds.map((b) => ({
                    id: b.id,
                    bedNumber: b.bedNumber,
                    status: b.residents.length > 0 || b.status === 'RESERVED'
                        ? 'OCCUPIED'
                        : b.status,
                    rentAmount: b.rentAmount ?? r.rentAmount,
                    resident: b.residents[0] ?? null,
                })),
            })),
        }));
        return {
            property: {
                id: property.id,
                name: property.name,
                type: property.type,
            },
            summary: {
                totalRooms: rooms.length,
                totalBeds,
                occupiedBeds,
                availableBeds: totalBeds - occupiedBeds,
                occupancyRate: totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
            },
            floors,
        };
    }
};
PropertiesService = PropertiesService_1 = __decorate([
    Injectable(),
    __param(1, Optional()),
    __param(1, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [PrismaService, Function])
], PropertiesService);
export { PropertiesService };
//# sourceMappingURL=properties.service.js.map