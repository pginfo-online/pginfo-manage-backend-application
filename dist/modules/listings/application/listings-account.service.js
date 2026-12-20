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
var ListingsAccountService_1;
import { BadRequestException, ConflictException, ForbiddenException, HttpStatus, Inject, Injectable, NotFoundException, UnauthorizedException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { compare } from 'bcryptjs';
import { MongoServerError, ObjectId } from 'mongodb';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual, } from 'node:crypto';
import { AppError } from '../../../common/errors/index.js';
import { REDIS_CLIENT } from '../../../platform/cache/cache.module.js';
import { PrismaService } from '../../../platform/database/index.js';
import { maskMobile, SmsOtpService, } from '../../identity/infrastructure/sms-otp.service.js';
import { cloudinaryThumbnailUrl, computeDataQualityScore, LISTING_CATEGORIES, normalizeAmenities, normalizeIndianPhone, parseObjectId, slugify, } from '../domain/listings.constants.js';
import { GoogleMapsService } from '../infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../infrastructure/listings-mongo.service.js';
let ListingsAccountService = class ListingsAccountService {
    static { ListingsAccountService_1 = this; }
    prisma;
    mongo;
    cache;
    maps;
    smsOtp;
    config;
    redis;
    static OTP_TTL_SECONDS = 300;
    static OTP_COOLDOWN_SECONDS = 30;
    static OTP_MAX_ATTEMPTS = 5;
    constructor(prisma, mongo, cache, maps, smsOtp, config, redis) {
        this.prisma = prisma;
        this.mongo = mongo;
        this.cache = cache;
        this.maps = maps;
        this.smsOtp = smsOtp;
        this.config = config;
        this.redis = redis;
    }
    hashOtp(otp, salt, userId) {
        return createHmac('sha256', this.config.get('JWT_SECRET'))
            .update(`pginfo:listings-link-otp:v1:${userId}:${salt}:${otp}`)
            .digest('hex');
    }
    safeEqualHex(a, b) {
        const bufA = Buffer.from(a, 'hex');
        const bufB = Buffer.from(b, 'hex');
        return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
    }
    async status(userId) {
        const [link, user] = await Promise.all([
            this.prisma.listingIdentityLink.findUnique({ where: { userId } }),
            this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    mobile: true,
                    mobileVerified: true,
                    firstName: true,
                    lastName: true,
                    isActive: true,
                },
            }),
        ]);
        const centralPhone = user?.mobile
            ? normalizeIndianPhone(user.mobile)
            : null;
        if (link) {
            const mongoUser = await this.mongo.wrap(() => this.mongo
                .collection('users')
                .findOne({ _id: parseObjectId(link.mongoUserId, 'mongoUserId') }, { projection: { name: 1, phone: 1, phoneVerified: 1, isActive: 1 } }));
            if (mongoUser && mongoUser['isActive'] !== false) {
                return {
                    linked: true,
                    mongoUserId: link.mongoUserId,
                    phone: mongoUser['phone'] ?? centralPhone,
                    name: mongoUser['name'] ??
                        [user?.firstName, user?.lastName].filter(Boolean).join(' '),
                    centralMobile: centralPhone,
                    centralMobileVerified: Boolean(user?.mobileVerified),
                    hasExistingListingsAccount: true,
                };
            }
        }
        let hasExistingListingsAccount = false;
        if (centralPhone) {
            hasExistingListingsAccount = await this.mongo.wrap(async () => {
                const existing = await this.mongo
                    .collection('users')
                    .findOne({ phone: centralPhone, isActive: true }, { projection: { _id: 1 }, maxTimeMS: 2000 });
                return Boolean(existing);
            });
        }
        return {
            linked: false,
            mongoUserId: null,
            phone: null,
            name: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
            centralMobile: centralPhone,
            centralMobileVerified: Boolean(user?.mobileVerified),
            hasExistingListingsAccount,
        };
    }
    async link(userId, input) {
        const identifier = input.identifier.toLowerCase();
        const phone = identifier.replace(/^(?:\+91|91)(?=[6-9]\d{9}$)/, '');
        const filter = identifier.includes('@') ? { email: identifier } : { phone };
        const user = await this.mongo.wrap(() => this.mongo
            .collection('users')
            .findOne(filter, {
            projection: { password: 1, isActive: 1 },
            maxTimeMS: 2000,
        }));
        const hash = user?.['password'] ??
            '$2b$12$EAK8r8mA5zqYf4QpPA68MeC3MWggTRQ8gVztUJFXdzN7QYJQi6mBe';
        const valid = await compare(input.password, hash);
        if (!valid || !user?.['isActive'] || !user['password']) {
            throw new UnauthorizedException('Could not verify the listings account');
        }
        return this.persistLink(userId, user._id.toHexString());
    }
    async linkByVerifiedMobile(userId) {
        const existing = await this.prisma.listingIdentityLink.findUnique({
            where: { userId },
        });
        if (existing)
            return { linked: true, mongoUserId: existing.mongoUserId };
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                mobile: true,
                mobileVerified: true,
                isActive: true,
                firstName: true,
                lastName: true,
            },
        });
        const phone = user?.mobile ? normalizeIndianPhone(user.mobile) : null;
        if (!user?.isActive || !user.mobileVerified || !phone) {
            throw new ForbiddenException('Verify your mobile number to link your listings profile');
        }
        return this.findOrCreateMongoUserAndLink(userId, phone, [user.firstName, user.lastName].filter(Boolean).join(' '));
    }
    async enroll(userId) {
        return this.linkByVerifiedMobile(userId);
    }
    async sendLinkOtp(userId, rawMobile) {
        const mobile = normalizeIndianPhone(rawMobile);
        if (!mobile) {
            throw new AppError('INVALID_MOBILE', 'Please enter a valid 10-digit Indian mobile number.', HttpStatus.BAD_REQUEST);
        }
        const otpKey = `listings:link-otp:${userId}:${mobile}`;
        const rlKey = `listings:link-otp:rl:${userId}:${mobile}`;
        const existingRaw = await this.redis.get(otpKey);
        if (existingRaw) {
            const existing = JSON.parse(existingRaw);
            const elapsedSec = Math.floor((Date.now() - existing.createdAtMs) / 1000);
            const retryAfterSeconds = ListingsAccountService_1.OTP_COOLDOWN_SECONDS - elapsedSec;
            if (retryAfterSeconds > 0) {
                throw new AppError('OTP_COOLDOWN', `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`, HttpStatus.TOO_MANY_REQUESTS, { retryAfterSeconds });
            }
        }
        const sendCount = await this.redis.incr(rlKey);
        if (sendCount === 1) {
            await this.redis.expire(rlKey, 900);
        }
        if (sendCount > 5) {
            throw new AppError('OTP_RATE_LIMITED', 'Too many OTP requests. Please try again later.', HttpStatus.TOO_MANY_REQUESTS, { retryAfterSeconds: 60 });
        }
        const otp = randomInt(10_000).toString().padStart(4, '0');
        const salt = randomBytes(16).toString('hex');
        const record = {
            otpHash: this.hashOtp(otp, salt, userId),
            salt,
            attempts: 0,
            maxAttempts: ListingsAccountService_1.OTP_MAX_ATTEMPTS,
            createdAtMs: Date.now(),
        };
        await this.redis.set(otpKey, JSON.stringify(record), 'EX', ListingsAccountService_1.OTP_TTL_SECONDS);
        try {
            await this.smsOtp.sendVerificationOtp(mobile, otp);
        }
        catch (error) {
            await this.redis.del(otpKey);
            throw error;
        }
        return {
            success: true,
            mobile,
            maskedMobile: maskMobile(mobile),
            expiresInSeconds: ListingsAccountService_1.OTP_TTL_SECONDS,
            resendAfterSeconds: ListingsAccountService_1.OTP_COOLDOWN_SECONDS,
        };
    }
    async verifyLinkOtp(userId, rawMobile, otpInput) {
        const mobile = normalizeIndianPhone(rawMobile);
        if (!mobile) {
            throw new AppError('INVALID_MOBILE', 'Please enter a valid 10-digit Indian mobile number.', HttpStatus.BAD_REQUEST);
        }
        const otpKey = `listings:link-otp:${userId}:${mobile}`;
        const raw = await this.redis.get(otpKey);
        if (!raw) {
            throw new AppError('OTP_UNAVAILABLE', 'Invalid or expired OTP. Please request a new code.', HttpStatus.UNAUTHORIZED);
        }
        const record = JSON.parse(raw);
        if (record.attempts >= record.maxAttempts) {
            await this.redis.del(otpKey);
            throw new AppError('OTP_ATTEMPTS_EXCEEDED', 'Too many incorrect OTP attempts. Please request a new code.', HttpStatus.TOO_MANY_REQUESTS);
        }
        const candidateHash = this.hashOtp(otpInput.trim(), record.salt, userId);
        if (!this.safeEqualHex(candidateHash, record.otpHash)) {
            record.attempts += 1;
            const ttl = await this.redis.ttl(otpKey);
            await this.redis.set(otpKey, JSON.stringify(record), 'EX', Math.max(10, ttl > 0 ? ttl : 60));
            const remaining = record.maxAttempts - record.attempts;
            if (remaining <= 0) {
                await this.redis.del(otpKey);
                throw new AppError('OTP_ATTEMPTS_EXCEEDED', 'Too many incorrect OTP attempts. Please request a new code.', HttpStatus.TOO_MANY_REQUESTS);
            }
            throw new AppError('OTP_INVALID', `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`, HttpStatus.UNAUTHORIZED);
        }
        await this.redis.del(otpKey);
        const centralUser = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { firstName: true, lastName: true, mobile: true, mobileVerified: true },
        });
        if (!centralUser?.mobile) {
            await this.prisma.user
                .updateMany({
                where: { id: userId, mobile: null },
                data: { mobile, mobileVerified: true },
            })
                .catch(() => undefined);
        }
        return this.findOrCreateMongoUserAndLink(userId, mobile, [centralUser?.firstName, centralUser?.lastName].filter(Boolean).join(' '));
    }
    async findOrCreateMongoUserAndLink(userId, phone, displayName) {
        return this.mongo.wrap(async () => {
            const usersCol = this.mongo.collection('users');
            const existingMongoUser = await usersCol.findOne({ phone }, { projection: { _id: 1, isActive: 1 } });
            if (existingMongoUser) {
                if (existingMongoUser['isActive'] === false) {
                    throw new ForbiddenException('This listings account is inactive');
                }
                await usersCol.updateOne({ _id: existingMongoUser._id }, {
                    $set: {
                        phoneVerified: true,
                        centralUserId: userId,
                        updatedAt: new Date(),
                    },
                });
                return this.persistLink(userId, existingMongoUser._id.toHexString(), phone);
            }
            const _id = new ObjectId(createHash('sha256')
                .update('listings-profile/' + userId)
                .digest()
                .subarray(0, 12));
            const now = new Date();
            try {
                await usersCol.updateOne({ _id, centralUserId: userId }, {
                    $setOnInsert: {
                        _id,
                        centralUserId: userId,
                        name: displayName || `User ${phone.slice(-4)}`,
                        phone,
                        phoneVerified: true,
                        isActive: true,
                        role: 'tenant',
                        roles: ['tenant'],
                        createdAt: now,
                        updatedAt: now,
                    },
                }, { upsert: true });
            }
            catch (error) {
                if (error instanceof MongoServerError && error.code === 11000) {
                    const fallback = await usersCol.findOne({ phone }, { projection: { _id: 1 } });
                    if (fallback) {
                        return this.persistLink(userId, fallback._id.toHexString(), phone);
                    }
                    throw new ConflictException('A listings profile already exists for this number.');
                }
                throw error;
            }
            return this.persistLink(userId, _id.toHexString(), phone);
        });
    }
    async persistLink(userId, mongoUserId, phone) {
        try {
            await this.prisma.listingIdentityLink.upsert({
                where: { userId },
                update: { mongoUserId, linkedAt: new Date() },
                create: { userId, mongoUserId },
            });
        }
        catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError) ||
                error.code !== 'P2002') {
                throw error;
            }
            const existing = await this.prisma.listingIdentityLink.findUnique({
                where: { userId },
            });
            if (existing?.mongoUserId !== mongoUserId) {
                throw new ConflictException('This listings mobile number is already linked to another account');
            }
        }
        return { linked: true, mongoUserId, phone: phone ?? null };
    }
    async resolveOwnerOrTenant(userId) {
        const link = await this.prisma.listingIdentityLink.findUnique({
            where: { userId },
        });
        if (!link)
            throw new ForbiddenException('Link your listings account first');
        const mongoId = parseObjectId(link.mongoUserId, 'mongoUserId');
        const active = await this.mongo
            .collection('users')
            .findOne({ _id: mongoId, isActive: true }, { projection: { _id: 1 }, maxTimeMS: 2000 });
        if (!active)
            throw new ForbiddenException('Listings account unavailable');
        return mongoId;
    }
    async save(userId, id, type, message) {
        const propertyId = parseObjectId(id, 'propertyId');
        return this.mongo.wrap(async () => {
            const tenant = await this.resolveOwnerOrTenant(userId);
            return this.mongo.withTransaction(async (session, db) => {
                const property = await db.collection('properties').findOne({
                    _id: propertyId,
                    status: 'approved',
                    category: { $in: [...LISTING_CATEGORIES] },
                }, { session, projection: { owner: 1, category: 1 } });
                if (!property)
                    throw new NotFoundException('Listing unavailable');
                if (property['owner'] instanceof ObjectId && tenant.equals(property['owner'])) {
                    throw new BadRequestException('This is your own listing');
                }
                if (type === 'inquiry' &&
                    !(await db
                        .collection('users')
                        .findOne({ _id: property['owner'], isActive: true }, { session, projection: { _id: 1 } }))) {
                    throw new ConflictException('This listing cannot currently receive enquiries. Use the published contact number when available.');
                }
                const now = new Date();
                const result = await db.collection('leads').updateOne({
                    tenant,
                    type,
                    $or: [
                        { property: propertyId },
                        { pg: propertyId, property: null },
                    ],
                }, {
                    $setOnInsert: {
                        tenant,
                        type,
                        pg: propertyId,
                        property: propertyId,
                        category: property['category'],
                        ...(message && { message }),
                        isRead: false,
                        createdAt: now,
                        updatedAt: now,
                    },
                }, { upsert: true, session });
                if (result.upsertedCount && type === 'inquiry') {
                    await db
                        .collection('properties')
                        .updateOne({ _id: propertyId }, { $inc: { inquiries: 1 } }, { session });
                }
                return { saved: true };
            });
        });
    }
    async submit(userId, input) {
        return this.mongo.wrap(async () => {
            const owner = await this.resolveOwnerOrTenant(userId);
            const db = this.mongo.db();
            const properties = db.collection('properties');
            const _id = new ObjectId(createHash('sha256')
                .update(owner.toHexString() + '/' + input.requestId)
                .digest()
                .subarray(0, 12));
            const fingerprint = createHash('sha256')
                .update(JSON.stringify(input))
                .digest('hex');
            const existing = await properties.findOne({ _id }, { projection: { submissionDigest: 1, status: 1 } });
            if (existing) {
                if (existing['submissionDigest'] !== fingerprint) {
                    throw new ConflictException('Submission key already used');
                }
                return { id: _id.toHexString(), status: existing['status'] };
            }
            const cityId = parseObjectId(input.cityId, 'cityId');
            const areaId = parseObjectId(input.areaId, 'areaId');
            const [city, area] = await Promise.all([
                db
                    .collection('cities')
                    .findOne({ _id: cityId, isActive: true }, { projection: { name: 1, state: 1 } }),
                db
                    .collection('areas')
                    .findOne({ _id: areaId, city: cityId, isActive: true }, { projection: { name: 1 } }),
            ]);
            if (!city || !area) {
                throw new BadRequestException('Select an active area in the selected city');
            }
            let lat = input.latitude;
            let lng = input.longitude;
            let googlePlaceId = '';
            if (lat === undefined || lng === undefined) {
                const geocoded = await this.maps.geocode(`${input.address}, ${String(area['name'])}, ${String(city['name'])}`);
                if (geocoded) {
                    lat = geocoded.lat;
                    lng = geocoded.lng;
                    googlePlaceId = geocoded.placeId ?? '';
                }
            }
            const normalizedAmenities = normalizeAmenities(input.amenities ?? []);
            const hasExplicitMain = (input.photos ?? []).some((p) => Boolean(p.isMain));
            const photos = (input.photos ?? []).map((p, idx) => ({
                _id: new ObjectId(),
                url: p.url,
                publicId: p.publicId ?? '',
                caption: p.caption ?? '',
                isMain: hasExplicitMain ? Boolean(p.isMain) : idx === 0,
                order: p.order ?? idx,
            }));
            let expectedPrice = input.expectedPrice;
            let securityDeposit = input.securityDeposit ?? 0;
            let details;
            if (input.category === 'pg') {
                const roomConfigs = input.roomConfigs && input.roomConfigs.length > 0
                    ? input.roomConfigs.map((rc) => ({
                        _id: new ObjectId(),
                        shareType: rc.shareType,
                        rent: rc.rent,
                        monthlyRent: rc.rent,
                        depositAmount: rc.depositAmount ?? input.securityDeposit ?? 0,
                        totalBeds: rc.totalBeds ?? 1,
                        availableBeds: rc.availableBeds ?? rc.totalBeds ?? 1,
                        bathroomType: rc.bathroomType ?? 'shared',
                        acIncluded: Boolean(rc.acIncluded),
                    }))
                    : [
                        {
                            _id: new ObjectId(),
                            shareType: input.shareType ?? 'single',
                            rent: input.expectedPrice,
                            monthlyRent: input.expectedPrice,
                            depositAmount: input.securityDeposit ?? 0,
                            totalBeds: 1,
                            availableBeds: 1,
                            bathroomType: 'shared',
                            acIncluded: normalizedAmenities.includes('AC'),
                        },
                    ];
                const minRoomRent = Math.min(...roomConfigs.map((r) => r.rent));
                if (minRoomRent > 0)
                    expectedPrice = minRoomRent;
                if (securityDeposit === 0) {
                    const deposits = roomConfigs
                        .map((r) => r.depositAmount)
                        .filter((d) => d > 0);
                    if (deposits.length > 0)
                        securityDeposit = Math.min(...deposits);
                }
                details = {
                    pgDetails: {
                        propertySubtype: input.propertySubtype ?? 'PG',
                        gender: input.gender ?? 'any',
                        preferredTenants: input.preferredTenants ?? ['any'],
                        roomConfigs,
                        foodIncluded: Boolean(input.foodIncluded),
                        food: input.food ?? 'none',
                        foodInfo: {
                            provided: Boolean(input.foodIncluded || input.food !== 'none'),
                            type: input.food === 'none' ? 'veg' : input.food,
                            includedInRent: Boolean(input.foodIncluded),
                            ...(input.mealTimings && { mealTimings: input.mealTimings }),
                        },
                        rules: {
                            smokingAllowed: input.rules?.smokingAllowed ?? false,
                            alcoholAllowed: input.rules?.alcoholAllowed ?? false,
                            petsAllowed: input.rules?.petsAllowed ?? false,
                            guestsAllowed: input.rules?.guestsAllowed ?? true,
                            visitorPolicy: input.rules?.visitorPolicy ?? 'lobby_only',
                            curfewTime: input.rules?.curfewTime ?? '',
                            cookingAllowed: input.rules?.cookingAllowed ?? false,
                            nonVegAllowed: input.rules?.nonVegAllowed ?? true,
                            customRules: [],
                        },
                        noticePeriod: input.noticePeriod ?? 30,
                        minStay: input.minStay ?? 1,
                        floors: input.floors ?? 1,
                        totalRooms: input.totalRooms ?? roomConfigs.length,
                        isAvailable: true,
                    },
                };
            }
            else if (input.category === 'commercial') {
                details = {
                    commercialDetails: {
                        commercialSubtype: input.commercialSubtype,
                        carpetAreaSqFt: input.carpetAreaSqFt,
                        fitoutStatus: input.fitoutStatus ?? 'bare_shell',
                        floorNumber: input.floorNumber,
                        totalFloors: input.totalFloors,
                        coveredParkingSlots: input.coveredParkingSlots ?? 0,
                    },
                };
            }
            else {
                details = {
                    residentialDetails: {
                        propertySubtype: input.propertySubtype ?? 'apartment_flat',
                        bhk: input.bhk,
                        bedrooms: input.bedrooms ?? 1,
                        bathrooms: input.bathrooms,
                        balconies: input.balconies ?? 0,
                        carpetAreaSqFt: input.carpetAreaSqFt,
                        furnishingStatus: input.furnishingStatus ?? 'semi_furnished',
                        floorNumber: input.floorNumber,
                        totalFloors: input.totalFloors,
                        facing: input.facing ?? "Don't Know",
                        preferredTenants: input.preferredTenants ?? ['any'],
                    },
                };
            }
            const now = new Date();
            const status = input.status ?? 'submitted';
            const dataQualityScore = computeDataQualityScore({
                description: input.description,
                photosCount: photos.length,
                amenitiesCount: normalizedAmenities.length,
                hasCoordinates: lat !== undefined && lng !== undefined,
                hasRoomOrSpecDetails: true,
            });
            const listing = {
                _id,
                owner,
                cityId,
                areaId,
                city: city['name'],
                state: city['state'] ?? '',
                country: 'India',
                area: area['name'],
                title: input.title,
                slug: `${slugify(input.title)}-${_id.toHexString()}`,
                description: input.description ?? '',
                address: input.address,
                landmark: input.landmark ?? '',
                postalCode: input.pincode ?? '',
                googlePlaceId,
                ...(lat !== undefined &&
                    lng !== undefined &&
                    !(lat === 0 && lng === 0) && {
                    latitude: lat,
                    longitude: lng,
                    location: { type: 'Point', coordinates: [lng, lat] },
                }),
                contactPhone: input.contactPhone,
                contactWhatsapp: input.contactWhatsapp ?? input.contactPhone,
                preferredContactHours: input.preferredContactHours ?? '',
                category: input.category,
                purpose: input.purpose,
                pricing: {
                    expectedPrice,
                    securityDeposit,
                    bookingAmount: input.bookingAmount ?? 0,
                    maintenanceCharges: input.maintenanceCharges ?? 0,
                    maintenanceType: 'included',
                    pricingNegotiable: Boolean(input.pricingNegotiable),
                },
                ...details,
                photos,
                amenities: normalizedAmenities,
                listedBy: input.listedBy ?? 'owner',
                isVerified: false,
                isFeatured: false,
                dataQualityScore,
                views: 0,
                inquiries: 0,
                status,
                statusHistory: [
                    {
                        status,
                        changedAt: now,
                        changedBy: owner,
                        reason: status === 'draft'
                            ? 'Listing saved as draft'
                            : 'Property listing submitted for review',
                    },
                ],
                submissionDigest: fingerprint,
                createdAt: now,
                updatedAt: now,
            };
            await properties.updateOne({ _id, submissionDigest: fingerprint }, { $setOnInsert: listing }, { upsert: true });
            await Promise.all([
                db
                    .collection('users')
                    .updateOne({ _id: owner }, { $addToSet: { roles: 'owner' }, $set: { updatedAt: now } }),
                db.collection('propertyaudits').insertOne({
                    propertyId: _id,
                    action: status === 'draft' ? 'created' : 'submitted',
                    previousStatus: null,
                    newStatus: status,
                    actor: owner,
                    actorRole: 'owner',
                    reason: 'Created via consolidated PGInfo mobile app',
                    createdAt: now,
                }),
            ]);
            return { id: _id.toHexString(), status, dataQualityScore };
        });
    }
    async updateSubmission(userId, id, input) {
        const targetId = parseObjectId(id, 'propertyId');
        return this.mongo.wrap(async () => {
            const owner = await this.resolveOwnerOrTenant(userId);
            const db = this.mongo.db();
            const existing = await db.collection('properties').findOne({ _id: targetId, owner }, { projection: { status: 1, updatedAt: 1 } });
            if (!existing)
                throw new NotFoundException('Listing unavailable');
            const editableStatuses = new Set([
                'draft',
                'submitted',
                'pending',
                'pending_review',
                'correction_required',
                'rejected',
            ]);
            const currentStatus = String(existing['status'] ?? '');
            if (!editableStatuses.has(currentStatus)) {
                throw new ConflictException('Approved listings cannot be edited directly. Contact moderation support.');
            }
            const now = new Date();
            const nextStatus = currentStatus === 'correction_required' || currentStatus === 'rejected'
                ? 'submitted'
                : (input['status'] ?? currentStatus);
            const updates = {
                updatedAt: now,
                status: nextStatus,
            };
            if (typeof input['title'] === 'string')
                updates['title'] = input['title'];
            if (typeof input['description'] === 'string') {
                updates['description'] = input['description'];
            }
            if (typeof input['address'] === 'string')
                updates['address'] = input['address'];
            if (typeof input['landmark'] === 'string')
                updates['landmark'] = input['landmark'];
            if (typeof input['contactPhone'] === 'string') {
                updates['contactPhone'] = input['contactPhone'];
            }
            if (typeof input['expectedPrice'] === 'number') {
                updates['pricing.expectedPrice'] = input['expectedPrice'];
            }
            if (typeof input['securityDeposit'] === 'number') {
                updates['pricing.securityDeposit'] = input['securityDeposit'];
            }
            if (typeof input['bookingAmount'] === 'number') {
                updates['pricing.bookingAmount'] = input['bookingAmount'];
            }
            if (Array.isArray(input['amenities'])) {
                updates['amenities'] = normalizeAmenities(input['amenities']);
            }
            if (Array.isArray(input['photos'])) {
                const incomingPhotos = input['photos'];
                const hasMain = incomingPhotos.some((p) => Boolean(p['isMain']));
                updates['photos'] = incomingPhotos.map((p, idx) => ({
                    _id: new ObjectId(),
                    url: p['url'],
                    publicId: p['publicId'] ?? '',
                    caption: p['caption'] ?? '',
                    isMain: hasMain ? Boolean(p['isMain']) : idx === 0,
                    order: p['order'] ?? idx,
                }));
            }
            const result = await db.collection('properties').updateOne({ _id: targetId, owner, status: currentStatus, updatedAt: existing['updatedAt'] }, {
                $set: updates,
                $push: {
                    statusHistory: {
                        status: nextStatus,
                        changedAt: now,
                        changedBy: owner,
                        reason: 'Updated by owner',
                    },
                },
            });
            if (!result.matchedCount)
                throw new ConflictException('Listing changed. Reload before editing.');
            await this.cache.delByPrefix('listings:');
            return { id: targetId.toHexString(), status: nextStatus };
        });
    }
    async inventory(userId, after) {
        const cursor = after === undefined ? null : parseObjectId(after, 'after');
        return this.mongo.wrap(async () => {
            const owner = await this.resolveOwnerOrTenant(userId);
            const rows = await this.mongo
                .collection('properties')
                .find({ owner, status: { $ne: 'deleted' }, ...(cursor && { _id: { $lt: cursor } }) }, {
                projection: {
                    title: 1,
                    category: 1,
                    status: 1,
                    city: 1,
                    area: 1,
                    'pricing.expectedPrice': 1,
                    photos: { $slice: 1 },
                    views: 1,
                    inquiries: 1,
                    correctionComments: 1,
                    rejectionReason: 1,
                    createdAt: 1,
                },
            })
                .sort({ _id: -1 })
                .limit(21)
                .maxTimeMS(3000)
                .toArray();
            return {
                items: rows.slice(0, 20).map((row) => {
                    const firstUrl = row['photos']?.[0]?.url;
                    return {
                        _id: row._id.toHexString(),
                        id: row._id.toHexString(),
                        title: row['title'],
                        category: row['category'],
                        status: row['status'],
                        city: row['city'],
                        area: row['area'],
                        expectedPrice: row['pricing']?.['expectedPrice'] ?? 0,
                        thumbnailUrl: firstUrl ? cloudinaryThumbnailUrl(firstUrl, 320, 240) : null,
                        views: Number(row['views'] ?? 0),
                        inquiries: Number(row['inquiries'] ?? 0),
                        correctionComments: row['correctionComments'] ?? null,
                        rejectionReason: row['rejectionReason'] ?? null,
                        createdAt: row['createdAt'] ?? null,
                    };
                }),
                nextCursor: rows.length > 20 ? rows[19]._id.toHexString() : null,
            };
        });
    }
    async enquiries(userId, id, after) {
        const target = parseObjectId(id, 'propertyId');
        const cursor = after === undefined ? null : parseObjectId(after, 'after');
        return this.mongo.wrap(async () => {
            const db = this.mongo.db();
            const owner = await this.resolveOwnerOrTenant(userId);
            if (!(await db
                .collection('properties')
                .findOne({ _id: target, owner }, { projection: { _id: 1 } }))) {
                throw new NotFoundException('Listing unavailable');
            }
            const rows = await db
                .collection('leads')
                .aggregate([
                {
                    $match: {
                        type: 'inquiry',
                        $or: [{ property: target }, { pg: target, property: null }],
                        ...(cursor && { _id: { $lt: cursor } }),
                    },
                },
                { $sort: { _id: -1 } },
                { $limit: 21 },
                {
                    $lookup: {
                        from: 'users',
                        localField: 'tenant',
                        foreignField: '_id',
                        as: 'sender',
                        pipeline: [{ $project: { name: 1, phone: 1 } }],
                    },
                },
                { $unwind: { path: '$sender', preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        message: 1,
                        createdAt: 1,
                        isRead: 1,
                        senderName: '$sender.name',
                        senderPhone: '$sender.phone',
                    },
                },
            ], { maxTimeMS: 3000 })
                .toArray();
            return {
                items: rows.slice(0, 20),
                nextCursor: rows.length > 20 ? rows[19]['_id'].toHexString() : null,
            };
        });
    }
    async remove(userId, id) {
        const property = parseObjectId(id, 'propertyId');
        return this.mongo.wrap(async () => {
            const tenant = await this.resolveOwnerOrTenant(userId);
            await this.mongo.collection('leads').deleteOne({
                tenant,
                type: 'wishlist',
                $or: [{ property }, { pg: property, property: null }],
            });
            return { saved: false };
        });
    }
    async wishlist(userId, after) {
        const cursor = after === undefined ? null : parseObjectId(after, 'after');
        return this.mongo.wrap(async () => {
            const tenant = await this.resolveOwnerOrTenant(userId);
            const items = await this.mongo
                .collection('leads')
                .aggregate([
                {
                    $match: {
                        tenant,
                        type: 'wishlist',
                        ...(cursor && { _id: { $lt: cursor } }),
                    },
                },
                { $sort: { _id: -1 } },
                { $set: { target: { $ifNull: ['$property', '$pg'] } } },
                {
                    $lookup: {
                        from: 'properties',
                        localField: 'target',
                        foreignField: '_id',
                        as: 'listing',
                        pipeline: [
                            {
                                $match: {
                                    status: 'approved',
                                    category: { $in: [...LISTING_CATEGORIES] },
                                },
                            },
                            {
                                $project: {
                                    title: 1,
                                    city: 1,
                                    area: 1,
                                    category: 1,
                                    'pricing.expectedPrice': 1,
                                    'pgDetails.gender': 1,
                                    'photos.url': 1,
                                    isVerified: 1,
                                },
                            },
                        ],
                    },
                },
                { $unwind: '$listing' },
                { $limit: 21 },
                { $project: { listing: 1 } },
            ], { maxTimeMS: 3000 })
                .toArray();
            return {
                items: items.slice(0, 20).map((row) => {
                    const l = row['listing'];
                    const photos = Array.isArray(l['photos'])
                        ? l['photos']
                            .filter((p) => typeof p?.url === 'string')
                            .slice(0, 3)
                            .map((p) => ({
                            url: p.url,
                            thumbnailUrl: cloudinaryThumbnailUrl(p.url, 480, 320),
                        }))
                        : [];
                    return { ...l, photos };
                }),
                nextCursor: items.length > 20 ? String(items[19]['_id']) : null,
            };
        });
    }
    async scheduleVisit(userId, propertyIdRaw, input) {
        const propertyId = parseObjectId(propertyIdRaw, 'propertyId');
        return this.mongo.wrap(async () => {
            const tenant = await this.resolveOwnerOrTenant(userId);
            const db = this.mongo.db();
            const property = await db.collection('properties').findOne({
                _id: propertyId,
                status: 'approved',
                category: { $in: [...LISTING_CATEGORIES] },
            }, { projection: { owner: 1, category: 1 } });
            if (!property)
                throw new NotFoundException('Listing unavailable');
            if (property['owner'] instanceof ObjectId && tenant.equals(property['owner'])) {
                throw new BadRequestException('Cannot schedule a visit on your own listing');
            }
            const now = new Date();
            const doc = {
                property: propertyId,
                pg: propertyId,
                category: property['category'],
                tenant,
                owner: property['owner'],
                scheduledDate: new Date(input.scheduledDate),
                scheduledTime: input.scheduledTime,
                message: input.message ?? '',
                status: 'pending',
                createdAt: now,
                updatedAt: now,
            };
            const res = await db.collection('visitrequests').insertOne(doc);
            return { id: res.insertedId.toHexString(), status: 'pending' };
        });
    }
};
ListingsAccountService = ListingsAccountService_1 = __decorate([
    Injectable(),
    __param(6, Inject(REDIS_CLIENT)),
    __metadata("design:paramtypes", [PrismaService,
        ListingsMongoService,
        ListingsCacheService,
        GoogleMapsService,
        SmsOtpService,
        ConfigService, Function])
], ListingsAccountService);
export { ListingsAccountService };
//# sourceMappingURL=listings-account.service.js.map