var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ResidentsService_1;
import { randomUUID } from 'node:crypto';
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../platform/database/index.js';
import { NotFoundError, ConflictError } from '../../../common/errors/index.js';
import { buildOffsetResponse } from '../../../common/pagination/index.js';
import { Prisma } from '@prisma/client';
import { dateKeyInTimeZone, dateOnlyKey, } from '../../../common/time/property-date.js';
let ResidentsService = ResidentsService_1 = class ResidentsService {
    prisma;
    logger = new Logger(ResidentsService_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(dto, orgId, userId) {
        try {
            return await this.createResident(dto, orgId, userId);
        }
        catch (error) {
            if (dto.onboardingKey) {
                const previous = await this.prisma.resident.findFirst({
                    where: { id: dto.onboardingKey, organizationId: orgId },
                });
                if (previous)
                    return previous;
            }
            throw error;
        }
    }
    async createResident(dto, orgId, userId) {
        const [property, bed] = await Promise.all([
            this.prisma.property.findFirst({
                where: { id: dto.propertyId, organizationId: orgId },
                select: { id: true, timezone: true, rentDueDay: true },
            }),
            dto.bedId
                ? this.prisma.bed.findFirst({
                    where: {
                        id: dto.bedId,
                        organizationId: orgId,
                        room: { propertyId: dto.propertyId },
                        isDisabledForRent: false,
                    },
                    select: {
                        id: true,
                        roomId: true,
                        bedNumber: true,
                        residents: {
                            where: {
                                status: {
                                    in: ['ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'],
                                },
                            },
                            select: { firstName: true },
                        },
                    },
                })
                : Promise.resolve(null),
        ]);
        if (!property) {
            throw new NotFoundError('Property', dto.propertyId);
        }
        if (dto.bedId && !bed)
            throw new NotFoundError('Bed', dto.bedId);
        if (bed && bed.roomId !== dto.roomId) {
            throw new ConflictError('Selected bed does not belong to the selected room');
        }
        if (bed && bed.residents.length > 0) {
            throw new ConflictError(`Bed ${bed.bedNumber} is already occupied by ${bed.residents[0]?.firstName}`);
        }
        const frequency = dto.rentalFrequencyMonths ?? 1;
        if (dto.monthlyRent * frequency > 2_147_483_647) {
            throw new BadRequestException('The rent for one billing period is too large');
        }
        const rentStart = dto.moveInDate ?? dto.joiningDate;
        const billingYear = rentStart.getUTCFullYear();
        const billingMonth = rentStart.getUTCMonth() + 1;
        const initialStatus = dateOnlyKey(dto.joiningDate) >
            dateKeyInTimeZone(new Date(), property.timezone)
            ? 'PENDING_MOVE_IN'
            : 'ACTIVE';
        return this.prisma.$transaction(async (tx) => {
            if (dto.leadId) {
                const claimed = await tx.lead.updateMany({
                    where: {
                        id: dto.leadId,
                        organizationId: orgId,
                        propertyId: dto.propertyId,
                        mobile: dto.mobile,
                        status: { notIn: ['CONVERTED', 'LOST'] },
                    },
                    data: { status: 'CONVERTED' },
                });
                if (claimed.count !== 1)
                    throw new ConflictError('Lead changed or unavailable. Check the property and mobile number.');
            }
            let reservedForBooking = false;
            if (dto.bookingId) {
                const booking = await tx.booking.findFirst({
                    where: { id: dto.bookingId, organizationId: orgId, propertyId: dto.propertyId, status: 'CONFIRMED' },
                    select: { roomId: true, bedId: true },
                });
                if (!booking || (booking.roomId && dto.roomId !== booking.roomId) ||
                    (booking.bedId && dto.bedId !== booking.bedId)) {
                    throw new ConflictError('The reservation or its allocation has changed');
                }
                const consumed = await tx.booking.updateMany({
                    where: { id: dto.bookingId, organizationId: orgId, status: 'CONFIRMED' },
                    data: { status: 'CHECKED_IN' },
                });
                if (!consumed.count)
                    throw new ConflictError('The reservation is no longer confirmed');
                reservedForBooking = Boolean(booking.bedId);
            }
            if (dto.roomId) {
                await tx.$queryRaw `SELECT id FROM rooms WHERE id = ${dto.roomId}::uuid AND organization_id = ${orgId}::uuid FOR NO KEY UPDATE`;
                const room = await tx.room.findFirst({
                    where: {
                        id: dto.roomId,
                        propertyId: dto.propertyId,
                        organizationId: orgId,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                        isDisabledForRent: false,
                    },
                    select: { id: true },
                });
                if (!room)
                    throw new ConflictError('The selected room is no longer available');
            }
            if (dto.bedId) {
                const claimed = await tx.bed.updateMany({
                    where: {
                        id: dto.bedId,
                        organizationId: orgId,
                        status: reservedForBooking ? 'RESERVED' : 'AVAILABLE',
                        room: {
                            id: dto.roomId,
                            isDisabledForRent: false,
                            status: { not: 'ARCHIVED' },
                        },
                        isDisabledForRent: false,
                    },
                    data: {
                        status: initialStatus === 'ACTIVE' ? 'OCCUPIED' : 'RESERVED',
                    },
                });
                if (claimed.count !== 1) {
                    throw new ConflictError('The selected bed is no longer available');
                }
            }
            const resident = await tx.resident.create({
                data: {
                    id: dto.onboardingKey,
                    organizationId: orgId,
                    propertyId: dto.propertyId,
                    roomId: dto.roomId,
                    bedId: dto.bedId,
                    firstName: dto.firstName,
                    lastName: dto.lastName,
                    email: dto.email,
                    mobile: dto.mobile,
                    whatsappNumber: dto.whatsappNumber,
                    alternatePhone: dto.alternatePhone,
                    sendWhatsappReminder: dto.sendWhatsappReminder,
                    emergencyContact: dto.emergencyContact,
                    permanentAddress: dto.permanentAddress,
                    parentName: dto.parentName,
                    parentPhone: dto.parentPhone,
                    idProofUrl: dto.idProofUrl,
                    agreementUrl: dto.agreementUrl,
                    profession: dto.profession,
                    stayType: dto.stayType,
                    tenantType: dto.tenantType,
                    noticePeriodDays: dto.noticePeriodDays,
                    agreementPeriodMonths: dto.agreementPeriodMonths,
                    status: initialStatus,
                    monthlyRent: dto.monthlyRent,
                    rentalFrequencyMonths: frequency,
                    skipFirstRent: dto.initialRent === 'SKIP',
                    securityDeposit: dto.securityDeposit,
                    joiningDate: dto.joiningDate,
                    moveInDate: dto.moveInDate ??
                        (initialStatus === 'ACTIVE' ? dto.joiningDate : undefined),
                    expectedVacatingDate: dto.expectedVacatingDate,
                    lockInEndDate: dto.lockInEndDate,
                    rentDueDay: dto.rentDueDay ?? property.rentDueDay,
                    notes: dto.notes,
                },
            });
            if (dto.roomId) {
                await tx.occupancyRecord.create({
                    data: {
                        organizationId: orgId,
                        residentId: resident.id,
                        propertyId: dto.propertyId,
                        roomId: dto.roomId,
                        bedId: dto.bedId,
                        monthlyRent: dto.monthlyRent,
                        startDate: dto.joiningDate,
                        reason: 'initial',
                    },
                });
            }
            if (dto.initialRent === 'CREATE') {
                const dueDay = dto.rentDueDay ?? property.rentDueDay;
                await tx.billingRecord.create({
                    data: {
                        organizationId: orgId,
                        residentId: resident.id,
                        propertyId: dto.propertyId,
                        type: 'RENT',
                        status: 'ISSUED',
                        amount: dto.monthlyRent * frequency,
                        billingMonth,
                        billingYear,
                        dueDate: new Date(Date.UTC(billingYear, billingMonth - 1, Math.max(dueDay, rentStart.getUTCDate()))),
                        periodStart: rentStart,
                        periodEnd: new Date(Date.UTC(billingYear, billingMonth - 1 + frequency, 0)),
                        description: 'Opening rent',
                        idempotencyKey: [
                            'rent',
                            resident.id,
                            billingYear,
                            billingMonth,
                        ].join('_'),
                    },
                });
            }
            if (dto.securityDeposit > 0) {
                await tx.billingRecord.create({
                    data: {
                        organizationId: orgId,
                        residentId: resident.id,
                        propertyId: dto.propertyId,
                        type: 'SECURITY_DEPOSIT',
                        status: 'ISSUED',
                        amount: dto.securityDeposit,
                        dueDate: dto.joiningDate,
                        description: 'Security Deposit',
                        idempotencyKey: `dep_${resident.id}`,
                    },
                });
            }
            const openings = (dto.openingBalances ?? []).map((entry) => ({
                ...entry,
                id: randomUUID(),
            }));
            const charges = openings.filter((entry) => entry.amount > 0);
            if (charges.length) {
                await tx.billingRecord.createMany({
                    data: charges.map((entry) => ({
                        id: entry.id,
                        organizationId: orgId,
                        residentId: resident.id,
                        propertyId: dto.propertyId,
                        type: entry.type,
                        amount: entry.amount,
                        paidAmount: entry.collectedAmount,
                        status: entry.collectedAmount === entry.amount
                            ? 'PAID'
                            : entry.collectedAmount > 0
                                ? 'PARTIALLY_PAID'
                                : 'ISSUED',
                        dueDate: entry.dueDate,
                        periodEnd: entry.dueEndDate,
                        attachmentUrls: entry.attachmentUrls,
                        description: entry.description,
                    })),
                });
            }
            const collections = openings.filter((entry) => entry.collectedAmount > 0);
            if (collections.length) {
                await tx.payment.createMany({
                    data: collections.map((entry) => ({
                        organizationId: orgId,
                        residentId: resident.id,
                        billingRecordId: entry.amount > 0 ? entry.id : null,
                        amount: entry.collectedAmount,
                        status: 'CONFIRMED',
                        mode: entry.collectionMode,
                        collectionDate: entry.collectionDate ?? dto.joiningDate,
                        recordedBy: userId,
                        notes: entry.description ?? 'Opening balance collection',
                    })),
                });
            }
            if (dto.roomId) {
                await this.recalculateRoomStatus(tx, dto.roomId);
            }
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'resident.create',
                    ...(dto.leadId ? { metadata: { leadId: dto.leadId } } : {}),
                    entityType: 'Resident',
                    entityId: resident.id,
                },
            });
            return resident;
        });
    }
    async summary(orgId, propertyId) {
        const todayIso = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
        const propertyClause = propertyId
            ? Prisma.sql `AND r.property_id = ${propertyId}::uuid`
            : Prisma.empty;
        const leadPropertyClause = propertyId
            ? Prisma.sql `AND l.property_id = ${propertyId}::uuid`
            : Prisma.empty;
        const [row] = await this.prisma.$queryRaw(Prisma.sql `
      SELECT
        COUNT(*) FILTER (WHERE r.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN'))::int AS "totalTenants",
        COUNT(*) FILTER (
          WHERE r.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN')
            AND r.joining_date >= (${todayIso}::date - interval '30 days')::date
        )::int AS "newTenants",
        COUNT(*) FILTER (WHERE r.status = 'NOTICE_PERIOD')::int AS "underNotice",
        COUNT(*) FILTER (WHERE r.status = 'PENDING_MOVE_IN')::int AS "pendingMoveIn",
        (
          SELECT COUNT(*)::int FROM leads l
          WHERE l.organization_id = ${orgId}::uuid
            ${leadPropertyClause}
            AND l.source = 'qr_self_onboarding'
            AND l.status NOT IN ('CONVERTED', 'LOST')
        ) AS "qrRequests",
        COUNT(*) FILTER (
          WHERE r.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN')
            AND COALESCE(BTRIM(r.parent_phone), '') = ''
            AND COALESCE(BTRIM(r.emergency_contact), '') = ''
        )::int AS "contactNotAdded",
        COUNT(*) FILTER (
          WHERE r.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN')
            AND NOT EXISTS (
              SELECT 1 FROM users u
              WHERE u.mobile = r.mobile
                AND u.mobile_verified = true
                AND u.is_active = true
            )
        )::int AS "notOnApp",
        COUNT(*) FILTER (
          WHERE r.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN')
            AND (
              r.id_proof_url IS NULL
              OR r.agreement_url IS NULL
              OR (COALESCE(BTRIM(r.parent_phone), '') = '' AND COALESCE(BTRIM(r.emergency_contact), '') = '')
            )
        )::int AS "pendingTasks"
      FROM residents r
      WHERE r.organization_id = ${orgId}::uuid
        ${propertyClause}
    `);
        const totalTenants = row?.totalTenants ?? 0;
        const newTenants = row?.newTenants ?? 0;
        const underNotice = row?.underNotice ?? 0;
        const pendingMoveIn = row?.pendingMoveIn ?? 0;
        const qrRequests = row?.qrRequests ?? 0;
        return {
            totalTenants,
            newTenants,
            underNotice,
            joiningRequests: pendingMoveIn + qrRequests,
            pendingMoveIn,
            qrRequests,
            contactNotAdded: row?.contactNotAdded ?? 0,
            notOnApp: row?.notOnApp ?? 0,
            pendingTasks: row?.pendingTasks ?? 0,
        };
    }
    async findAll(orgId, query) {
        const todayIso = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
        const parseTokens = (val) => {
            if (!val)
                return [];
            const arr = Array.isArray(val) ? val : val.split(',');
            return [...new Set(arr.map((t) => t.trim().toUpperCase()).filter(Boolean))];
        };
        const presetStartIso = (preset) => {
            if (!preset || preset === 'ALL')
                return undefined;
            const now = new Date();
            if (preset === 'LAST_7_DAYS') {
                return new Date(now.getTime() - 7 * 86400000).toISOString();
            }
            if (preset === 'LAST_30_DAYS') {
                return new Date(now.getTime() - 30 * 86400000).toISOString();
            }
            if (preset === 'THIS_MONTH') {
                return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
            }
            return undefined;
        };
        const conditions = [
            Prisma.sql `e.organization_id = ${orgId}::uuid`,
        ];
        if (query.roomId) {
            conditions.push(Prisma.sql `e.room_id = ${query.roomId}::uuid`);
        }
        if (query.propertyId) {
            conditions.push(Prisma.sql `e.property_id = ${query.propertyId}::uuid`);
        }
        const evictionTokens = parseTokens(query.evictionStatus).filter((t) => t !== 'ALL');
        const tenantTokens = parseTokens(query.tenantStatus);
        if (query.status) {
            conditions.push(Prisma.sql `e.status = ${query.status}::resident_status`);
        }
        else if (evictionTokens.length > 0) {
            const evParts = [];
            for (const token of evictionTokens) {
                if (token === 'ON_NOTICE' || token === 'UNDER_NOTICE') {
                    evParts.push(Prisma.sql `e.status = 'NOTICE_PERIOD'`);
                }
                else if (token === 'ACTIVE_STAY' || token === 'NOT_ON_NOTICE') {
                    evParts.push(Prisma.sql `e.status = 'ACTIVE'`);
                }
                else if (token === 'EVICTED' || token === 'MOVED_OUT') {
                    evParts.push(Prisma.sql `e.status = 'MOVED_OUT'`);
                }
                else if (token === 'PENDING_MOVE_IN') {
                    evParts.push(Prisma.sql `e.status = 'PENDING_MOVE_IN'`);
                }
            }
            if (evParts.length > 0) {
                conditions.push(Prisma.sql `(${Prisma.join(evParts, ' OR ')})`);
            }
            else {
                conditions.push(Prisma.sql `e.status <> 'ARCHIVED'`);
            }
        }
        else if (!tenantTokens.includes('MOVED_OUT')) {
            conditions.push(Prisma.sql `e.status <> 'ARCHIVED'`);
        }
        const kycTokens = parseTokens(query.kycStatus).filter((t) => t !== 'ALL');
        if (kycTokens.length > 0) {
            const kycParts = [];
            for (const token of kycTokens) {
                if (token === 'UPLOADED' || token === 'VERIFIED' || token === 'DOCS_UPLOADED') {
                    kycParts.push(Prisma.sql `e.id_proof_url IS NOT NULL`);
                }
                else if (token === 'PENDING' || token === 'NOT_UPLOADED' || token === 'DOCS_PENDING') {
                    kycParts.push(Prisma.sql `e.id_proof_url IS NULL`);
                }
                else if (token === 'AGREEMENT_SIGNED') {
                    kycParts.push(Prisma.sql `e.agreement_url IS NOT NULL`);
                }
                else if (token === 'AGREEMENT_UNSIGNED') {
                    kycParts.push(Prisma.sql `e.agreement_url IS NULL`);
                }
                else if (token === 'POLICE_VERIFIED' || token === 'POLICE_PAID') {
                    kycParts.push(Prisma.sql `e."policeVerificationPaid" = true`);
                }
                else if (token === 'POLICE_PENDING') {
                    kycParts.push(Prisma.sql `e."policeVerificationPaid" = false`);
                }
            }
            if (kycParts.length > 0) {
                conditions.push(Prisma.sql `(${Prisma.join(kycParts, ' OR ')})`);
            }
        }
        const appTokens = parseTokens(query.appStatus).filter((t) => t !== 'ALL');
        if (appTokens.length > 0) {
            const appParts = [];
            if (appTokens.includes('ON_APP') || appTokens.includes('ACTIVE')) {
                appParts.push(Prisma.sql `e."onApp" = true`);
            }
            if (appTokens.includes('NOT_ON_APP') || appTokens.includes('INACTIVE')) {
                appParts.push(Prisma.sql `e."onApp" = false`);
            }
            if (appParts.length > 0) {
                conditions.push(Prisma.sql `(${Prisma.join(appParts, ' OR ')})`);
            }
        }
        if (tenantTokens.length > 0) {
            const tParts = [];
            for (const token of tenantTokens) {
                if (token === 'UNPAID_DUES') {
                    tParts.push(Prisma.sql `e.dues > 0`);
                }
                else if (token === 'ALL_DUES_PAID') {
                    tParts.push(Prisma.sql `e.dues <= 0`);
                }
                else if (token === 'NEW_TENANTS') {
                    tParts.push(Prisma.sql `(e.status IN ('ACTIVE', 'NOTICE_PERIOD', 'PENDING_MOVE_IN') AND e.joining_date >= (${todayIso}::date - interval '30 days')::date)`);
                }
                else if (token === 'CONTACT_ADDED') {
                    tParts.push(Prisma.sql `(COALESCE(BTRIM(e.parent_phone), '') <> '' OR COALESCE(BTRIM(e.emergency_contact), '') <> '')`);
                }
                else if (token === 'CONTACT_NOT_ADDED') {
                    tParts.push(Prisma.sql `(COALESCE(BTRIM(e.parent_phone), '') = '' AND COALESCE(BTRIM(e.emergency_contact), '') = '')`);
                }
                else if (token === 'PROFILE_COMPLETE') {
                    tParts.push(Prisma.sql `(e.id_proof_url IS NOT NULL AND e.agreement_url IS NOT NULL AND (COALESCE(BTRIM(e.parent_phone), '') <> '' OR COALESCE(BTRIM(e.emergency_contact), '') <> ''))`);
                }
                else if (token === 'PROFILE_INCOMPLETE') {
                    tParts.push(Prisma.sql `(e.id_proof_url IS NULL OR e.agreement_url IS NULL OR (COALESCE(BTRIM(e.parent_phone), '') = '' AND COALESCE(BTRIM(e.emergency_contact), '') = ''))`);
                }
                else if (token === 'UNDER_NOTICE' || token === 'NOTICE_PERIOD') {
                    tParts.push(Prisma.sql `e.status = 'NOTICE_PERIOD'`);
                }
                else if (token === 'PENDING_MOVE_IN' || token === 'JOINING_REQUESTS') {
                    tParts.push(Prisma.sql `e.status = 'PENDING_MOVE_IN'`);
                }
                else if (token === 'ACTIVE') {
                    tParts.push(Prisma.sql `e.status = 'ACTIVE'`);
                }
                else if (token === 'MOVED_OUT') {
                    tParts.push(Prisma.sql `e.status = 'MOVED_OUT'`);
                }
                else if (token === 'NOT_ON_APP') {
                    tParts.push(Prisma.sql `e."onApp" = false`);
                }
            }
            if (tParts.length > 0) {
                conditions.push(Prisma.sql `(${Prisma.join(tParts, ' OR ')})`);
            }
        }
        const depositTokens = parseTokens(query.depositStatus).filter((t) => t !== 'ALL');
        if (depositTokens.length > 0) {
            const depParts = [];
            for (const token of depositTokens) {
                if (token === 'FULLY_PAID') {
                    depParts.push(Prisma.sql `e."depositStatus" = 'FULLY_PAID'`);
                }
                else if (token === 'PARTIALLY_PAID') {
                    depParts.push(Prisma.sql `e."depositStatus" = 'PARTIALLY_PAID'`);
                }
                else if (token === 'UNPAID') {
                    depParts.push(Prisma.sql `e."depositStatus" IN ('UNPAID', 'NONE')`);
                }
            }
            if (depParts.length > 0) {
                conditions.push(Prisma.sql `(${Prisma.join(depParts, ' OR ')})`);
            }
        }
        const autopayStatusTokens = parseTokens(query.autopayStatus).filter((t) => t !== 'ALL');
        if (autopayStatusTokens.length > 0) {
            conditions.push(Prisma.sql `e."autopayStatus" IN (${Prisma.join(autopayStatusTokens)})`);
        }
        const autopayTypeTokens = parseTokens(query.autopayType).filter((t) => t !== 'ALL');
        if (autopayTypeTokens.length > 0) {
            const normalizedTypes = autopayTypeTokens.map((t) => t === 'BANK' ? 'EMANDATE' : t);
            conditions.push(Prisma.sql `e."autopayChannel" IN (${Prisma.join(normalizedTypes)})`);
        }
        const stayTokens = parseTokens(query.stayType).filter((t) => t !== 'ALL');
        if (stayTokens.length > 0) {
            const normalizedStays = stayTokens.map((t) => t === 'SHORT_STAY' ? 'SHORT_TERM' : t === 'LONG_STAY' ? 'LONG_TERM' : t);
            conditions.push(Prisma.sql `UPPER(e.stay_type) IN (${Prisma.join(normalizedStays)})`);
        }
        const moveOutTokens = parseTokens(query.moveOutIn).filter((t) => t !== 'ALL');
        if (moveOutTokens.length > 0) {
            const targetDate = Prisma.sql `COALESCE(e.expected_vacating_date, e.move_out_date)`;
            const moParts = [];
            for (const token of moveOutTokens) {
                if (token === 'PAST') {
                    moParts.push(Prisma.sql `(${targetDate} < ${todayIso}::date)`);
                }
                else if (token === 'TODAY') {
                    moParts.push(Prisma.sql `(${targetDate} = ${todayIso}::date)`);
                }
                else if (token === 'TOMORROW') {
                    moParts.push(Prisma.sql `(${targetDate} = (${todayIso}::date + 1))`);
                }
                else if (token === '3_DAYS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + 3))`);
                }
                else if (token === '7_DAYS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + 7))`);
                }
                else if (token === '15_DAYS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + 15))`);
                }
                else if (token === '30_DAYS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + 30))`);
                }
                else if (token === 'CURRENT_MONTH') {
                    moParts.push(Prisma.sql `(${targetDate} >= date_trunc('month', ${todayIso}::date)::date AND ${targetDate} < (date_trunc('month', ${todayIso}::date) + interval '1 month')::date)`);
                }
                else if (token === 'NEXT_MONTH') {
                    moParts.push(Prisma.sql `(${targetDate} >= (date_trunc('month', ${todayIso}::date) + interval '1 month')::date AND ${targetDate} < (date_trunc('month', ${todayIso}::date) + interval '2 months')::date)`);
                }
                else if (token === 'NEXT_3_MONTHS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + interval '3 months')::date)`);
                }
                else if (token === 'NEXT_6_MONTHS') {
                    moParts.push(Prisma.sql `(${targetDate} >= ${todayIso}::date AND ${targetDate} <= (${todayIso}::date + interval '6 months')::date)`);
                }
            }
            if (moParts.length > 0) {
                conditions.push(Prisma.sql `(${targetDate} IS NOT NULL AND (${Prisma.join(moParts, ' OR ')}))`);
            }
        }
        const genderTokens = parseTokens(query.gender).filter((t) => t !== 'ALL');
        if (genderTokens.length > 0) {
            const normalizedGenders = new Set();
            for (const token of genderTokens) {
                if (token === 'OTHER') {
                    normalizedGenders.add('UNISEX');
                    normalizedGenders.add('OTHER');
                }
                else {
                    normalizedGenders.add(token);
                }
            }
            conditions.push(Prisma.sql `UPPER(COALESCE(e."roomGender", 'UNISEX')) IN (${Prisma.join([...normalizedGenders])})`);
        }
        const moveInStart = presetStartIso(query.moveInPreset);
        if (moveInStart) {
            conditions.push(Prisma.sql `e.move_in_date >= ${moveInStart}::timestamptz::date`);
        }
        const createdAtStart = presetStartIso(query.createdAtPreset);
        if (createdAtStart) {
            conditions.push(Prisma.sql `e.created_at >= ${createdAtStart}::timestamptz`);
        }
        if (query.search) {
            for (const rawTerm of query.search.split(/\s+/).filter(Boolean)) {
                const term = `%${rawTerm.replace(/[\\%_]/g, '\\$&')}%`;
                conditions.push(Prisma.sql `(e.first_name ILIKE ${term} OR COALESCE(e.last_name, '') ILIKE ${term} OR e.mobile ILIKE ${term} OR COALESCE(e.alternate_phone, '') ILIKE ${term} OR COALESCE(e."roomNumber", '') ILIKE ${term} OR COALESCE(e."bedNumber", '') ILIKE ${term})`);
            }
        }
        const dir = query.sortOrder === 'asc' ? Prisma.sql `ASC` : Prisma.sql `DESC`;
        const orderSql = query.sortBy === 'name'
            ? Prisma.sql `e.first_name ${dir}, COALESCE(e.last_name, '') ${dir}, e.id ASC`
            : query.sortBy === 'room'
                ? Prisma.sql `e."roomNumber" ${dir} NULLS LAST, e."bedNumber" ASC NULLS LAST, e.id ASC`
                : query.sortBy === 'rent'
                    ? Prisma.sql `e.monthly_rent ${dir}, e.id ASC`
                    : query.sortBy === 'joiningDate'
                        ? Prisma.sql `e.joining_date ${dir}, e.created_at ${dir}, e.id ASC`
                        : query.sortBy === 'checkOutDate' || query.sortBy === 'moveOutDate'
                            ? Prisma.sql `COALESCE(e.expected_vacating_date, e.move_out_date) ${dir} NULLS LAST, e.id ASC`
                            : query.sortBy === 'paidAmount'
                                ? Prisma.sql `e."paidAmount" ${dir}, e.id ASC`
                                : query.sortBy === 'dues'
                                    ? Prisma.sql `e.dues ${dir}, e.id ASC`
                                    : query.sortBy === 'status'
                                        ? Prisma.sql `e.status ${dir}, e.id ASC`
                                        : Prisma.sql `e.created_at ${dir}, e.id DESC`;
        const [result] = await this.prisma.$queryRaw(Prisma.sql `
      WITH enriched AS (
        SELECT
          r.*,
          p.name AS "propertyName",
          p.type AS "propertyType",
          room.room_number AS "roomNumber",
          room.floor AS "roomFloor",
          room.sharing_type AS "roomSharingType",
          room.gender AS "roomGender",
          bed.bed_number AS "bedNumber",
          COALESCE(bill.dues, 0)::float8 AS dues,
          COALESCE(bill.paid_amount, 0)::float8 AS "paidAmount",
          COALESCE(bill.is_overdue, false) AS "isOverdue",
          COALESCE(bill.police_paid, false) AS "policeVerificationPaid",
          CASE
            WHEN COALESCE(bill.deposit_billed, 0) > 0 AND COALESCE(bill.deposit_paid, 0) >= COALESCE(bill.deposit_billed, 0) THEN 'FULLY_PAID'
            WHEN COALESCE(bill.deposit_paid, 0) > 0 AND COALESCE(bill.deposit_paid, 0) < GREATEST(COALESCE(bill.deposit_billed, 0), r.security_deposit) THEN 'PARTIALLY_PAID'
            WHEN r.security_deposit > 0 AND COALESCE(bill.deposit_paid, 0) >= r.security_deposit THEN 'FULLY_PAID'
            WHEN GREATEST(COALESCE(bill.deposit_billed, 0), r.security_deposit) > 0 THEN 'UNPAID'
            ELSE 'NONE'
          END AS "depositStatus",
          (m.status = 'ACTIVE') AS "autopayActive",
          CASE
            WHEN m.status = 'ACTIVE' THEN 'ACTIVE'
            WHEN m.status = 'PAUSED' THEN 'PAUSED'
            WHEN m.status IN ('CREATED', 'AUTHENTICATED', 'PENDING') THEN 'PENDING'
            WHEN m.status IN ('REVOKED', 'COMPLETED', 'EXPIRED') THEN 'CANCELLED'
            ELSE 'INACTIVE'
          END AS "autopayStatus",
          m.mandate_channel::text AS "autopayChannel",
          EXISTS (
            SELECT 1 FROM users u
            WHERE u.mobile = r.mobile
              AND u.mobile_verified = true
              AND u.is_active = true
          ) AS "onApp"
        FROM residents r
        JOIN properties p ON p.id = r.property_id
        LEFT JOIN rooms room ON room.id = r.room_id
        LEFT JOIN beds bed ON bed.id = r.bed_id
        LEFT JOIN LATERAL (
          SELECT
            SUM(CASE WHEN b.status IN ('ISSUED','DUE','PARTIALLY_PAID','OVERDUE') THEN GREATEST(0, b.amount::bigint - b.paid_amount) ELSE 0 END) AS dues,
            SUM(CASE WHEN b.status <> 'CANCELLED' THEN b.paid_amount::bigint ELSE 0 END) AS paid_amount,
            BOOL_OR(b.status IN ('ISSUED','DUE','PARTIALLY_PAID','OVERDUE') AND b.due_date < ${todayIso}::date) AS is_overdue,
            SUM(CASE WHEN b.type = 'SECURITY_DEPOSIT' AND b.status <> 'CANCELLED' THEN b.amount::bigint ELSE 0 END) AS deposit_billed,
            SUM(CASE WHEN b.type = 'SECURITY_DEPOSIT' AND b.status <> 'CANCELLED' THEN b.paid_amount::bigint ELSE 0 END) AS deposit_paid,
            BOOL_OR(b.status = 'PAID' AND b.description ILIKE '%police%') AS police_paid
          FROM billing_records b
          WHERE b.resident_id = r.id AND b.organization_id = ${orgId}::uuid
        ) bill ON true
        LEFT JOIN LATERAL (
          SELECT tm.status, tm.mandate_channel
          FROM tenant_mandates tm
          WHERE tm.tenant_id = r.id
            AND tm.organization_id = ${orgId}::uuid
            AND tm.collection_mode = 'AUTOPAY'
          ORDER BY
            CASE tm.status
              WHEN 'ACTIVE' THEN 1
              WHEN 'PAUSED' THEN 2
              WHEN 'PENDING' THEN 3
              WHEN 'AUTHENTICATED' THEN 4
              WHEN 'CREATED' THEN 5
              ELSE 6
            END,
            tm.updated_at DESC
          LIMIT 1
        ) m ON true
        WHERE r.organization_id = ${orgId}::uuid
      ), filtered AS (
        SELECT e.* FROM enriched e
        WHERE ${Prisma.join(conditions, ' AND ')}
      ), page AS (
        SELECT e.* FROM filtered e
        ORDER BY ${orderSql}
        OFFSET ${(query.page - 1) * query.limit} LIMIT ${query.limit}
      )
      SELECT
        (SELECT COUNT(*)::int FROM filtered) AS total,
        (SELECT jsonb_agg(jsonb_build_object(
          'id', e.id,
          'organizationId', e.organization_id,
          'propertyId', e.property_id,
          'roomId', e.room_id,
          'bedId', e.bed_id,
          'firstName', e.first_name,
          'lastName', e.last_name,
          'email', e.email,
          'mobile', e.mobile,
          'whatsappNumber', e.whatsapp_number,
          'alternatePhone', e.alternate_phone,
          'sendWhatsappReminder', e.send_whatsapp_reminder,
          'emergencyContact', e.emergency_contact,
          'permanentAddress', e.permanent_address,
          'parentName', e.parent_name,
          'parentPhone', e.parent_phone,
          'idProofUrl', e.id_proof_url,
          'agreementUrl', e.agreement_url,
          'profession', e.profession,
          'status', e.status,
          'stayType', e.stay_type,
          'tenantType', e.tenant_type,
          'noticePeriodDays', e.notice_period_days,
          'agreementPeriodMonths', e.agreement_period_months,
          'monthlyRent', e.monthly_rent,
          'rentalFrequencyMonths', e.rental_frequency_months,
          'securityDeposit', e.security_deposit,
          'joiningDate', e.joining_date,
          'moveInDate', e.move_in_date,
          'moveOutDate', e.move_out_date,
          'expectedVacatingDate', e.expected_vacating_date,
          'lockInEndDate', e.lock_in_end_date,
          'rentDueDay', e.rent_due_day,
          'notes', e.notes,
          'autopayActive', e."autopayActive",
          'autopayStatus', e."autopayStatus",
          'autopayType', CASE WHEN e."autopayChannel" = 'EMANDATE' THEN 'BANK' ELSE e."autopayChannel" END,
          'depositStatus', e."depositStatus",
          'onApp', e."onApp",
          'policeVerificationPaid', e."policeVerificationPaid",
          'dues', e.dues,
          'paidAmount', e."paidAmount",
          'isOverdue', e."isOverdue",
          'createdAt', e.created_at,
          'updatedAt', e.updated_at,
          'property', jsonb_build_object('id', e.property_id, 'name', e."propertyName", 'type', e."propertyType"),
          'room', CASE WHEN e.room_id IS NULL THEN NULL ELSE jsonb_build_object(
            'id', e.room_id,
            'roomNumber', e."roomNumber",
            'floor', e."roomFloor",
            'sharingType', e."roomSharingType",
            'gender', e."roomGender"
          ) END,
          'bed', CASE WHEN e.bed_id IS NULL THEN NULL ELSE jsonb_build_object(
            'id', e.bed_id,
            'bedNumber', e."bedNumber"
          ) END
        ) ORDER BY ${orderSql}) FROM page e) AS data
    `);
        return buildOffsetResponse(result?.data ?? [], result?.total ?? 0, query.page, query.limit);
    }
    async findById(id, orgId) {
        const resident = await this.prisma.resident.findFirst({
            where: { id, organizationId: orgId },
            include: {
                mandates: {
                    where: {
                        organizationId: orgId,
                        status: 'ACTIVE',
                        collectionMode: 'AUTOPAY',
                    },
                    select: { id: true },
                    take: 1,
                },
                property: {
                    select: { id: true, name: true, type: true, rentDueDay: true },
                },
                room: {
                    select: {
                        id: true,
                        roomNumber: true,
                        floor: true,
                        sharingType: true,
                    },
                },
                bed: { select: { id: true, bedNumber: true } },
                occupancyHistory: {
                    orderBy: { startDate: 'desc' },
                },
            },
        });
        if (!resident) {
            throw new NotFoundError('Resident', id);
        }
        const billingSummary = await this.prisma.billingRecord.aggregate({
            where: {
                residentId: id,
                organizationId: orgId,
                status: { not: 'CANCELLED' },
            },
            _sum: {
                amount: true,
                paidAmount: true,
            },
        });
        const totalBilled = billingSummary._sum.amount ?? 0;
        const totalPaid = billingSummary._sum.paidAmount ?? 0;
        const outstandingBalance = totalBilled - totalPaid;
        const { mandates, ...profile } = resident;
        return {
            ...profile,
            autopayActive: mandates.length > 0,
            financialSummary: {
                totalBilled,
                totalPaid,
                outstandingBalance,
            },
        };
    }
    async update(id, dto, orgId, userId) {
        const resident = await this.prisma.resident.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!resident) {
            throw new NotFoundError('Resident', id);
        }
        if (dto.monthlyRent !== undefined &&
            dto.monthlyRent * resident.rentalFrequencyMonths > 2_147_483_647) {
            throw new BadRequestException('The rent for one billing period is too large');
        }
        const updated = await this.prisma.resident.update({
            where: { id },
            data: {
                ...dto,
                version: { increment: 1 },
            },
        });
        await this.prisma.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: 'resident.update',
                entityType: 'Resident',
                entityId: id,
            },
        });
        return updated;
    }
    async reallocate(residentId, dto, orgId, userId) {
        const resident = await this.prisma.resident.findFirst({
            where: { id: residentId, organizationId: orgId },
        });
        if (!resident) {
            throw new NotFoundError('Resident', residentId);
        }
        if (resident.status !== 'ACTIVE' && resident.status !== 'NOTICE_PERIOD') {
            throw new BadRequestException('Only active residents can be reallocated');
        }
        const propertyId = dto.propertyId ?? resident.propertyId;
        const oldRoomId = resident.roomId;
        const oldBedId = resident.bedId;
        const newRent = dto.newRentAmount ?? resident.monthlyRent;
        if (newRent * resident.rentalFrequencyMonths > 2_147_483_647) {
            throw new BadRequestException('The rent for one billing period is too large');
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id = ${residentId}::uuid AND organization_id = ${orgId}::uuid FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM rooms WHERE id IN (${dto.roomId}::uuid, ${oldRoomId}::uuid) AND organization_id = ${orgId}::uuid ORDER BY id FOR NO KEY UPDATE`;
            const room = await tx.room.findFirst({
                where: {
                    id: dto.roomId,
                    organizationId: orgId,
                    propertyId,
                    isDisabledForRent: false,
                    status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                },
                select: { id: true },
            });
            if (!room)
                throw new NotFoundError('Target room', dto.roomId);
            if (propertyId !== resident.propertyId) {
                await this.requireAutopayCancelled(tx, orgId, residentId, 'changing property');
            }
            const updated = await tx.resident.updateMany({
                where: {
                    id: residentId,
                    organizationId: orgId,
                    version: resident.version,
                },
                data: {
                    propertyId,
                    roomId: room.id,
                    monthlyRent: newRent,
                    version: { increment: 1 },
                },
            });
            if (updated.count !== 1)
                throw new ConflictError('Tenant allocation has changed');
            if (oldBedId && oldBedId !== dto.bedId) {
                await tx.bed.update({
                    where: { id: oldBedId },
                    data: { status: 'AVAILABLE' },
                });
            }
            if (dto.bedId && dto.bedId !== oldBedId) {
                const claimed = await tx.bed.updateMany({
                    where: {
                        id: dto.bedId,
                        roomId: room.id,
                        organizationId: orgId,
                        isDisabledForRent: false,
                        status: 'AVAILABLE',
                    },
                    data: { status: 'OCCUPIED' },
                });
                if (claimed.count !== 1)
                    throw new ConflictError('The selected bed is no longer available');
            }
            if (dto.bedId && dto.bedId === oldBedId && oldRoomId !== room.id) {
                throw new ConflictError('Selected bed does not belong to the selected room');
            }
            const activeRecord = await tx.occupancyRecord.findFirst({
                where: { residentId, endDate: null },
            });
            if (activeRecord) {
                await tx.occupancyRecord.update({
                    where: { id: activeRecord.id },
                    data: {
                        endDate: new Date(),
                        reason: dto.reason,
                    },
                });
            }
            await tx.occupancyRecord.create({
                data: {
                    organizationId: orgId,
                    residentId,
                    propertyId,
                    roomId: dto.roomId,
                    bedId: dto.bedId,
                    monthlyRent: newRent,
                    startDate: new Date(),
                    reason: dto.reason,
                },
            });
            const updatedResident = await tx.resident.update({
                where: { id: residentId },
                data: { bedId: dto.bedId ?? null },
            });
            const roomIds = oldRoomId && oldRoomId !== dto.roomId
                ? [oldRoomId, dto.roomId]
                : [dto.roomId];
            for (const roomId of roomIds.sort()) {
                await this.recalculateRoomStatus(tx, roomId);
            }
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'resident.reallocate',
                    entityType: 'Resident',
                    entityId: residentId,
                    metadata: {
                        fromPropertyId: resident.propertyId,
                        toPropertyId: propertyId,
                        fromRoomId: oldRoomId,
                        fromBedId: oldBedId,
                        toRoomId: dto.roomId,
                        toBedId: dto.bedId,
                    },
                },
            });
            return updatedResident;
        });
    }
    async swapBeds(dto, orgId, userId) {
        if (dto.residentOneId === dto.residentTwoId) {
            throw new BadRequestException('Cannot swap bed with the same resident');
        }
        const [r1, r2] = await Promise.all([
            this.prisma.resident.findFirst({
                where: { id: dto.residentOneId, organizationId: orgId },
            }),
            this.prisma.resident.findFirst({
                where: { id: dto.residentTwoId, organizationId: orgId },
            }),
        ]);
        if (!r1)
            throw new NotFoundError('Resident 1', dto.residentOneId);
        if (!r2)
            throw new NotFoundError('Resident 2', dto.residentTwoId);
        if (!['ACTIVE', 'NOTICE_PERIOD'].includes(r1.status) ||
            !['ACTIVE', 'NOTICE_PERIOD'].includes(r2.status)) {
            throw new BadRequestException('Both residents must be currently active to swap beds');
        }
        if (!r1.roomId || !r1.bedId || !r2.roomId || !r2.bedId) {
            throw new BadRequestException('Both residents must have an assigned room and bed');
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM residents WHERE id IN (${r1.id}::uuid, ${r2.id}::uuid) ORDER BY id FOR UPDATE`;
            await tx.$queryRaw `SELECT id FROM rooms WHERE id IN (${r1.roomId}::uuid, ${r2.roomId}::uuid) ORDER BY id FOR NO KEY UPDATE`;
            await tx.$queryRaw `SELECT id FROM beds WHERE id IN (${r1.bedId}::uuid, ${r2.bedId}::uuid) ORDER BY id FOR NO KEY UPDATE`;
            const eligible = await tx.bed.count({
                where: {
                    id: { in: [r1.bedId, r2.bedId] },
                    organizationId: orgId,
                    status: 'OCCUPIED',
                    isDisabledForRent: false,
                    room: {
                        isDisabledForRent: false,
                        status: { notIn: ['ARCHIVED', 'UNDER_MAINTENANCE'] },
                    },
                },
            });
            if (eligible !== 2)
                throw new ConflictError('Both beds must be available for swapping');
            if (r1.propertyId !== r2.propertyId) {
                await this.requireAutopayCancelled(tx, orgId, r1.id, 'changing property');
                await this.requireAutopayCancelled(tx, orgId, r2.id, 'changing property');
            }
            const released = await tx.resident.updateMany({
                where: {
                    organizationId: orgId,
                    OR: [
                        { id: r1.id, bedId: r1.bedId, version: r1.version },
                        { id: r2.id, bedId: r2.bedId, version: r2.version },
                    ],
                },
                data: { bedId: null },
            });
            if (released.count !== 2)
                throw new ConflictError('Tenant allocation has changed');
            const now = new Date();
            await tx.occupancyRecord.updateMany({
                where: {
                    residentId: { in: [r1.id, r2.id] },
                    endDate: null,
                },
                data: { endDate: now, reason: dto.reason },
            });
            await tx.occupancyRecord.createMany({
                data: [
                    {
                        organizationId: orgId,
                        residentId: r1.id,
                        propertyId: r2.propertyId,
                        roomId: r2.roomId,
                        bedId: r2.bedId,
                        monthlyRent: r1.monthlyRent,
                        startDate: now,
                        reason: dto.reason,
                    },
                    {
                        organizationId: orgId,
                        residentId: r2.id,
                        propertyId: r1.propertyId,
                        roomId: r1.roomId,
                        bedId: r1.bedId,
                        monthlyRent: r2.monthlyRent,
                        startDate: now,
                        reason: dto.reason,
                    },
                ],
            });
            await tx.resident.update({
                where: { id: r1.id },
                data: {
                    propertyId: r2.propertyId,
                    roomId: r2.roomId,
                    bedId: r2.bedId,
                    version: { increment: 1 },
                },
            });
            await tx.resident.update({
                where: { id: r2.id },
                data: {
                    propertyId: r1.propertyId,
                    roomId: r1.roomId,
                    bedId: r1.bedId,
                    version: { increment: 1 },
                },
            });
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'resident.swap_beds',
                    entityType: 'Resident',
                    entityId: r1.id,
                    metadata: {
                        residentOneId: r1.id,
                        residentTwoId: r2.id,
                        r1Bed: r1.bedId,
                        r2Bed: r2.bedId,
                    },
                },
            });
            return {
                success: true,
                message: `Successfully swapped beds between ${r1.firstName} and ${r2.firstName}`,
            };
        });
    }
    async giveNotice(id, dto, orgId, userId) {
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.resident.updateMany({
                where: {
                    id,
                    organizationId: orgId,
                    status: { in: ['ACTIVE', 'NOTICE_PERIOD'] },
                },
                data: {
                    status: 'NOTICE_PERIOD',
                    expectedVacatingDate: dto.date,
                    version: { increment: 1 },
                },
            });
            if (!updated.count)
                throw new ConflictError('Notice requires an active tenant');
            await tx.auditLog.create({
                data: {
                    organizationId: orgId,
                    userId,
                    action: 'resident.notice',
                    entityType: 'Resident',
                    entityId: id,
                    metadata: { reason: dto.reason, expectedVacatingDate: dto.date },
                },
            });
            return { updated: true };
        });
    }
    async bulkMoveOut(dto, orgId, userId) {
        return this.prisma.$transaction(async (tx) => {
            for (const id of dto.residentIds) {
                await this.moveOutInTransaction(tx, id, dto, orgId, userId, dto.archive);
            }
            return { updated: dto.residentIds.length };
        }, { timeout: 15000 });
    }
    async moveOut(id, dto, orgId, userId) {
        return this.prisma.$transaction((tx) => this.moveOutInTransaction(tx, id, dto, orgId, userId, false));
    }
    async moveOutInTransaction(tx, id, dto, orgId, userId, archive) {
        const resident = await tx.resident.findFirst({
            where: { id, organizationId: orgId },
        });
        if (!resident) {
            throw new NotFoundError('Resident', id);
        }
        if ((!archive && resident.status === 'MOVED_OUT') ||
            resident.status === 'ARCHIVED') {
            throw new BadRequestException('Resident has already moved out');
        }
        if (resident.status !== 'MOVED_OUT') {
            await this.requireAutopayCancelled(tx, orgId, id, 'moving the tenant out');
        }
        const updated = await tx.resident.update({
            where: { id, version: resident.version },
            data: {
                status: archive ? 'ARCHIVED' : 'MOVED_OUT',
                moveOutDate: resident.moveOutDate ?? dto.moveOutDate,
                bedId: null,
                notes: dto.notes
                    ? `${resident.notes ?? ''}\nMove-out note: ${dto.notes}`
                    : resident.notes,
                version: { increment: 1 },
            },
        });
        if (resident.bedId) {
            await tx.bed.update({
                where: { id: resident.bedId },
                data: { status: 'AVAILABLE' },
            });
        }
        await tx.occupancyRecord.updateMany({
            where: { residentId: id, endDate: null },
            data: {
                endDate: dto.moveOutDate,
                reason: 'move_out',
            },
        });
        if (resident.roomId) {
            await this.recalculateRoomStatus(tx, resident.roomId);
        }
        await tx.auditLog.create({
            data: {
                organizationId: orgId,
                userId,
                action: archive ? 'resident.archive' : 'resident.move_out',
                entityType: 'Resident',
                entityId: id,
                metadata: { moveOutDate: dto.moveOutDate },
            },
        });
        return updated;
    }
    async requireAutopayCancelled(tx, orgId, residentId, action) {
        await tx.$queryRaw `SELECT id FROM residents WHERE id=${residentId}::uuid FOR UPDATE`;
        const mandate = await tx.tenantMandate.findFirst({
            where: {
                organizationId: orgId,
                tenantId: residentId,
                status: {
                    in: ['CREATED', 'AUTHENTICATED', 'ACTIVE', 'PENDING', 'PAUSED'],
                },
            },
            select: { id: true },
        });
        if (mandate)
            throw new ConflictError('Cancel the existing Autopay mandate before ' + action);
    }
    async recalculateRoomStatus(tx, roomId) {
        await tx.$queryRaw `SELECT id FROM rooms WHERE id = ${roomId}::uuid FOR NO KEY UPDATE`;
        const bedCounts = await tx.bed.groupBy({
            by: ['status'],
            where: { roomId, status: { not: 'ARCHIVED' } },
            _count: true,
        });
        let totalBeds = 0;
        let occupiedBeds = 0;
        for (const bedCount of bedCounts) {
            totalBeds += bedCount._count;
            if (bedCount.status === 'OCCUPIED') {
                occupiedBeds = bedCount._count;
            }
        }
        if (totalBeds === 0)
            return;
        let newStatus = 'AVAILABLE';
        if (occupiedBeds === totalBeds) {
            newStatus = 'OCCUPIED';
        }
        else if (occupiedBeds > 0) {
            newStatus = 'PARTIALLY_OCCUPIED';
        }
        await tx.room.update({
            where: { id: roomId },
            data: { status: newStatus },
        });
    }
};
ResidentsService = ResidentsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], ResidentsService);
export { ResidentsService };
//# sourceMappingURL=residents.service.js.map