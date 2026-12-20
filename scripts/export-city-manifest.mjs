// Read-only MongoDB discovery for city-wide image processing.
// Usage: node --env-file=.env scripts/export-city-manifest.mjs --city Pune --dir pune
import { MongoClient } from 'mongodb';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';

const { values } = parseArgs({
  options: {
    city: { type: 'string', default: 'Pune' },
    dir: { type: 'string', default: 'pune' },
    'include-unsplash': { type: 'boolean', default: false },
    'skip-px6inzzq': { type: 'boolean', default: false },
  },
});

if (!/^[a-z0-9_-]+$/i.test(values.dir)) {
  throw new Error('Invalid --dir name');
}

function resolveMongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const env = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return env.MONGODB_URI;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const outDir = fileURLToPath(
  new URL(`../../image-processing/${values.dir}/`, import.meta.url),
);
mkdirSync(outDir, { recursive: true, mode: 0o700 });

const client = new MongoClient(resolveMongoUri(), {
  appName: 'pginfo-city-image-export',
  readPreference: 'secondaryPreferred',
  maxPoolSize: 2,
  serverSelectionTimeoutMS: 10000,
});

try {
  await client.connect();
  const db = client.db();
  const cityRegex = new RegExp(`^${escapeRegex(values.city.trim())}$`, 'i');
  const docs = await db
    .collection('properties')
    .find(
      {
        city: cityRegex,
        status: 'approved',
        category: { $in: ['pg', 'commercial', 'residential_rental'] },
      },
      {
        projection: {
          title: 1,
          city: 1,
          state: 1,
          area: 1,
          category: 1,
          photos: 1,
        },
        sort: { _id: 1 },
      },
    )
    .toArray();

  const propIds = docs.map((d) => d._id);
  const [pendingPg, pendingProp] = await Promise.all([
    db
      .collection('pgupdaterequests')
      .distinct('pg', { pg: { $in: propIds }, status: 'pending' }),
    db
      .collection('propertyupdaterequests')
      .distinct('property', { property: { $in: propIds }, status: 'pending' }),
  ]);
  const pendingSet = new Set([...pendingPg, ...pendingProp].map(String));

  const candidates = [];
  const skipped = { migrated: 0, unsplash: 0, px6inzzq: 0, invalid: 0 };
  const uniqueUrls = new Set();

  for (const doc of docs) {
    const property = String(doc._id);
    const photos = Array.isArray(doc.photos) ? doc.photos : [];
    for (let slot = 0; slot < photos.length; slot++) {
      const url = String(photos[slot]?.url ?? '').trim();
      let host = '';
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') throw new Error('Non-HTTPS');
        host = parsed.hostname;
      } catch {
        skipped.invalid++;
        continue;
      }
      if (/\/pginfo\/(?:pilot|pune)-v1\//.test(url)) {
        skipped.migrated++;
        continue;
      }
      if (host === 'images.unsplash.com' && !values['include-unsplash']) {
        skipped.unsplash++;
        continue;
      }
      if (
        values['skip-px6inzzq'] &&
        host === 'res.cloudinary.com' &&
        url.includes('/px6inzzq/')
      ) {
        skipped.px6inzzq++;
        continue;
      }
      uniqueUrls.add(url);
      candidates.push({
        property,
        slot,
        url,
        publicId: String(photos[slot]?.publicId ?? ''),
        category: String(doc.category ?? 'pg'),
        city: String(doc.city ?? values.city),
        state: String(doc.state ?? ''),
        area: String(doc.area ?? ''),
        title: String(doc.title ?? ''),
        sourceHost: host,
        pendingEdit: pendingSet.has(property),
      });
    }
  }

  const sharedCounts = new Map();
  const urlList = [...uniqueUrls];
  for (let i = 0; i < urlList.length; i += 500) {
    const chunk = urlList.slice(i, i + 500);
    const rows = await db
      .collection('properties')
      .aggregate([
        { $match: { 'photos.url': { $in: chunk } } },
        { $unwind: '$photos' },
        { $match: { 'photos.url': { $in: chunk } } },
        { $group: { _id: '$photos.url', count: { $sum: 1 } } },
      ])
      .toArray();
    for (const r of rows) sharedCounts.set(r._id, r.count);
  }

  for (const item of candidates) {
    item.sharedCount = sharedCounts.get(item.url) ?? 1;
  }

  const outFile = outDir + 'raw-listings.json';
  writeFileSync(outFile + '.tmp', JSON.stringify(candidates, null, 2), {
    mode: 0o600,
  });
  renameSync(outFile + '.tmp', outFile);

  console.log(
    JSON.stringify(
      {
        city: values.city,
        dir: values.dir,
        approvedProperties: docs.length,
        exportedItems: candidates.length,
        uniqueUrls: uniqueUrls.size,
        pendingEditItems: candidates.filter((x) => x.pendingEdit).length,
        sharedSourceItems: candidates.filter((x) => x.sharedCount > 1).length,
        skipped,
        output: outFile,
      },
      null,
      2,
    ),
  );
} finally {
  await client.close();
}
