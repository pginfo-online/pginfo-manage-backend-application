// Run explicitly with node --env-file=.env --import tsx scripts/test-listings-admin.ts.
// Writes are visible only within this session. Never commit a live test transaction.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { ConfigService } from '@nestjs/config';
import ExcelJS from 'exceljs';
import { ListingsMongoService } from '../src/modules/listings/infrastructure/listings-mongo.service.js';
import { CatalogueWrite } from '../src/modules/listings/admin/catalogue.write.js';
import { CatalogueRead } from '../src/modules/listings/admin/catalogue.read.js';
import {
  create,
  filters,
  dataset,
} from '../src/modules/listings/admin/catalogue.schema.js';
import { CloudinaryStorageService } from '../src/platform/storage/cloudinary-storage.service.js';
import { ListingsMediaService } from '../src/modules/listings/application/listings-media.service.js';
import type { ListingsCacheService } from '../src/modules/listings/infrastructure/listings-cache.service.js';
import type { Document } from 'mongodb';
const mongo = new ListingsMongoService(new ConfigService(process.env) as never);
const db = mongo.db(),
  read = new CatalogueRead(mongo);
const storage = new CloudinaryStorageService(new ConfigService(process.env));
const runId = crypto.randomUUID();
const uploaded: string[] = [];
try {
  const dashboard = await read.dashboard();
  assert(dashboard.cities.length);
  const cities = await read.options();
  assert(cities.length);
  const sample = await db.collection('properties').findOne({
    areaId: { $type: 'objectId' },
    status: 'approved',
    category: 'pg',
  });
  assert(sample);
  const cityId = String(sample.cityId),
    areaId = String(sample.areaId);
  assert((await read.options(cityId)).some((a) => a._id.equals(areaId)));
  assert((await read.detail('properties', String(sample._id))).title);
  for (const kind of dataset.options) {
    const f = filters.parse({});
    const page = await read.list(kind, f);
    assert(page.total > 0);
    if (kind === 'users') assert(!('password' in page.items[0]));
    if (kind === 'requests')
      for (const r of page.items) await read.detail('requests', String(r._id));
    const stream = new PassThrough(),
      chunks: Buffer[] = [];
    stream.on('data', (c) => chunks.push(c));
    await read.export(kind, f, stream);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(Buffer.concat(chunks) as never);
    assert.equal(book.worksheets[0].rowCount, page.total + 1);
    console.log(kind, page.total, 'rows verified');
  }
  const queue = await read.list(
    'properties',
    filters.parse({ status: 'review_queue' }),
  );
  assert.equal(
    queue.total,
    dashboard.cities.reduce((n, c) => n + c.pending, 0),
  );
  const lastPage = Math.ceil(
    dashboard.cities.reduce((n, c) => n + c.total, 0) / 25,
  );
  assert(
    (
      await read.list(
        'properties',
        filters.parse({ page: lastPage, sort: 'views' }),
      )
    ).items.length,
  );
  const advanced = filters.parse({
    category: 'pg',
    cityId,
    areaId,
    owner: String(sample.owner),
    verified: String(!!sample.isVerified),
    gender: sample.pgDetails?.gender,
    hasPhotos: String(!!sample.photos?.length),
    sharing: sample.pgDetails?.roomConfigs?.[0]?.shareType,
    from: sample.createdAt.toISOString().slice(0, 10),
    to: sample.createdAt.toISOString().slice(0, 10),
    purpose: sample.purpose,
  });
  assert((await read.list('properties', advanced)).total);
  assert(
    (await read.list('users', filters.parse({ role: 'owner', active: 'true' })))
      .total,
  );
  assert(
    (await read.list('areas', filters.parse({ cityId, active: 'true' }))).total,
  );
  const scoped = filters.parse({
    cityId,
    areaId,
    status: 'approved',
    category: 'pg',
    q: sample.title.slice(0, 8),
    min: 0,
    max: 1e12,
    sort: 'price',
  });
  const list = await read.list('properties', scoped);
  assert(list.total);
  const filtered = new PassThrough();
  const parts: Buffer[] = [];
  filtered.on('data', (c) => parts.push(c));
  await read.export('properties', scoped, filtered);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.concat(parts) as never);
  assert.equal(workbook.worksheets[0].rowCount, list.total + 1);
  console.log('Dashboard, details, filters and scoped export verified');
  const media = new ListingsMediaService(storage);
  let images = [
    { url: 'https://example.org/test.png', publicId: 'test' },
    { url: 'https://example.org/replacement.png', publicId: 'replacement' },
  ];
  if (process.argv.includes('--media')) {
    const buffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    );
    images = [];
    for (let i = 0; i < 2; i++) {
      const { items } = await media.uploadPhotos(runId, [
        {
          buffer,
          mimetype: 'image/png',
          size: buffer.length,
          originalname: crypto.randomUUID() + '.png',
        },
      ]);
      uploaded.push(items[0].publicId);
      images.push(items[0]);
    }
    console.log('Test image uploads verified');
  }
  const owner = await db
    .collection('users')
    .findOne({ isActive: true, role: 'owner' }, { projection: { _id: 1 } });
  assert(owner);
  await mongo.connection().withSession(async (session) => {
    session.startTransaction();
    try {
      mongo.withTransaction = (work) => work(session, db);
      const writer = new CatalogueWrite(mongo, {
        delByPrefix: async () => {},
      } as unknown as ListingsCacheService);
      const get = async (kind: string, id: Document['_id']) => {
        const doc = await db.collection(kind).findOne({ _id: id }, { session });
        assert(doc);
        return { ...doc, version: doc.updatedAt.toISOString() } as Document;
      };
      const loc = {
        name: 'Test ' + runId,
        state: 'Test',
        isActive: true,
        order: 0,
        image: images[0],
      };
      const city = (await writer.location(runId, 'cities', undefined, loc))
        .locationId;
      const area = (
        await writer.location(runId, 'areas', undefined, {
          ...loc,
          city: String(city),
        })
      ).locationId;
      await assert.rejects(
        writer.location(runId, 'cities', String(city), {
          version: (await get('cities', city)).version,
        }),
      );
      await writer.location(runId, 'cities', String(city), {
        ...loc,
        name: 'Renamed ' + runId,
        version: (await get('cities', city)).version,
      });
      assert.equal((await get('areas', area)).cityName, 'Renamed ' + runId);
      for (const [kind, id] of [
        ['areas', area],
        ['cities', city],
      ] as const) {
        for (const image of [images[1], null]) {
          await writer.location(runId, kind, String(id), {
            ...loc,
            city: String(city),
            image,
            version: (await get(kind, id)).version,
          });
          assert.equal((await get(kind, id)).image?.url, image?.url);
        }
        await writer.location(runId, kind, String(id), {
          version: (await get(kind, id)).version,
        });
        assert.equal(
          await db.collection(kind).countDocuments({ _id: id }, { session }),
          0,
        );
      }
      const input = create.parse({
        category: 'pg',
        purpose: 'rent',
        title: 'Test ' + runId,
        owner: String(owner._id),
        cityId,
        areaId,
        address: 'Test street',
        contactPhone: '9000000000',
        photos: images,
        pricing: { expectedPrice: 1000 },
        pgDetails: {
          roomConfigs: [
            { shareType: 'single', rent: 1000, totalBeds: 2, availableBeds: 1 },
          ],
        },
      });
      for (const fields of [
        {
          category: 'commercial',
          commercialDetails: {
            commercialSubtype: 'office_space',
            carpetAreaSqFt: 500,
          },
        },
        {
          category: 'residential_rental',
          residentialDetails: {
            bhk: '2BHK',
            bathrooms: 2,
            carpetAreaSqFt: 800,
          },
        },
      ]) {
        const extra = create.parse({
          ...input,
          pgDetails: undefined,
          ...fields,
        });
        const created = await writer.create(runId, extra);
        assert.equal(
          (await get('properties', created.propertyId)).category,
          fields.category,
        );
      }
      const { propertyId } = await writer.create(runId, input);
      const id = String(propertyId),
        p = () => get('properties', propertyId);
      assert.equal((await p()).status, 'approved');
      const firstVersion = (await p()).version;
      await writer.edit(runId, id, {
        mode: 'save',
        version: firstVersion,
        changes: {
          description: 'Edited',
          pgDetails: {
            roomConfigs: [
              {
                shareType: 'double',
                rent: 1500,
                totalBeds: 2,
                availableBeds: 1,
              },
            ],
          },
          amenities: ['WiFi', 'AC'],
          latitude: 15,
          longitude: 76,
        },
      });
      assert.equal((await p()).pricing.expectedPrice, 1500);
      assert.deepEqual((await p()).location.coordinates, [76, 15]);
      await assert.rejects(
        writer.edit(runId, id, {
          mode: 'save',
          version: firstVersion,
          changes: { title: 'Stale title' },
        }),
      );
      for (const photos of [[images[1]], [], images]) {
        await writer.edit(runId, id, {
          mode: 'save',
          version: (await p()).version,
          changes: { photos },
        });
        assert.equal((await p()).photos.length, photos.length);
        if (photos.length) {
          assert.equal((await p()).photos[0].url, photos[0].url);
          assert.equal((await p()).photos[0].isMain, true);
        }
      }
      await db
        .collection('properties')
        .updateOne(
          { _id: propertyId },
          { $set: { status: 'pending' } },
          { session },
        );
      for (const action of [
        'correction_required',
        'rejected',
        'approved',
        'verify',
        'unverify',
      ] as const) {
        await writer.moderate(runId, id, {
          version: (await p()).version,
          action,
          reason: 'Test only',
        });
        assert.equal(
          action.includes('verify')
            ? (await p()).isVerified
            : (await p()).status,
          action.includes('verify') ? action === 'verify' : action,
        );
      }
      const propose = async () =>
        (
          await writer.edit(runId, id, {
            mode: 'propose',
            version: (await p()).version,
            changes: { title: 'Requested' },
          })
        ).requestId;
      for (const action of ['rejected', 'approved'] as const) {
        const requestId = await propose();
        const version = async () =>
          (await get('propertyupdaterequests', requestId)).version;
        if (action === 'approved') {
          await writer.review('reviewer', String(requestId), {
            version: await version(),
            action: 'correction_required',
            reason: 'Correct title',
          });
          await writer.edit(runId, id, {
            mode: 'resubmit',
            version: (await p()).version,
            changes: { title: 'Corrected' },
            requestId: String(requestId),
            requestVersion: await version(),
          });
          await assert.rejects(
            writer.review(runId, String(requestId), {
              version: await version(),
              action,
              reason: '',
            }),
          );
        }
        await writer.review('reviewer', String(requestId), {
          version: await version(),
          action,
          reason: 'Test review',
        });
        assert.equal(
          (await p()).title,
          action === 'approved' ? 'Corrected' : input.title,
        );
      }
      const stale = await propose();
      await writer.moderate(runId, id, {
        version: (await p()).version,
        action: 'delete',
        reason: 'Test',
      });
      assert.equal((await p()).status, 'deleted');
      await assert.rejects(
        writer.review('reviewer', String(stale), {
          version: (await get('propertyupdaterequests', stale)).version,
          action: 'approved',
          reason: '',
        }),
      );
      assert(
        await db
          .collection('propertyaudits')
          .countDocuments({ propertyId }, { session }),
      );
      console.log(
        'Location CRUD, publishing, edits, images, moderation, requests, conflicts and deletion verified',
      );
    } finally {
      await session.abortTransaction();
    }
  });
  assert.equal(
    await db
      .collection('propertyaudits')
      .countDocuments({ actorCentralUserId: runId }),
    0,
  );
  console.log('Test rollback verified');
} finally {
  await mongo.onApplicationShutdown();
  for (const id of uploaded) await storage.delete(id);
}
