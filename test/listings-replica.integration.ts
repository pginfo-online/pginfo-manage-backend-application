// Run with node --import tsx against a disposable local replica set.
// The generated database is unique per run; this script never loads .env.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { ObjectId } from 'mongodb';
import { hash } from 'bcryptjs';
import type { Redis } from 'ioredis';
import type { EnvConfig } from '../src/config/index.js';
import type { PrismaService } from '../src/platform/database/index.js';
import { SmsOtpService } from '../src/modules/identity/infrastructure/sms-otp.service.js';
import { submissionSchema } from '../src/modules/listings/api/dto/listings.dto.js';
import { ListingsAccountService } from '../src/modules/listings/application/listings-account.service.js';
import { ListingsModerationService } from '../src/modules/listings/application/listings-moderation.service.js';
import { ListingsSearchService } from '../src/modules/listings/application/listings-search.service.js';
import { GoogleMapsService } from '../src/modules/listings/infrastructure/google-maps.service.js';
import { ListingsCacheService } from '../src/modules/listings/infrastructure/listings-cache.service.js';
import { ListingsMongoService } from '../src/modules/listings/infrastructure/listings-mongo.service.js';

const port = process.env['LOCAL_MONGO_PORT'];
if (!port || !/^\d{1,5}$/.test(port)) {
  throw new Error('Set LOCAL_MONGO_PORT to the disposable replica port');
}
const uri =
  'mongodb://127.0.0.1:' +
  port +
  '/test_listings_' +
  randomUUID().replaceAll('-', '') +
  '?directConnection=true';
const config = new ConfigService<EnvConfig, true>({
  MONGODB_URI: uri,
  JWT_SECRET: 'test-jwt-secret-key-at-least-16-chars',
  NODE_ENV: 'test',
  SMS_SIMULATE: 'true',
});

const mongo = new ListingsMongoService(config);
const cache = {
  getJson: async () => null,
  setJson: async () => undefined,
  delByPrefix: async () => undefined,
} as unknown as ListingsCacheService;
const maps = new GoogleMapsService(config, cache);
const search = new ListingsSearchService(mongo, cache, maps);

const profiles = new Map<string, { userId: string; mongoUserId: string }>();
const prisma = {
  user: {
    findUnique: async () => ({
      mobile: '9999999991',
      mobileVerified: true,
      firstName: 'Example',
      lastName: 'User',
      isActive: true,
    }),
    updateMany: async () => ({ count: 1 }),
  },
  listingIdentityLink: {
    findUnique: async ({ where }: { where: { userId: string } }) =>
      profiles.get(where.userId) ?? null,
    upsert: async ({
      where,
      create,
    }: {
      where: { userId: string };
      create: { userId: string; mongoUserId: string };
    }) => {
      profiles.set(where.userId, create);
      return create;
    },
  },
} as unknown as PrismaService;

const smsOtp = new SmsOtpService(config);
const redis = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 1,
  incr: async () => 1,
  expire: async () => 1,
  ttl: async () => 200,
} as unknown as Redis;

const accounts = new ListingsAccountService(
  prisma,
  mongo,
  cache,
  maps,
  smsOtp,
  config,
  redis,
);
const moderation = new ListingsModerationService(mongo, prisma, cache);
const db = mongo.db();

try {
  await db
    .collection('users')
    .createIndex({ phone: 1 }, { unique: true, sparse: true });
  await db
    .collection('leads')
    .createIndex({ pg: 1, tenant: 1, type: 1 }, { unique: true });

  const owner = new ObjectId();
  const cityId = new ObjectId();
  const areaId = new ObjectId();

  await db.collection('users').insertOne({
    _id: owner,
    email: 'owner@example.invalid',
    password: await hash('fixture-password', 4),
    isActive: true,
  });
  await db
    .collection('cities')
    .insertOne({ _id: cityId, name: 'Test City', isActive: true });
  await db
    .collection('areas')
    .insertOne({ _id: areaId, city: cityId, name: 'Test Area', isActive: true });

  await accounts.link('owner', {
    identifier: 'owner@example.invalid',
    password: 'fixture-password',
  });
  await accounts.linkByVerifiedMobile('renter');
  assert.equal(await db.collection('users').countDocuments(), 2);

  const base = {
    title: 'Example house',
    description: 'Test description with enough details for quality score',
    address: 'Test road, Near Metro Station',
    purpose: 'rent' as const,
    contactPhone: '9999999999',
    cityId: String(cityId),
    areaId: String(areaId),
    expectedPrice: 5000,
  };

  for (const fields of [
    { category: 'pg' as const, shareType: 'single' as const },
    {
      category: 'residential_rental' as const,
      bhk: '1BHK' as const,
      carpetAreaSqFt: 500,
      bathrooms: 1,
    },
    {
      category: 'commercial' as const,
      commercialSubtype: 'office_space' as const,
      carpetAreaSqFt: 750,
    },
  ]) {
    const input = submissionSchema.parse({
      ...base,
      ...fields,
      requestId: randomUUID(),
    });
    const created = await accounts.submit('owner', input);
    assert.equal((await accounts.submit('owner', input)).id, created.id);
    await assert.rejects(
      accounts.submit('owner', { ...input, title: 'Changed key payload' }),
    );
    await assert.rejects(search.detail(created.id));
    await moderation.decide('moderator', created.id, {
      expectedStatus: 'submitted',
      decision: 'approved',
      reason: 'Reviewed fixture',
    });
    const detail = await search.detail(created.id);
    assert.equal(detail.id, created.id);
  }

  console.log('Passed integration checks');
} finally {
  await db.dropDatabase();
  await mongo.onApplicationShutdown();
}
