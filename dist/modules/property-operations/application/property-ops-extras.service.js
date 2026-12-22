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
var PropertyOpsExtrasService_1;
import { Injectable, Logger, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { REDIS_CLIENT } from '../../../platform/cache/index.js';
import { ConflictError, NotFoundError, ValidationError, } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { compareFloors, compareNatural } from './room-sort.js';
import { invalidatePropertyLists } from './property-list-cache.js';
import { websiteSchema } from '../api/dto/property.dto.js';
const DEFAULT_FOOD_SETTINGS = {
    included: true,
    type: 'VEG',
    monthlyChargePaise: 0,
    notes: '',
    timings: {
        breakfast: { enabled: true, start: '07:30', end: '09:30' },
        lunch: { enabled: true, start: '12:30', end: '14:30' },
        snacks: { enabled: false, start: '17:00', end: '18:30' },
        dinner: { enabled: true, start: '19:30', end: '21:30' },
    },
};
const DEFAULT_CLEANING_TASKS = [
    { id: 'sweep', label: 'Sweeping & mopping', done: false },
    { id: 'washroom', label: 'Washroom sanitization', done: false },
    { id: 'linen', label: 'Bedsheets & dustbin', done: false },
    { id: 'surfaces', label: 'Desks & mirrors wiped', done: false },
];
const SHARING_LABELS = {
    SINGLE: 'Single',
    DOUBLE: 'Double',
    TRIPLE: 'Triple',
    FOUR_SHARING: '4 Sharing',
    FIVE_SHARING: '5 Sharing',
    SIX_SHARING: '6 Sharing',
    SEVEN_SHARING: '7 Sharing',
    EIGHT_SHARING: '8 Sharing',
    NINE_SHARING: '9 Sharing',
    TEN_SHARING: '10 Sharing',
};
function slugifyName(name) {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
}
function classifyAction(action, entityType) {
    const a = action.toLowerCase();
    const e = (entityType ?? '').toLowerCase();
    if (a.includes('meal_schedule') || a.includes('food'))
        return 'FOOD';
    if (a.includes('listing'))
        return 'LISTING';
    if (a.includes('cleaning'))
        return 'CLEANING';
    if (e === 'room' || e === 'bed' || a.startsWith('room.') || a.startsWith('bed.'))
        return 'INVENTORY';
    if (e === 'resident' || a.startsWith('resident.'))
        return 'TENANT';
    if (e === 'booking' || a.startsWith('booking.'))
        return 'BOOKING';
    if (e === 'lead' || a.startsWith('lead.'))
        return 'LEAD';
    if (e === 'payment' || e === 'expense' || e === 'billingrecord' || a.startsWith('payment.') || a.startsWith('expense.'))
        return 'FINANCE';
    if (e === 'complaint' || a.startsWith('complaint.'))
        return 'COMPLAINT';
    return 'SETTINGS';
}
function formatActionTitle(action, metadata) {
    const roomNum = metadata?.roomNumber ? `Room ${String(metadata.roomNumber)}` : '';
    const bedNum = metadata?.bedNumber ? String(metadata.bedNumber) : '';
    const propName = metadata?.name ? String(metadata.name) : '';
    switch (action) {
        case 'property.create':
            return propName ? `Created property "${propName}"` : 'Created property';
        case 'property.update':
            return propName ? `Updated property "${propName}"` : 'Updated property details';
        case 'property.archive':
            return 'Archived property';
        case 'property.meal_schedule.updated':
            return 'Updated weekly food menu';
        case 'property.food_settings.updated':
            return 'Updated food & mess timings';
        case 'property.listing.updated':
            return metadata?.isListedPublicly ? 'Published public property listing' : 'Updated listing website settings';
        case 'property.cleaning.updated':
            return roomNum ? `Updated cleaning status for ${roomNum}` : 'Updated room cleaning checklist';
        case 'property.cleaning.bulk_clean':
            return metadata?.floor ? `Marked ${String(metadata.floor)} rooms clean` : 'Marked property rooms clean';
        case 'room.create':
            return roomNum ? `Added ${roomNum}` : 'Added a new room';
        case 'room.update':
            return roomNum ? `Updated ${roomNum}` : 'Updated room details';
        case 'room.archive':
            return roomNum ? `Archived ${roomNum}` : 'Archived room';
        case 'room.disable_rent':
            return roomNum ? `Paused rent for ${roomNum}` : 'Disabled room for rent';
        case 'room.enable_rent':
            return roomNum ? `Enabled rent for ${roomNum}` : 'Enabled room for rent';
        case 'room.publish':
            return roomNum ? `Published ${roomNum} to listings` : 'Published room';
        case 'room.unpublish':
            return roomNum ? `Unpublished ${roomNum} from listings` : 'Unpublished room';
        case 'bed.create':
            return bedNum ? `Added ${bedNum}` : 'Added a bed';
        case 'bed.update':
            return bedNum ? `Updated ${bedNum}` : 'Updated bed';
        case 'bed.archive':
            return bedNum ? `Archived ${bedNum}` : 'Archived bed';
        case 'lead.public_listing_enquiry':
            return 'New enquiry received from public website';
        default:
            return action
                .replace(/[._]/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase());
    }
}
let PropertyOpsExtrasService = PropertyOpsExtrasService_1 = class PropertyOpsExtrasService {
    prisma;
    redis;
    logger = new Logger(PropertyOpsExtrasService_1.name);
    constructor(prisma, redis) {
        this.prisma = prisma;
        this.redis = redis;
    }
    async invalidateCache(orgId) {
        if (this.redis?.status !== 'ready')
            return;
        try {
            await invalidatePropertyLists(this.redis, orgId);
        }
        catch (err) {
            this.logger.warn(`Redis invalidation error: ${err?.message ?? err}`);
        }
    }
    async assertProperty(propertyId, orgId) {
        const property = await this.prisma.property.findFirst({
            where: { id: propertyId, organizationId: orgId },
        });
        if (!property) {
            throw new NotFoundError('Property', propertyId);
        }
        return property;
    }
    logAudit(data) {
        if (!this.prisma.auditLog?.create)
            return;
        void Promise.resolve(this.prisma.auditLog.create({
            data: {
                organizationId: data.organizationId,
                propertyId: data.propertyId,
                userId: data.userId ?? null,
                action: data.action,
                entityType: data.entityType,
                entityId: data.entityId,
                metadata: (data.metadata ?? undefined),
            },
        })).catch((err) => this.logger.warn(`Failed to write audit log: ${err?.message ?? err}`));
    }
    async getOccupancyTimeline(propertyId, orgId, query) {
        const property = await this.prisma.property.findFirst({
            where: { id: propertyId, organizationId: orgId },
            select: { id: true, name: true, type: true, timezone: true },
        });
        if (!property) {
            throw new NotFoundError('Property', propertyId);
        }
        const start = new Date(`${query.startDate}T00:00:00.000Z`);
        const end = new Date(`${query.endDate}T23:59:59.999Z`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
            throw new ValidationError('Invalid date range');
        }
        const rangeDays = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
        if (rangeDays > 370) {
            throw new ValidationError('Timeline range cannot exceed 370 days');
        }
        const roomWhere = {
            propertyId,
            organizationId: orgId,
            status: { not: 'ARCHIVED' },
            ...(query.floor ? { floor: query.floor } : {}),
            ...(query.search
                ? {
                    OR: [
                        { roomNumber: { contains: query.search, mode: 'insensitive' } },
                        {
                            residents: {
                                some: {
                                    OR: [
                                        { firstName: { contains: query.search, mode: 'insensitive' } },
                                        { lastName: { contains: query.search, mode: 'insensitive' } },
                                    ],
                                },
                            },
                        },
                    ],
                }
                : {}),
        };
        const [rooms, allFloors, bookings, historyRecords] = await Promise.all([
            this.prisma.room.findMany({
                where: roomWhere,
                select: {
                    id: true,
                    roomNumber: true,
                    floor: true,
                    sharingType: true,
                    rentAmount: true,
                    unitType: true,
                    gender: true,
                    status: true,
                    isDisabledForRent: true,
                    beds: {
                        where: { status: { not: 'ARCHIVED' } },
                        select: {
                            id: true,
                            bedNumber: true,
                            status: true,
                            rentAmount: true,
                            isDisabledForRent: true,
                            residents: {
                                where: {
                                    status: { in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN', 'MOVED_OUT'] },
                                    joiningDate: { lte: end },
                                    OR: [
                                        { moveOutDate: null },
                                        { moveOutDate: { gte: start } },
                                        { expectedVacatingDate: { gte: start } },
                                    ],
                                },
                                select: {
                                    id: true,
                                    firstName: true,
                                    lastName: true,
                                    mobile: true,
                                    whatsappNumber: true,
                                    status: true,
                                    monthlyRent: true,
                                    joiningDate: true,
                                    moveInDate: true,
                                    moveOutDate: true,
                                    expectedVacatingDate: true,
                                    lockInEndDate: true,
                                    agreementPeriodMonths: true,
                                },
                            },
                        },
                    },
                },
            }),
            this.prisma.room.groupBy({
                by: ['floor'],
                where: { propertyId, organizationId: orgId, status: { not: 'ARCHIVED' } },
            }),
            this.prisma.booking.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    status: 'CONFIRMED',
                    expectedMoveIn: { lte: end },
                    OR: [{ expiryDate: null }, { expiryDate: { gte: start } }],
                },
                select: {
                    id: true,
                    roomId: true,
                    bedId: true,
                    guestName: true,
                    guestMobile: true,
                    tokenAmount: true,
                    expectedMoveIn: true,
                    expiryDate: true,
                    status: true,
                },
            }),
            this.prisma.occupancyRecord.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    endDate: { not: null, gte: start },
                    startDate: { lte: end },
                },
                select: {
                    id: true,
                    bedId: true,
                    roomId: true,
                    startDate: true,
                    endDate: true,
                    resident: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            mobile: true,
                            whatsappNumber: true,
                            status: true,
                        },
                    },
                },
                take: 400,
            }),
        ]);
        const bookingsByBed = new Map();
        for (const booking of bookings) {
            if (!booking.bedId)
                continue;
            const list = bookingsByBed.get(booking.bedId) ?? [];
            list.push(booking);
            bookingsByBed.set(booking.bedId, list);
        }
        const historyByBed = new Map();
        for (const rec of historyRecords) {
            if (!rec.bedId)
                continue;
            const list = historyByBed.get(rec.bedId) ?? [];
            list.push(rec);
            historyByBed.set(rec.bedId, list);
        }
        const floorsMap = new Map();
        const sortedRooms = [...rooms].sort((a, b) => compareFloors(a.floor, b.floor) ||
            compareNatural(a.roomNumber, b.roomNumber));
        const summary = {
            totalRooms: rooms.length,
            totalBeds: 0,
            occupiedBeds: 0,
            vacantBeds: 0,
            futureBookings: bookings.length,
            underNotice: 0,
            overbookedBeds: 0,
            disabledBeds: 0,
        };
        for (const room of sortedRooms) {
            const sortedBeds = [...room.beds].sort((a, b) => compareNatural(a.bedNumber, b.bedNumber));
            const mappedBeds = sortedBeds.map((bed) => {
                summary.totalBeds += 1;
                const isDisabled = room.isDisabledForRent || bed.isDisabledForRent || bed.status === 'UNDER_MAINTENANCE';
                if (isDisabled)
                    summary.disabledBeds += 1;
                const events = [];
                const seenResidentIds = new Set();
                let activeCount = 0;
                for (const res of bed.residents) {
                    seenResidentIds.add(res.id);
                    const fullName = [res.firstName, res.lastName].filter(Boolean).join(' ');
                    const stayStart = (res.moveInDate ?? res.joiningDate).toISOString().slice(0, 10);
                    let stayEnd;
                    if (res.moveOutDate) {
                        stayEnd = res.moveOutDate.toISOString().slice(0, 10);
                    }
                    else if (res.expectedVacatingDate) {
                        stayEnd = res.expectedVacatingDate.toISOString().slice(0, 10);
                    }
                    else if (res.lockInEndDate) {
                        stayEnd = res.lockInEndDate.toISOString().slice(0, 10);
                    }
                    else {
                        const fallbackEnd = new Date(res.moveInDate ?? res.joiningDate);
                        fallbackEnd.setMonth(fallbackEnd.getMonth() + (res.agreementPeriodMonths || 11));
                        stayEnd = fallbackEnd.toISOString().slice(0, 10);
                    }
                    if (stayEnd < stayStart)
                        stayEnd = stayStart;
                    let kind = 'OCCUPIED';
                    if (res.status === 'MOVED_OUT') {
                        kind = 'OLD_TENANT';
                    }
                    else if (res.status === 'NOTICE_PERIOD') {
                        kind = res.expectedVacatingDate ? 'CONFIRMED_EXIT' : 'UNDER_NOTICE';
                        summary.underNotice += 1;
                        activeCount += 1;
                    }
                    else if (res.status === 'PENDING_MOVE_IN') {
                        kind = 'FUTURE_BOOKING';
                        activeCount += 1;
                    }
                    else {
                        activeCount += 1;
                    }
                    events.push({
                        id: `res-${res.id}`,
                        kind,
                        label: fullName || 'Tenant',
                        phone: res.mobile,
                        whatsapp: res.whatsappNumber ?? res.mobile,
                        startDate: stayStart,
                        endDate: stayEnd,
                        residentId: res.id,
                        monthlyRent: res.monthlyRent,
                        status: res.status,
                    });
                }
                for (const hist of historyByBed.get(bed.id) ?? []) {
                    if (seenResidentIds.has(hist.resident.id))
                        continue;
                    const hStart = hist.startDate.toISOString().slice(0, 10);
                    const hEnd = (hist.endDate ?? hist.startDate).toISOString().slice(0, 10);
                    events.push({
                        id: `hist-${hist.id}`,
                        kind: 'OLD_TENANT',
                        label: [hist.resident.firstName, hist.resident.lastName].filter(Boolean).join(' ') || 'Former Tenant',
                        phone: hist.resident.mobile,
                        whatsapp: hist.resident.whatsappNumber ?? hist.resident.mobile,
                        startDate: hStart,
                        endDate: hEnd >= hStart ? hEnd : hStart,
                        residentId: hist.resident.id,
                        status: 'MOVED_OUT',
                    });
                }
                const bedBookings = bookingsByBed.get(bed.id) ?? [];
                for (const booking of bedBookings) {
                    const bStart = booking.expectedMoveIn.toISOString().slice(0, 10);
                    const bEndDate = booking.expiryDate
                        ? booking.expiryDate
                        : new Date(booking.expectedMoveIn.getTime() + 14 * 24 * 60 * 60 * 1000);
                    const bEnd = bEndDate.toISOString().slice(0, 10);
                    events.push({
                        id: `bk-${booking.id}`,
                        kind: 'FUTURE_BOOKING',
                        label: booking.guestName,
                        phone: booking.guestMobile,
                        whatsapp: booking.guestMobile,
                        startDate: bStart,
                        endDate: bEnd >= bStart ? bEnd : bStart,
                        bookingId: booking.id,
                        tokenAmount: booking.tokenAmount,
                        status: 'CONFIRMED',
                    });
                }
                const isOverbooked = activeCount > 1 || (activeCount >= 1 && bedBookings.length > 0);
                if (isOverbooked)
                    summary.overbookedBeds += 1;
                if (activeCount > 0 || bed.status === 'OCCUPIED')
                    summary.occupiedBeds += 1;
                else if (!isDisabled && bedBookings.length === 0)
                    summary.vacantBeds += 1;
                return {
                    id: bed.id,
                    bedNumber: bed.bedNumber,
                    status: bed.status,
                    rentAmount: bed.rentAmount ?? room.rentAmount,
                    isDisabledForRent: isDisabled,
                    isOverbooked,
                    events,
                };
            });
            const list = floorsMap.get(room.floor) ?? [];
            list.push({
                id: room.id,
                roomNumber: room.roomNumber,
                floor: room.floor,
                sharingType: room.sharingType,
                sharingLabel: SHARING_LABELS[room.sharingType] ?? room.sharingType,
                rentAmount: room.rentAmount,
                unitType: room.unitType,
                gender: room.gender,
                status: room.status,
                isDisabledForRent: room.isDisabledForRent,
                beds: mappedBeds,
            });
            floorsMap.set(room.floor, list);
        }
        const floors = Array.from(floorsMap.entries()).map(([floor, floorRooms]) => ({
            floor,
            rooms: floorRooms,
        }));
        return {
            property,
            range: { startDate: query.startDate, endDate: query.endDate },
            availableFloors: allFloors.map((f) => f.floor).sort(compareFloors),
            summary,
            floors,
        };
    }
    async getTimeline(propertyId, orgId, query) {
        await this.assertProperty(propertyId, orgId);
        const fromDate = query.from ? new Date(`${query.from}T00:00:00.000Z`) : undefined;
        const toDate = query.to ? new Date(`${query.to}T23:59:59.999Z`) : undefined;
        const dateFilter = fromDate || toDate
            ? {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
            }
            : undefined;
        const auditRows = await this.prisma.auditLog.findMany({
            where: {
                organizationId: orgId,
                OR: [
                    { propertyId },
                    { entityType: 'Property', entityId: propertyId },
                ],
                ...(dateFilter ? { createdAt: dateFilter } : {}),
            },
            select: {
                id: true,
                action: true,
                entityType: true,
                entityId: true,
                metadata: true,
                createdAt: true,
                user: { select: { firstName: true, lastName: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 150,
        });
        const [residents, bookings, leads, complaints, payments, expenses, announcements] = await Promise.all([
            this.prisma.resident.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    status: true,
                    createdAt: true,
                    room: { select: { roomNumber: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.booking.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    guestName: true,
                    status: true,
                    tokenAmount: true,
                    createdAt: true,
                    bed: { select: { bedNumber: true, room: { select: { roomNumber: true } } } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.lead.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    name: true,
                    status: true,
                    source: true,
                    createdAt: true,
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.complaint.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    description: true,
                    status: true,
                    urgency: true,
                    location: true,
                    createdAt: true,
                    category: { select: { name: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.payment.findMany({
                where: {
                    organizationId: orgId,
                    resident: { propertyId },
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    amount: true,
                    mode: true,
                    status: true,
                    createdAt: true,
                    resident: { select: { firstName: true, lastName: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.expense.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    amount: true,
                    description: true,
                    paidTo: true,
                    createdAt: true,
                    category: { select: { name: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
            }),
            this.prisma.announcement.findMany({
                where: {
                    organizationId: orgId,
                    propertyId,
                    ...(dateFilter ? { createdAt: dateFilter } : {}),
                },
                select: {
                    id: true,
                    title: true,
                    status: true,
                    createdAt: true,
                },
                orderBy: { createdAt: 'desc' },
                take: 25,
            }),
        ]);
        const events = [];
        for (const row of auditRows) {
            const metadata = (row.metadata && typeof row.metadata === 'object'
                ? row.metadata
                : null);
            const actor = row.user
                ? [row.user.firstName, row.user.lastName].filter(Boolean).join(' ')
                : null;
            events.push({
                id: `audit-${row.id}`,
                category: classifyAction(row.action, row.entityType),
                action: row.action,
                title: formatActionTitle(row.action, metadata),
                subtitle: row.entityType ?? undefined,
                entityType: row.entityType ?? 'Property',
                entityId: row.entityId ?? propertyId,
                actor,
                metadata,
                createdAt: row.createdAt.toISOString(),
            });
        }
        for (const res of residents) {
            const name = [res.firstName, res.lastName].filter(Boolean).join(' ');
            events.push({
                id: `resident-${res.id}`,
                category: 'TENANT',
                action: 'resident.onboarding',
                title: `${name} added${res.room ? ` to Room ${res.room.roomNumber}` : ''}`,
                subtitle: `Status: ${res.status.replaceAll('_', ' ')}`,
                entityType: 'Resident',
                entityId: res.id,
                actor: null,
                metadata: { status: res.status },
                createdAt: res.createdAt.toISOString(),
            });
        }
        for (const bk of bookings) {
            events.push({
                id: `booking-${bk.id}`,
                category: 'BOOKING',
                action: 'booking.created',
                title: `Booking for ${bk.guestName}${bk.bed?.room ? ` (Room ${bk.bed.room.roomNumber})` : ''}`,
                subtitle: `Token ₹${Math.round(bk.tokenAmount / 100).toLocaleString('en-IN')} · ${bk.status}`,
                entityType: 'Booking',
                entityId: bk.id,
                actor: null,
                metadata: { status: bk.status, tokenAmount: bk.tokenAmount },
                createdAt: bk.createdAt.toISOString(),
            });
        }
        for (const lead of leads) {
            events.push({
                id: `lead-${lead.id}`,
                category: 'LEAD',
                action: 'lead.created',
                title: `New lead: ${lead.name}`,
                subtitle: `${lead.source ? lead.source.replaceAll('_', ' ') : 'Direct'} · ${lead.status}`,
                entityType: 'Lead',
                entityId: lead.id,
                actor: null,
                metadata: { status: lead.status, source: lead.source },
                createdAt: lead.createdAt.toISOString(),
            });
        }
        for (const c of complaints) {
            events.push({
                id: `complaint-${c.id}`,
                category: 'COMPLAINT',
                action: 'complaint.created',
                title: `${c.category?.name ?? 'Maintenance'}: ${c.description.slice(0, 72)}`,
                subtitle: `${c.location ?? 'Property'} · ${c.urgency} · ${c.status.replaceAll('_', ' ')}`,
                entityType: 'Complaint',
                entityId: c.id,
                actor: null,
                metadata: { urgency: c.urgency, status: c.status },
                createdAt: c.createdAt.toISOString(),
            });
        }
        for (const pay of payments) {
            const rName = [pay.resident.firstName, pay.resident.lastName].filter(Boolean).join(' ');
            events.push({
                id: `payment-${pay.id}`,
                category: 'FINANCE',
                action: 'payment.recorded',
                title: `Received ₹${Math.round(pay.amount / 100).toLocaleString('en-IN')} from ${rName}`,
                subtitle: `${pay.mode.replaceAll('_', ' ')} · ${pay.status}`,
                entityType: 'Payment',
                entityId: pay.id,
                actor: null,
                metadata: { amount: pay.amount, mode: pay.mode, status: pay.status },
                createdAt: pay.createdAt.toISOString(),
            });
        }
        for (const exp of expenses) {
            events.push({
                id: `expense-${exp.id}`,
                category: 'FINANCE',
                action: 'expense.recorded',
                title: `Expense ₹${Math.round(exp.amount / 100).toLocaleString('en-IN')} — ${exp.category?.name ?? 'General'}`,
                subtitle: exp.description || exp.paidTo || undefined,
                entityType: 'Expense',
                entityId: exp.id,
                actor: null,
                metadata: { amount: exp.amount },
                createdAt: exp.createdAt.toISOString(),
            });
        }
        for (const ann of announcements) {
            events.push({
                id: `announcement-${ann.id}`,
                category: 'SETTINGS',
                action: 'announcement.created',
                title: `Announcement: ${ann.title}`,
                subtitle: `Status: ${ann.status}`,
                entityType: 'Announcement',
                entityId: ann.id,
                actor: null,
                metadata: { status: ann.status },
                createdAt: ann.createdAt.toISOString(),
            });
        }
        let filtered = events;
        if (query.category !== 'ALL') {
            filtered = filtered.filter((item) => item.category === query.category);
        }
        if (query.search) {
            const q = query.search.toLowerCase();
            filtered = filtered.filter((item) => item.title.toLowerCase().includes(q) ||
                (item.subtitle ?? '').toLowerCase().includes(q) ||
                (item.actor ?? '').toLowerCase().includes(q));
        }
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const start = (query.page - 1) * query.limit;
        const paged = filtered.slice(start, start + query.limit);
        return buildOffsetResponse(paged, filtered.length, query.page, query.limit);
    }
    async getFoodSettings(propertyId, orgId) {
        const property = await this.assertProperty(propertyId, orgId);
        const saved = property.foodSettings;
        if (!saved)
            return DEFAULT_FOOD_SETTINGS;
        return {
            ...DEFAULT_FOOD_SETTINGS,
            ...saved,
            timings: {
                breakfast: {
                    ...DEFAULT_FOOD_SETTINGS.timings.breakfast,
                    ...saved.timings?.breakfast,
                },
                lunch: {
                    ...DEFAULT_FOOD_SETTINGS.timings.lunch,
                    ...saved.timings?.lunch,
                },
                snacks: {
                    ...DEFAULT_FOOD_SETTINGS.timings.snacks,
                    ...saved.timings?.snacks,
                },
                dinner: {
                    ...DEFAULT_FOOD_SETTINGS.timings.dinner,
                    ...saved.timings?.dinner,
                },
            },
        };
    }
    async saveFoodSettings(propertyId, orgId, userId, dto) {
        await this.assertProperty(propertyId, orgId);
        await this.prisma.property.update({
            where: { id: propertyId },
            data: { foodSettings: dto },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId,
            userId,
            action: 'property.food_settings.updated',
            entityType: 'Property',
            entityId: propertyId,
            metadata: { included: dto.included, type: dto.type },
        });
        await this.invalidateCache(orgId);
        return dto;
    }
    async getCleaningChecklist(propertyId, orgId, query) {
        await this.assertProperty(propertyId, orgId);
        const rooms = await this.prisma.room.findMany({
            where: {
                propertyId,
                organizationId: orgId,
                status: { not: 'ARCHIVED' },
                ...(query.floor ? { floor: query.floor } : {}),
            },
            select: {
                id: true,
                roomNumber: true,
                floor: true,
                sharingType: true,
                status: true,
                cleaningLog: {
                    select: {
                        id: true,
                        status: true,
                        cleanedBy: true,
                        notes: true,
                        tasks: true,
                        lastCleanedAt: true,
                        updatedAt: true,
                    },
                },
            },
        });
        const items = rooms
            .sort((a, b) => compareFloors(a.floor, b.floor) ||
            compareNatural(a.roomNumber, b.roomNumber))
            .map((room) => ({
            roomId: room.id,
            roomNumber: room.roomNumber,
            floor: room.floor,
            sharingType: room.sharingType,
            roomStatus: room.status,
            status: room.cleaningLog?.status ?? 'NEEDS_CLEANING',
            cleanedBy: room.cleaningLog?.cleanedBy ?? null,
            notes: room.cleaningLog?.notes ?? '',
            tasks: room.cleaningLog?.tasks ?? DEFAULT_CLEANING_TASKS,
            lastCleanedAt: room.cleaningLog?.lastCleanedAt?.toISOString() ?? null,
            updatedAt: room.cleaningLog?.updatedAt?.toISOString() ?? null,
        }));
        const summary = {
            total: items.length,
            clean: items.filter((i) => i.status === 'CLEAN').length,
            inProgress: items.filter((i) => i.status === 'IN_PROGRESS').length,
            needsCleaning: items.filter((i) => i.status === 'NEEDS_CLEANING').length,
        };
        const filtered = query.status && query.status !== 'ALL'
            ? items.filter((i) => i.status === query.status)
            : items;
        return {
            summary,
            floors: Array.from(new Set(items.map((i) => i.floor))).sort(compareFloors),
            items: filtered,
        };
    }
    async updateCleaningLog(propertyId, roomId, orgId, userId, dto) {
        const room = await this.prisma.room.findFirst({
            where: { id: roomId, propertyId, organizationId: orgId },
            select: { id: true, roomNumber: true },
        });
        if (!room)
            throw new NotFoundError('Room', roomId);
        const tasks = dto.tasks ?? DEFAULT_CLEANING_TASKS.map((t) => ({
            ...t,
            done: dto.status === 'CLEAN' ? true : t.done,
        }));
        const saved = await this.prisma.roomCleaningLog.upsert({
            where: { roomId },
            create: {
                organizationId: orgId,
                propertyId,
                roomId,
                status: dto.status,
                cleanedBy: dto.cleanedBy ?? null,
                notes: dto.notes ?? null,
                tasks: tasks,
                lastCleanedAt: dto.status === 'CLEAN' ? new Date() : null,
            },
            update: {
                status: dto.status,
                cleanedBy: dto.cleanedBy ?? undefined,
                notes: dto.notes ?? undefined,
                tasks: tasks,
                ...(dto.status === 'CLEAN' ? { lastCleanedAt: new Date() } : {}),
            },
        });
        this.logAudit({
            organizationId: orgId,
            propertyId,
            userId,
            action: 'property.cleaning.updated',
            entityType: 'Room',
            entityId: roomId,
            metadata: { roomNumber: room.roomNumber, status: dto.status },
        });
        return saved;
    }
    async bulkMarkClean(propertyId, orgId, userId, dto) {
        await this.assertProperty(propertyId, orgId);
        const rooms = await this.prisma.room.findMany({
            where: {
                propertyId,
                organizationId: orgId,
                status: { not: 'ARCHIVED' },
                ...(dto.floor ? { floor: dto.floor } : {}),
            },
            select: { id: true },
        });
        const now = new Date();
        const allDoneTasks = DEFAULT_CLEANING_TASKS.map((t) => ({ ...t, done: true }));
        await this.prisma.$transaction(rooms.map((room) => this.prisma.roomCleaningLog.upsert({
            where: { roomId: room.id },
            create: {
                organizationId: orgId,
                propertyId,
                roomId: room.id,
                status: 'CLEAN',
                cleanedBy: dto.cleanedBy ?? null,
                tasks: allDoneTasks,
                lastCleanedAt: now,
            },
            update: {
                status: 'CLEAN',
                cleanedBy: dto.cleanedBy ?? undefined,
                tasks: allDoneTasks,
                lastCleanedAt: now,
            },
        })));
        this.logAudit({
            organizationId: orgId,
            propertyId,
            userId,
            action: 'property.cleaning.bulk_clean',
            entityType: 'Property',
            entityId: propertyId,
            metadata: { floor: dto.floor ?? 'All Floors', count: rooms.length },
        });
        return { success: true, updatedCount: rooms.length };
    }
    async getListingsOverview(orgId, query) {
        const baseWhere = {
            organizationId: orgId,
            status: { not: 'ARCHIVED' },
        };
        const filteredWhere = {
            ...baseWhere,
            ...(query.status === 'LISTED'
                ? { isListedPublicly: true }
                : query.status === 'UNLISTED'
                    ? { isListedPublicly: false }
                    : {}),
            ...(query.city ? { city: { equals: query.city, mode: 'insensitive' } } : {}),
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
        const countRequests = (source, phrase) => this.prisma.lead.count({
            where: {
                organizationId: orgId,
                OR: [{ source }, { notes: { contains: phrase, mode: 'insensitive' } }],
            },
        });
        const [allProperties, totalFiltered, properties, newLeads, physicalTours, videoTours, callsScheduled, bookingsCount, paymentsAgg] = await Promise.all([
            this.prisma.property.findMany({
                where: baseWhere,
                select: { id: true, city: true, isListedPublicly: true, listingConfig: true },
            }),
            this.prisma.property.count({ where: filteredWhere }),
            this.prisma.property.findMany({
                where: filteredWhere,
                select: {
                    _count: { select: { leads: { where: { organizationId: orgId } } } },
                    id: true,
                    name: true,
                    type: true,
                    city: true,
                    state: true,
                    addressLine1: true,
                    addressLine2: true,
                    pincode: true,
                    gender: true,
                    amenities: true,
                    images: true,
                    coverImage: true,
                    description: true,
                    listingConfig: true,
                    listingSlug: true,
                    isListedPublicly: true,
                    foodSettings: true,
                    rooms: {
                        where: { status: { not: 'ARCHIVED' } },
                        select: {
                            id: true,
                            sharingType: true,
                            rentAmount: true,
                            isPublished: true,
                            isDisabledForRent: true,
                            images: true,
                            beds: {
                                where: { status: { not: 'ARCHIVED' } },
                                select: { status: true, isDisabledForRent: true },
                            },
                        },
                    },
                },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (query.page - 1) * query.limit,
                take: query.limit,
            }),
            this.prisma.lead.count({ where: { organizationId: orgId, status: 'NEW' } }),
            countRequests('physical_tour', 'physical tour'),
            countRequests('video_tour', 'video tour'),
            countRequests('call_request', 'call scheduled'),
            this.prisma.booking.count({
                where: { organizationId: orgId, status: 'CONFIRMED' },
            }),
            this.prisma.payment.aggregate({
                where: { organizationId: orgId, status: 'CONFIRMED' },
                _sum: { amount: true },
            }),
        ]);
        const listedProperties = allProperties.filter((p) => p.isListedPublicly).length;
        const unlistedProperties = allProperties.length - listedProperties;
        const totalWishlists = allProperties.reduce((acc, p) => {
            const cfg = p.listingConfig;
            return acc + (Number(cfg?.wishlistsCount) || 0);
        }, 0);
        const cards = properties.map((p) => {
            const cfg = (p.listingConfig ?? {});
            const visibleRooms = p.rooms.filter(r => r.isPublished && !r.isDisabledForRent);
            const activeRooms = visibleRooms.filter(r => r.rentAmount > 0);
            const roomMinRent = activeRooms.length
                ? Math.min(...activeRooms.map((r) => r.rentAmount))
                : null;
            const startingRentPaise = typeof cfg.startingRentPaise === 'number' && cfg.startingRentPaise >= 0
                ? cfg.startingRentPaise
                : roomMinRent;
            const roomImages = visibleRooms.flatMap((r) => r.images ?? []).slice(0, 12);
            const gallery = Array.from(new Set([
                ...(p.coverImage ? [p.coverImage] : []),
                ...(p.images ?? []),
                ...roomImages,
            ].filter(Boolean)));
            const sharingTypes = Array.from(new Set(visibleRooms.map((r) => SHARING_LABELS[r.sharingType] ?? r.sharingType)));
            const vacantBeds = visibleRooms.reduce((sum, r) => sum +
                r.beds.filter((b) => b.status === 'AVAILABLE' && !b.isDisabledForRent && !r.isDisabledForRent)
                    .length, 0);
            return {
                id: p.id,
                name: p.name,
                type: p.type,
                city: p.city,
                state: p.state,
                addressLine1: p.addressLine1,
                addressLine2: p.addressLine2,
                pincode: p.pincode,
                gender: p.gender,
                amenities: p.amenities,
                images: gallery,
                coverImage: p.coverImage ?? gallery[0] ?? null,
                listingSlug: p.listingSlug ?? slugifyName(p.name),
                isListedPublicly: p.isListedPublicly,
                startingRentPaise,
                sharingTypes: Array.isArray(cfg.sharingLabels) && cfg.sharingLabels.length > 0
                    ? cfg.sharingLabels
                    : sharingTypes,
                preferredTenants: Array.isArray(cfg.preferredTenants) && cfg.preferredTenants.length > 0
                    ? cfg.preferredTenants
                    : ['STUDENTS', 'WORKING_PROFESSIONALS'],
                roomCount: p.rooms.length,
                publishedRoomsCount: visibleRooms.length,
                vacantBeds,
                leadsCount: p._count.leads,
            };
        });
        return {
            kpis: {
                listedProperties,
                unlistedProperties,
                newLeads,
                physicalTours,
                videoTours,
                callsScheduled,
                reservedBeds: bookingsCount,
                totalCollectionPaise: Number(paymentsAgg._sum.amount ?? 0),
                totalWishlists,
            },
            cities: Array.from(new Set(allProperties.map((p) => p.city))).sort(),
            ...buildOffsetResponse(cards, totalFiltered, query.page, query.limit),
        };
    }
    async getPropertyListing(propertyId, orgId) {
        const property = await this.prisma.property.findFirst({
            where: { id: propertyId, organizationId: orgId },
            include: {
                rooms: {
                    where: { status: { not: 'ARCHIVED' } },
                    select: {
                        id: true,
                        roomNumber: true,
                        floor: true,
                        sharingType: true,
                        rentAmount: true,
                        isPublished: true,
                        isDisabledForRent: true,
                        images: true,
                        beds: {
                            where: { status: { not: 'ARCHIVED' } },
                            select: { status: true, isDisabledForRent: true },
                        },
                    },
                },
                leads: {
                    orderBy: { createdAt: 'desc' },
                    take: 25,
                    select: {
                        id: true,
                        name: true,
                        mobile: true,
                        email: true,
                        status: true,
                        source: true,
                        notes: true,
                        visitScheduledAt: true,
                        createdAt: true,
                    },
                },
            },
        });
        if (!property)
            throw new NotFoundError('Property', propertyId);
        const cfg = (property.listingConfig ?? {});
        return {
            id: property.id,
            name: property.name,
            type: property.type,
            city: property.city,
            state: property.state,
            addressLine1: property.addressLine1,
            addressLine2: property.addressLine2,
            pincode: property.pincode,
            description: property.description ?? '',
            gender: property.gender,
            amenities: property.amenities,
            images: property.images,
            coverImage: property.coverImage,
            contactPhone: property.contactPhone ?? '',
            rules: property.rules ?? null,
            foodSettings: property.foodSettings ?? DEFAULT_FOOD_SETTINGS,
            isListedPublicly: property.isListedPublicly,
            listingSlug: property.listingSlug ?? slugifyName(property.name),
            listingConfig: {
                website: websiteSchema.safeParse(cfg.website).data,
                headline: cfg.headline ?? '',
                highlights: cfg.highlights ?? [],
                preferredTenants: cfg.preferredTenants ?? [
                    'STUDENTS',
                    'WORKING_PROFESSIONALS',
                ],
                sharingLabels: cfg.sharingLabels ?? [],
                startingRentPaise: typeof cfg.startingRentPaise === 'number' ? cfg.startingRentPaise : null,
                showContactPhone: cfg.showContactPhone !== false,
                whatsappNumber: cfg.whatsappNumber ?? property.contactPhone ?? '',
                physicalToursEnabled: cfg.physicalToursEnabled !== false,
                videoToursEnabled: cfg.videoToursEnabled !== false,
                videoTourUrl: cfg.videoTourUrl ?? '',
                nearbyLandmarks: cfg.nearbyLandmarks ?? [],
                wishlistsCount: Number(cfg.wishlistsCount ?? 0),
            },
            rooms: property.rooms
                .sort((a, b) => compareFloors(a.floor, b.floor) ||
                compareNatural(a.roomNumber, b.roomNumber))
                .map((r) => ({
                ...r,
                sharingLabel: SHARING_LABELS[r.sharingType] ?? r.sharingType,
                vacantBeds: r.beds.filter((b) => b.status === 'AVAILABLE' && !b.isDisabledForRent && !r.isDisabledForRent).length,
                totalBeds: r.beds.length,
            })),
            enquiries: property.leads,
        };
    }
    async savePropertyListing(propertyId, orgId, userId, dto) {
        const property = await this.assertProperty(propertyId, orgId);
        const requestedSlug = dto.listingSlug?.trim()
            ? dto.listingSlug.trim().toLowerCase()
            : property.listingSlug ?? slugifyName(property.name);
        const slugToSave = requestedSlug || `property-${property.id.slice(0, 8)}`;
        if (slugToSave) {
            const conflict = await this.prisma.property.findFirst({
                where: { listingSlug: slugToSave, id: { not: propertyId } },
                select: { id: true },
            });
            if (conflict) {
                throw new ConflictError(`The listing URL "${slugToSave}" is already taken. Please choose another slug.`);
            }
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.property.update({
                where: { id: propertyId },
                data: {
                    isListedPublicly: dto.isListedPublicly,
                    listingSlug: slugToSave,
                    ...(dto.description !== undefined ? { description: dto.description } : {}),
                    ...(dto.gender ? { gender: dto.gender } : {}),
                    ...(dto.amenities ? { amenities: dto.amenities } : {}),
                    ...(dto.images ? { images: dto.images } : {}),
                    ...(dto.coverImage !== undefined
                        ? { coverImage: dto.coverImage || null }
                        : {}),
                    ...(dto.contactPhone !== undefined
                        ? { contactPhone: dto.contactPhone || null }
                        : {}),
                    ...(dto.rules ? { rules: dto.rules } : {}),
                    listingConfig: {
                        ...(property.listingConfig ?? {}),
                        ...dto.listingConfig,
                        wishlistsCount: Number(property.listingConfig?.wishlistsCount ?? 0),
                    },
                },
            });
            if (dto.roomPublishStates?.length) {
                const publishedIds = dto.roomPublishStates
                    .filter((r) => r.isPublished)
                    .map((r) => r.roomId);
                const unpublishedIds = dto.roomPublishStates
                    .filter((r) => !r.isPublished)
                    .map((r) => r.roomId);
                if (publishedIds.length) {
                    await tx.room.updateMany({
                        where: { propertyId, organizationId: orgId, id: { in: publishedIds } },
                        data: { isPublished: true },
                    });
                }
                if (unpublishedIds.length) {
                    await tx.room.updateMany({
                        where: { propertyId, organizationId: orgId, id: { in: unpublishedIds } },
                        data: { isPublished: false },
                    });
                }
            }
        });
        this.logAudit({
            organizationId: orgId,
            propertyId,
            userId,
            action: 'property.listing.updated',
            entityType: 'Property',
            entityId: propertyId,
            metadata: {
                isListedPublicly: dto.isListedPublicly,
                listingSlug: slugToSave,
            },
        });
        await this.invalidateCache(orgId);
        return this.getPropertyListing(propertyId, orgId);
    }
    async getPublicListingBySlug(slug) {
        const clean = slug.trim().toLowerCase();
        const property = await this.prisma.property.findFirst({
            where: {
                listingSlug: clean,
                isListedPublicly: true,
                status: 'ACTIVE',
            },
            select: {
                id: true,
                name: true,
                type: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                pincode: true,
                description: true,
                amenities: true,
                images: true,
                coverImage: true,
                gender: true,
                rules: true,
                foodSettings: true,
                contactPhone: true,
                listingSlug: true,
                listingConfig: true,
                mealSchedule: { select: { days: true } },
                rooms: {
                    where: {
                        status: { not: 'ARCHIVED' },
                        isPublished: true,
                        isDisabledForRent: false,
                    },
                    select: {
                        id: true,
                        roomNumber: true,
                        floor: true,
                        sharingType: true,
                        rentAmount: true,
                        unitType: true,
                        gender: true,
                        amenities: true,
                        images: true,
                        lockInPeriod: true,
                        areaSqft: true,
                        beds: {
                            where: { status: { not: 'ARCHIVED' }, isDisabledForRent: false },
                            select: { status: true },
                        },
                    },
                },
            },
        });
        if (!property) {
            throw new NotFoundError('Public listing', slug);
        }
        const cfg = (property.listingConfig ?? {});
        const showPhone = cfg.showContactPhone !== false;
        const website = websiteSchema.safeParse(cfg.website).data;
        const roomImages = property.rooms.flatMap((r) => r.images ?? []).slice(0, 12);
        const gallery = Array.from(new Set([
            ...(property.coverImage ? [property.coverImage] : []),
            ...(property.images ?? []),
            ...roomImages,
        ].filter(Boolean)));
        const rooms = property.rooms.map((r) => ({
            id: r.id,
            roomNumber: r.roomNumber,
            floor: r.floor,
            sharingType: r.sharingType,
            sharingLabel: SHARING_LABELS[r.sharingType] ?? r.sharingType,
            rentAmount: r.rentAmount,
            unitType: r.unitType,
            gender: website?.showGender === false ? null : r.gender,
            amenities: r.amenities,
            images: r.images,
            lockInPeriod: r.lockInPeriod,
            areaSqft: r.areaSqft,
            vacantBeds: r.beds.filter((b) => b.status === 'AVAILABLE').length,
            totalBeds: r.beds.length,
        }));
        const minRoomRent = rooms.filter((r) => r.rentAmount > 0).length
            ? Math.min(...rooms.filter((r) => r.rentAmount > 0).map((r) => r.rentAmount))
            : null;
        return {
            id: property.id,
            name: website?.displayName || property.name,
            website,
            type: property.type,
            slug: property.listingSlug,
            addressLine1: property.addressLine1,
            addressLine2: property.addressLine2,
            city: property.city,
            state: property.state,
            pincode: property.pincode,
            description: property.description ?? '',
            gender: website?.showGender === false ? null : property.gender,
            amenities: property.amenities,
            images: gallery,
            coverImage: property.coverImage ?? gallery[0] ?? null,
            startingRentPaise: typeof cfg.startingRentPaise === 'number' && cfg.startingRentPaise >= 0
                ? cfg.startingRentPaise
                : minRoomRent,
            headline: cfg.headline ?? '',
            highlights: cfg.highlights ?? [],
            preferredTenants: cfg.preferredTenants ?? [
                'STUDENTS',
                'WORKING_PROFESSIONALS',
            ],
            sharingTypes: Array.from(new Set(rooms.map((r) => r.sharingLabel))),
            nearbyLandmarks: cfg.nearbyLandmarks ?? [],
            physicalToursEnabled: cfg.physicalToursEnabled !== false,
            videoToursEnabled: cfg.videoToursEnabled !== false,
            videoTourUrl: cfg.videoTourUrl || null,
            contactPhone: showPhone ? property.contactPhone : null,
            whatsappNumber: showPhone
                ? cfg.whatsappNumber || property.contactPhone
                : null,
            rules: property.rules ?? null,
            foodSettings: property.foodSettings ?? null,
            mealSchedule: website?.foodAvailable === false ? null : property.mealSchedule?.days ?? null,
            rooms,
        };
    }
    async submitPublicListingEnquiry(slug, dto) {
        const clean = slug.trim().toLowerCase();
        const property = await this.prisma.property.findFirst({
            where: {
                listingSlug: clean,
                isListedPublicly: true,
                status: 'ACTIVE',
            },
            select: { id: true, organizationId: true, name: true, listingConfig: true },
        });
        if (!property) {
            throw new NotFoundError('Public listing', slug);
        }
        const config = (property.listingConfig ?? {});
        if ((dto.enquiryType === 'PHYSICAL_TOUR' && config.physicalToursEnabled === false) ||
            (dto.enquiryType === 'VIDEO_TOUR' && config.videoToursEnabled === false)) {
            throw new ValidationError('This tour option is unavailable. Please choose another enquiry type.');
        }
        const sourceMap = {
            ENQUIRY: 'public_listing',
            PHYSICAL_TOUR: 'physical_tour',
            VIDEO_TOUR: 'video_tour',
            CALL_SCHEDULED: 'call_request',
        };
        const noteParts = [
            `Type: ${dto.enquiryType.replaceAll('_', ' ')}`,
            dto.preferredDate ? `Preferred Date: ${dto.preferredDate}` : '',
            dto.message ? `Message: ${dto.message}` : '',
        ].filter(Boolean);
        const lead = await this.prisma.lead.create({
            data: {
                organizationId: property.organizationId,
                propertyId: property.id,
                name: dto.name,
                mobile: dto.mobile,
                email: dto.email || null,
                sharingPreference: dto.sharingPreference || null,
                source: sourceMap[dto.enquiryType],
                status: 'NEW',
                notes: noteParts.join(' | '),
                visitScheduledAt: dto.preferredDate
                    ? new Date(`${dto.preferredDate}T10:00:00.000Z`)
                    : null,
            },
            select: { id: true, status: true },
        });
        this.logAudit({
            organizationId: property.organizationId,
            propertyId: property.id,
            action: 'lead.public_listing_enquiry',
            entityType: 'Lead',
            entityId: lead.id,
            metadata: {
                propertyName: property.name,
                enquiryType: dto.enquiryType,
            },
        });
        return {
            success: true,
            enquiryId: lead.id,
            message: `Your request has been sent to ${property.name}. The manager will contact you shortly.`,
        };
    }
};
PropertyOpsExtrasService = PropertyOpsExtrasService_1 = __decorate([
    Injectable(),
    __param(1, Optional()),
    __param(1, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [PrismaService, Function])
], PropertyOpsExtrasService);
export { PropertyOpsExtrasService };
//# sourceMappingURL=property-ops-extras.service.js.map