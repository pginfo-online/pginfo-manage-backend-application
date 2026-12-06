// Run from backend:
//   node --env-file=.env scripts/cleanup-listings-mongo.mjs          (dry-run)
//   node --env-file=.env scripts/cleanup-listings-mongo.mjs --apply  (backup + apply)
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MongoClient, ObjectId } from 'mongodb';

const apply = process.argv.includes('--apply');
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is required');
  process.exit(1);
}

const AMENITY_CANONICAL_MAP = new Map([
  ['wi-fi', 'WiFi'],
  ['wifi', 'WiFi'],
  ['free wifi', 'WiFi'],
  ['high speed wifi', 'WiFi'],
  ['fridge', 'Refrigerator'],
  ['refrigerator', 'Refrigerator'],
  ['power-back up', 'Power Backup'],
  ['power backup', 'Power Backup'],
  ['power-backup', 'Power Backup'],
  ['television', 'TV'],
  ['tv', 'TV'],
  ['hot water', 'Hot Water'],
  ['hot water / geyser', 'Hot Water'],
  ['geyser', 'Hot Water'],
  ['lift', 'Lift'],
  ['lift / elevator', 'Lift'],
  ['elevator', 'Lift'],
  ['laundry', 'Laundry'],
  ['laundry / washing machine', 'Laundry'],
  ['washing machine', 'Laundry'],
  ['ac', 'AC'],
  ['ac/ heating', 'AC'],
  ['air conditioning', 'AC'],
  ['parking', 'Parking'],
  ['parking (2-wheeler)', '2-Wheeler Parking'],
  ['parking (4-wheeler)', '4-Wheeler Parking'],
  ['ro water', 'RO Water'],
  ['water purifier', 'RO Water'],
  ['housekeeping', 'Housekeeping'],
  ['room cleaning', 'Housekeeping'],
  ['security guard', 'Security Guard'],
  ['24x7 security', 'Security Guard'],
  ['cctv', 'CCTV'],
  ['gym', 'Gym'],
  ['fitness center', 'Gym'],
  ['microwave', 'Microwave'],
  ['water cooler', 'Water Cooler'],
  ['first aid kit', 'First Aid Kit'],
  ['warden/ manager', 'Warden'],
  ['warden', 'Warden'],
  ['table + chair', 'Study Table'],
  ['single bed', 'Bed'],
  ['mattress + pillow', 'Mattress'],
  ['cupboard', 'Wardrobe'],
  ['wardrobe', 'Wardrobe'],
  ['kitchen access', 'Kitchen Access'],
  ['24/7 water supply', '24/7 Water Supply'],
]);

function normalizeAmenities(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const mapped = AMENITY_CANONICAL_MAP.get(trimmed.toLowerCase()) ?? trimmed;
    const key = mapped.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(mapped);
    }
  }
  return out;
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'item'
  );
}

const client = new MongoClient(uri, {
  appName: 'listings-mongo-cleanup',
  maxPoolSize: 4,
  serverSelectionTimeoutMS: 8000,
  socketTimeoutMS: 60000,
});

const backup = {
  createdAt: new Date().toISOString(),
  cities: [],
  areas: [],
  properties: [],
  leads: [],
  visitrequests: [],
};

const stats = {
  citiesDeactivated: 0,
  areasRemappedToCanonicalCity: 0,
  areasCleanedViewSuffix: 0,
  orphanAreasDeactivated: 0,
  misplacedAreasDeactivated: 0,
  propertiesCityBackfilled: 0,
  propertiesAreaBackfilled: 0,
  propertiesTestArchived: 0,
  propertiesPriceBackfilled: 0,
  propertiesAmenitiesNormalized: 0,
  leadsBackfilled: 0,
  visitsBackfilled: 0,
  indexesEnsured: 0,
};

try {
  await client.connect();
  const db = client.db();
  const citiesCol = db.collection('cities');
  const areasCol = db.collection('areas');
  const propsCol = db.collection('properties');
  const leadsCol = db.collection('leads');
  const visitsCol = db.collection('visitrequests');

  // 1. Consolidate known duplicate/shadow 0-property cities (preserve records, deactivate shadow)
  const cityMerges = [
    {
      shadowId: new ObjectId('6a869a12cfb45c57ac09ad4e'), // Bangalore (0 props)
      canonicalId: new ObjectId('6aaeed838f93bf54933c4c06'), // Bengaluru (6773 props)
    },
    {
      shadowId: new ObjectId('6a969e4658dbfbb37e8641c4'), // visakhapatnam (0 props)
      canonicalId: new ObjectId('6aaeed868f93bf54933c4c5d'), // Vishakhapatnam (44 props)
    },
    {
      shadowId: new ObjectId('6aaeed838f93bf54933c4c07'), // Gurugram (0 props)
      canonicalId: new ObjectId('6aaeed848f93bf54933c4c2d'), // Gurgaon (1 prop)
    },
    {
      shadowId: new ObjectId('6ad98bb7b431056e8a619266'), // Noida (town) (0 props)
      canonicalId: new ObjectId('6a869bbbcfb45c57ac09ad87'), // Noida
    },
  ];

  for (const { shadowId, canonicalId } of cityMerges) {
    const [shadow, canonical] = await Promise.all([
      citiesCol.findOne({ _id: shadowId }),
      citiesCol.findOne({ _id: canonicalId }),
    ]);
    if (!shadow || !canonical) continue;
    const shadowPropCount = await propsCol.countDocuments({ cityId: shadowId });
    if (shadowPropCount > 0) continue; // Safety guard

    if (shadow.isActive) {
      backup.cities.push(shadow);
      stats.citiesDeactivated++;
      if (apply) {
        await citiesCol.updateOne(
          { _id: shadowId },
          {
            $set: {
              isActive: false,
              mergedInto: canonicalId,
              updatedAt: new Date(),
            },
          },
        );
      }
    }

    // Move non-colliding areas from shadow city to canonical city
    const shadowAreas = await areasCol.find({ city: shadowId }).toArray();
    for (const a of shadowAreas) {
      const existing = await areasCol.findOne({
        city: canonicalId,
        name: { $regex: `^${a.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      });
      if (!existing) {
        backup.areas.push(a);
        stats.areasRemappedToCanonicalCity++;
        if (apply) {
          await areasCol.updateOne(
            { _id: a._id },
            {
              $set: {
                city: canonicalId,
                cityName: canonical.name,
                updatedAt: new Date(),
              },
            },
          );
        }
      } else if (a.isActive) {
        backup.areas.push(a);
        stats.misplacedAreasDeactivated++;
        if (apply) {
          await areasCol.updateOne(
            { _id: a._id },
            { $set: { isActive: false, mergedInto: existing._id, updatedAt: new Date() } },
          );
        }
      }
    }
  }

  // 2. Clean orphan areas, misplaced Jaipur Pune-suburbs with 0 props, and *View dirty area names
  const allCityIds = new Set(
    (await citiesCol.find({}, { projection: { _id: 1 } }).toArray()).map((c) =>
      c._id.toHexString(),
    ),
  );
  const allAreas = await areasCol.find({}).toArray();
  for (const area of allAreas) {
    if (!area.city || !allCityIds.has(area.city.toHexString())) {
      if (area.isActive) {
        backup.areas.push(area);
        stats.orphanAreasDeactivated++;
        if (apply) {
          await areasCol.updateOne(
            { _id: area._id },
            { $set: { isActive: false, updatedAt: new Date() } },
          );
        }
      }
      continue;
    }

    if (
      area.cityName === 'Jaipur' &&
      ['Pirangut', 'Baner'].includes(area.name) &&
      area.isActive
    ) {
      const used = await propsCol.countDocuments({ areaId: area._id });
      if (used === 0) {
        backup.areas.push(area);
        stats.misplacedAreasDeactivated++;
        if (apply) {
          await areasCol.updateOne(
            { _id: area._id },
            { $set: { isActive: false, updatedAt: new Date() } },
          );
        }
      }
      continue;
    }

    if (typeof area.name === 'string' && (/view$/i.test(area.name.trim()) || /^in\s+/i.test(area.name.trim()))) {
      let cleaned = area.name
        .replace(/^in\s+/i, '')
        .replace(/view$/i, '')
        .trim();
      if (cleaned.toLowerCase() === 'bangalore') cleaned = 'Bengaluru Central';
      else if (['ahmedabad', 'kolkata', 'kochi'].includes(cleaned.toLowerCase())) {
        cleaned = `${cleaned} Central`;
      }
      const dup = await areasCol.findOne({
        _id: { $ne: area._id },
        city: area.city,
        $or: [
          { name: { $regex: `^${cleaned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
          { slug: slugify(cleaned) },
        ],
      });
      backup.areas.push(area);
      stats.areasCleanedViewSuffix++;
      if (apply) {
        if (dup) {
          await propsCol.updateMany(
            { areaId: area._id },
            { $set: { areaId: dup._id, area: dup.name, updatedAt: new Date() } },
          );
          await areasCol.updateOne(
            { _id: area._id },
            { $set: { isActive: false, mergedInto: dup._id, updatedAt: new Date() } },
          );
        } else {
          await areasCol.updateOne(
            { _id: area._id },
            {
              $set: {
                name: cleaned,
                slug: slugify(cleaned),
                updatedAt: new Date(),
              },
            },
          );
          await propsCol.updateMany(
            { areaId: area._id },
            { $set: { area: cleaned, updatedAt: new Date() } },
          );
        }
      }
    }
  }

  // 3. Backfill missing cityId / areaId on properties (never overwrite valid refs)
  const propsMissingLoc = await propsCol
    .find({
      $or: [
        { cityId: { $exists: false } },
        { cityId: null },
        { areaId: { $exists: false } },
        { areaId: null },
      ],
    })
    .toArray();

  for (const prop of propsMissingLoc) {
    let cityId = prop.cityId ?? null;
    let cityName = prop.city ?? '';
    if (!cityId && cityName) {
      const cityMatch = await citiesCol.findOne({
        isActive: true,
        $or: [
          { name: { $regex: `^${cityName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
          { aliases: { $regex: `^${cityName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
        ],
      });
      if (cityMatch) {
        cityId = cityMatch._id;
        cityName = cityMatch.name;
      }
    }

    let areaId = prop.areaId ?? null;
    let areaName = (prop.area ?? '').trim();
    const looksLikePlusCode = /^[0-9A-Z]{4}\+[0-9A-Z]{2,}/i.test(areaName);
    if (cityId && !areaId && areaName && !looksLikePlusCode) {
      const existingArea = await areasCol.findOne({
        city: cityId,
        name: { $regex: `^${areaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      });
      if (existingArea) {
        areaId = existingArea._id;
        areaName = existingArea.name;
      } else if (apply) {
        const now = new Date();
        const areaSlug = slugify(areaName);
        const res = await areasCol.findOneAndUpdate(
          { city: cityId, slug: areaSlug },
          {
            $setOnInsert: {
              city: cityId,
              cityName: cityName || 'Unknown',
              name: areaName,
              slug: areaSlug,
              isActive: true,
              order: 99,
              isAutoCreated: true,
              source: 'cleanup_backfill',
              createdAt: now,
              updatedAt: now,
            },
          },
          { upsert: true, returnDocument: 'after' },
        );
        areaId = res?._id ?? null;
      } else {
        areaId = new ObjectId(); // dry-run placeholder
      }
    }

    const updates = {};
    if (!prop.cityId && cityId) {
      updates.cityId = cityId;
      updates.city = cityName;
      stats.propertiesCityBackfilled++;
    }
    if (!prop.areaId && areaId) {
      updates.areaId = areaId;
      updates.area = areaName;
      stats.propertiesAreaBackfilled++;
    }
    if (Object.keys(updates).length > 0) {
      backup.properties.push({ _id: prop._id, cityId: prop.cityId, areaId: prop.areaId, city: prop.city, area: prop.area });
      if (apply) {
        updates.updatedAt = new Date();
        await propsCol.updateOne({ _id: prop._id }, { $set: updates });
      }
    }
  }

  // 4. Archive obvious test/broken approved listings & repair corrupted sub-500 expectedPrice
  const testApproved = await propsCol
    .find({
      status: 'approved',
      $or: [
        { 'pricing.expectedPrice': { $lt: 500 } },
        { 'pricing.expectedPrice': null },
        { title: { $regex: /^(tst|test)$/i }, 'pricing.expectedPrice': { $lte: 100 } },
      ],
    })
    .toArray();

  for (const prop of testApproved) {
    const realisticRents = (prop.pgDetails?.roomConfigs ?? [])
      .map((rc) => Number(rc.rent ?? rc.monthlyRent ?? 0))
      .filter((r) => Number.isFinite(r) && r >= 500);
    const isTestTitle = /^(tst|test)$/i.test((prop.title ?? '').trim());
    if (!isTestTitle && realisticRents.length > 0) {
      const minRent = Math.min(...realisticRents);
      backup.properties.push({ _id: prop._id, pricing: prop.pricing });
      stats.propertiesPriceBackfilled++;
      if (apply) {
        await propsCol.updateOne(
          { _id: prop._id },
          { $set: { 'pricing.expectedPrice': minRent, updatedAt: new Date() } },
        );
      }
      continue;
    }

    backup.properties.push({ _id: prop._id, status: prop.status, title: prop.title, pricing: prop.pricing });
    stats.propertiesTestArchived++;
    if (apply) {
      const now = new Date();
      await propsCol.updateOne(
        { _id: prop._id },
        {
          $set: {
            status: 'archived',
            moderationNotes: 'Archived during production data cleanup (invalid price / test record)',
            updatedAt: now,
          },
          $push: {
            statusHistory: {
              status: 'archived',
              changedAt: now,
              changedBy: null,
              reason: 'Production data hygiene cleanup',
            },
          },
        },
      );
    }
  }

  // 5. Normalize amenity strings across all properties (batch bulkWrite)
  const cursor = propsCol.find(
    { amenities: { $exists: true, $ne: [] } },
    { projection: { amenities: 1 } },
  );
  const amenityOps = [];
  for await (const doc of cursor) {
    const normalized = normalizeAmenities(doc.amenities);
    const same =
      normalized.length === doc.amenities.length &&
      normalized.every((v, i) => v === doc.amenities[i]);
    if (!same) {
      stats.propertiesAmenitiesNormalized++;
      if (backup.properties.length < 500) {
        backup.properties.push({ _id: doc._id, amenities: doc.amenities });
      }
      amenityOps.push({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { amenities: normalized } },
        },
      });
    }
    if (amenityOps.length >= 500) {
      if (apply) await propsCol.bulkWrite(amenityOps, { ordered: false });
      amenityOps.length = 0;
    }
  }
  if (amenityOps.length > 0 && apply) {
    await propsCol.bulkWrite(amenityOps, { ordered: false });
  }

  // 6. Backfill missing property ref from pg on leads & visitrequests
  for (const [col, key] of [
    [leadsCol, 'leadsBackfilled'],
    [visitsCol, 'visitsBackfilled'],
  ]) {
    const docs = await col
      .find({ $or: [{ property: null }, { property: { $exists: false } }], pg: { $type: 'objectId' } })
      .toArray();
    for (const d of docs) {
      const exists = await propsCol.findOne({ _id: d.pg }, { projection: { _id: 1 } });
      if (!exists) continue;
      backup[col.collectionName].push(d);
      stats[key]++;
      if (apply) {
        await col.updateOne({ _id: d._id }, { $set: { property: d.pg, updatedAt: new Date() } });
      }
    }
  }

  // 7. Ensure production compound indexes on properties
  const desiredIndexes = [
    {
      key: { status: 1, category: 1, cityId: 1, 'pricing.expectedPrice': 1, _id: -1 },
      name: 'listings_browse_city_price_idx',
    },
    {
      key: { status: 1, areaId: 1, 'pricing.expectedPrice': 1, _id: -1 },
      name: 'listings_browse_area_price_idx',
    },
    {
      key: { status: 1, 'pgDetails.gender': 1, 'pgDetails.propertySubtype': 1, 'pricing.expectedPrice': 1 },
      name: 'listings_pg_facets_idx',
    },
    {
      key: { status: 1, 'pgDetails.roomConfigs.shareType': 1, cityId: 1 },
      name: 'listings_pg_share_city_idx',
    },
    {
      key: { status: 1, amenities: 1, cityId: 1 },
      name: 'listings_amenities_city_idx',
    },
  ];
  const existingIdxNames = new Set((await propsCol.indexes()).map((i) => i.name));
  for (const idx of desiredIndexes) {
    if (!existingIdxNames.has(idx.name)) {
      stats.indexesEnsured++;
      if (apply) {
        await propsCol.createIndex(idx.key, { name: idx.name, background: true });
      }
    }
  }

  if (apply) {
    const backupDir = join(process.cwd(), 'deploy', 'backups');
    await mkdir(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = join(backupDir, `mongo-cleanup-${stamp}.json`);
    await writeFile(backupPath, JSON.stringify(backup, null, 2));
    console.log('Backup written to:', backupPath);
  }

  console.log(apply ? 'APPLIED CLEANUP:' : 'DRY-RUN CLEANUP SUMMARY:', stats);
} finally {
  await client.close();
}
