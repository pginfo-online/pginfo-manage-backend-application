import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, vi } from 'vitest';
import type { Redis } from 'ioredis';
import type { EnvConfig } from '../../src/config/index.js';
import { JwtAuthGuard } from '../../src/platform/authentication/index.js';
import type { PrismaService } from '../../src/platform/database/index.js';
import { SmsOtpService } from '../../src/modules/identity/infrastructure/sms-otp.service.js';
import { ListingsPublicController } from '../../src/modules/listings/api/listings-public.controller.js';
import { browsePropertiesQuerySchema } from '../../src/modules/listings/api/dto/listings.dto.js';
import { ListingsAccountService } from '../../src/modules/listings/application/listings-account.service.js';
import { ListingsDirectoryService } from '../../src/modules/listings/application/listings-directory.service.js';
import { ListingsSearchService } from '../../src/modules/listings/application/listings-search.service.js';
import { GoogleMapsService } from '../../src/modules/listings/infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../../src/modules/listings/infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../../src/modules/listings/infrastructure/listings-mongo.service.js';

function createSearchFixture() {
  const config = new ConfigService<EnvConfig, true>({ MONGODB_URI: 'unused' });
  const mongo = new ListingsMongoService(config);
  const cursor = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maxTimeMS: vi.fn().mockReturnThis(),
    toArray: vi.fn().mockResolvedValue([]),
  };
  const find = vi.fn().mockReturnValue(cursor);
  const findOne = vi.fn().mockResolvedValue(null);
  const countDocuments = vi.fn().mockResolvedValue(0);
  const aggregate = vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) });
  const collection = vi.fn().mockReturnValue({
    find,
    findOne,
    countDocuments,
    aggregate,
  });
  Object.assign(mongo, { client: { db: () => ({ collection }) } });

  const cache = {
    getJson: vi.fn().mockResolvedValue(null),
    setJson: vi.fn().mockResolvedValue(undefined),
    delByPrefix: vi.fn().mockResolvedValue(undefined),
  } as unknown as ListingsCacheService;

  const maps = new GoogleMapsService(config, cache);
  const directory = new ListingsDirectoryService(mongo, cache);
  const search = new ListingsSearchService(mongo, cache, maps);
  const api = new ListingsPublicController(directory, search, maps);

  return { api, find, findOne, countDocuments, aggregate, collection };
}

describe('Listings Search & Visibility', () => {
  it('applies moderation to public detail and excludes private contact fields', async () => {
    const { api, findOne, collection } = createSearchFixture();
    await expect(api.detail('507f1f77bcf86cd799439011')).rejects.toMatchObject({
      status: 404,
    });
    expect(collection).toHaveBeenCalledWith('properties');
    const [filter, options] = findOne.mock.calls[0]!;
    expect(filter.status).toBe('approved');
    expect(options.projection.contactPhone).toBe(0);
    expect(options.projection.documents).toBe(0);
  });

  it('requires authentication on contact endpoint and enforces approved status', async () => {
    const { api, findOne } = createSearchFixture();
    expect(Reflect.getMetadata(GUARDS_METADATA, api.contact)).toContain(
      JwtAuthGuard,
    );
    await expect(api.contact('507f1f77bcf86cd799439011')).rejects.toMatchObject({
      status: 404,
    });
    expect(findOne.mock.calls[0]?.[0].status).toBe('approved');
    expect(findOne.mock.calls[0]?.[1].projection).toEqual({
      _id: 0,
      contactPhone: 1,
      contactWhatsapp: 1,
      preferredContactHours: 1,
    });
  });

  it('builds filters for sharingType, gender, price range, amenities, and price sorting', async () => {
    const { api, find, countDocuments } = createSearchFixture();
    const query = browsePropertiesQuerySchema.parse({
      category: 'pg',
      propertyType: 'Co-living',
      sharingType: 'single,double',
      gender: 'female',
      minPrice: '5000',
      maxPrice: '15000',
      amenities: 'WiFi,AC',
      sort: 'price_desc',
      page: '2',
      limit: '10',
    });

    const result = await api.browse(query);
    expect(result).toMatchObject({
      items: [],
      pagination: { page: 2, limit: 10, total: 0, hasNext: false },
    });

    const [filter] = find.mock.calls[0]!;
    expect(filter.status).toBe('approved');
    expect(filter.category).toBe('pg');
    expect(filter['pgDetails.roomConfigs.shareType']).toEqual({
      $in: ['single', 'double'],
    });
    expect(filter['pgDetails.gender']).toEqual({ $in: ['female', 'any'] });
    expect(filter['pricing.expectedPrice']).toEqual({ $gte: 5000, $lte: 15000 });
    expect(filter.$and).toHaveLength(2);
    expect(countDocuments).toHaveBeenCalledTimes(1);

    const sortMock = find.mock.results[0]!.value.sort;
    expect(sortMock).toHaveBeenCalledWith({
      'pricing.expectedPrice': -1,
      _id: -1,
    });
  });

  it('executes $geoNear nearby search when lat/lng are provided', async () => {
    const { api, aggregate } = createSearchFixture();
    const query = browsePropertiesQuerySchema.parse({
      lat: '18.5204',
      lng: '73.8567',
      radiusKm: '5',
      sort: 'distance',
    });
    await api.browse(query);
    const pipeline = aggregate.mock.calls[0]![0] as Array<Record<string, unknown>>;
    expect(pipeline[0]).toHaveProperty('$geoNear');
    const geoNear = pipeline[0]!['$geoNear'] as Record<string, unknown>;
    expect(geoNear['maxDistance']).toBe(5000);
    expect(geoNear['near']).toEqual({
      type: 'Point',
      coordinates: [73.8567, 18.5204],
    });
  });
});

describe('Passwordless Mobile Account Linking', () => {
  it('sends OTP and verifies mobile number without requiring any password', async () => {
    const store = new Map<string, string>();
    const redis = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
        return 'OK';
      }),
      del: vi.fn(async (k: string) => {
        store.delete(k);
        return 1;
      }),
      incr: vi.fn(async () => 1),
      expire: vi.fn(async () => 1),
      ttl: vi.fn(async () => 250),
    } as unknown as Redis;

    const config = new ConfigService<EnvConfig, true>({
      MONGODB_URI: 'unused',
      JWT_SECRET: 'test-jwt-secret-key-at-least-16-chars',
      NODE_ENV: 'test',
      SMS_SIMULATE: 'true',
    });

    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          firstName: 'Aarav',
          lastName: 'Sharma',
          mobile: '9876543210',
          mobileVerified: true,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      listingIdentityLink: {
        upsert: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;

    const mongo = new ListingsMongoService(config);
    const updateOne = vi.fn().mockResolvedValue({ matchedCount: 1 });
    const findOne = vi.fn().mockResolvedValue(null);
    Object.assign(mongo, {
      client: { db: () => ({ collection: () => ({ findOne, updateOne }) }) },
    });

    let capturedOtp = '';
    const smsOtp = {
      sendVerificationOtp: vi.fn(async (_phone: string, otp: string) => {
        capturedOtp = otp;
        return { success: true, messageId: 'sim_1', phone: _phone, simulated: true };
      }),
    } as unknown as SmsOtpService;

    const cache = {
      getJson: vi.fn().mockResolvedValue(null),
      setJson: vi.fn().mockResolvedValue(undefined),
      delByPrefix: vi.fn().mockResolvedValue(undefined),
    } as unknown as ListingsCacheService;
    const maps = new GoogleMapsService(config, cache);

    const accountService = new ListingsAccountService(
      prisma,
      mongo,
      cache,
      maps,
      smsOtp,
      config,
      redis,
    );

    const sendRes = await accountService.sendLinkOtp('user-uuid-1', '+91 9876543210');
    expect(sendRes.success).toBe(true);
    expect(sendRes.mobile).toBe('9876543210');
    expect(capturedOtp).toMatch(/^\d{4}$/);

    await expect(
      accountService.verifyLinkOtp('user-uuid-1', '9876543210', '0000' === capturedOtp ? '0001' : '0000'),
    ).rejects.toMatchObject({ status: 401 });

    const verifyRes = await accountService.verifyLinkOtp(
      'user-uuid-1',
      '9876543210',
      capturedOtp,
    );
    expect(verifyRes.linked).toBe(true);
    expect(verifyRes.phone).toBe('9876543210');
  });
});
