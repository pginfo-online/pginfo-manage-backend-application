// Standalone transactional batch publisher for city-scale image processing.
// Usage: node --env-file=.env scripts/publish-city-batch.mjs --dir pune --batch-size 50 --max-batches 1
import { DatabaseSync } from 'node:sqlite';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { MongoClient } from 'mongodb';
import { v2 as cloud } from 'cloudinary';
import { runPublication } from './image-publication-engine.mjs';

const { values } = parseArgs({
  options: {
    dir: { type: 'string', default: 'pune' },
    'batch-size': { type: 'string', default: '50' },
    'max-batches': { type: 'string', default: '1' },
    'dry-run': { type: 'boolean', default: false },
    'include-unsplash': { type: 'boolean', default: false },
    'continue-on-error': { type: 'boolean', default: false },
  },
});

if (!/^[a-z0-9_-]+$/i.test(values.dir)) {
  throw new Error('Invalid --dir');
}
const batchSize = Math.max(1, Math.min(100, Number(values['batch-size'])));
const maxBatches = Math.max(1, Number(values['max-batches']));
const root = fileURLToPath(
  new URL(`../../image-processing/${values.dir}/`, import.meta.url),
);
const keyPath = homedir() + '/.pginfo-image-pilot-1216.key';
const namespace =
  values.dir === 'stage4' ? 'pginfo/pilot-v1/' : `pginfo/${values.dir}-v1/`;

const sha = (s) => createHash('sha256').update(s).digest('hex');

function loadStudioJobs() {
  const manifest = JSON.parse(readFileSync(root + 'manifest.json', 'utf8'));
  const db = new DatabaseSync(root + 'work/jobs.sqlite', { readOnly: true });
  const rows = db.prepare('SELECT * FROM jobs ORDER BY rowid').all();
  const approvals = new Map(
    db
      .prepare('SELECT item, actor, at, files FROM approvals')
      .all()
      .map((a) => [a.item, a]),
  );
  db.close();

  const byKey = new Map();
  manifest.forEach((item, idx) => {
    const pyKey = sha(`["${item.property}", ${item.slot}, "${item.sha256}"]`);
    const jsKey = sha(JSON.stringify([item.property, item.slot, item.sha256]));
    byKey.set(pyKey, { index: idx + 1, item });
    byKey.set(jsKey, { index: idx + 1, item });
  });

  const items = [];
  for (const r of rows) {
    const entry = byKey.get(r.id);
    if (!entry) continue;
    const ap = approvals.get(r.id);
    items.push({
      id: r.id,
      index: entry.index,
      property: entry.item.property,
      slot: entry.item.slot,
      pendingEdit: Boolean(entry.item.pendingEdit),
      status: r.status,
      revision: r.revision,
      result: JSON.parse(r.result || '{}'),
      approval: ap
        ? { actor: ap.actor, at: ap.at, files: JSON.parse(ap.files || 'null') }
        : null,
    });
  }
  return { items };
}

function committedOrReservedPairs() {
  const reserved = new Set();
  const pubDir = root + 'publications/';
  if (!existsSync(pubDir)) return reserved;
  for (const name of readdirSync(pubDir)) {
    const d = pubDir + name + '/';
    const receipt = existsSync(d + 'receipt.json')
      ? JSON.parse(readFileSync(d + 'receipt.json', 'utf8'))
      : null;
    const job = existsSync(d + 'job.json')
      ? JSON.parse(readFileSync(d + 'job.json', 'utf8'))
      : null;
    if (job?.released || receipt?.state === 'rolled-back') continue;
    const items = receipt?.items ?? job?.items ?? [];
    for (const x of items) reserved.add(`${x.property}:${x.slot ?? 2}`);
  }
  return reserved;
}

if (!existsSync(keyPath) || readFileSync(keyPath).length !== 32) {
  throw new Error('Backup key missing or invalid at ' + keyPath);
}

const { items } = loadStudioJobs();
const reserved = committedOrReservedPairs();
const ready = items.filter(
  (j) =>
    j.status === 'approved' &&
    !j.pendingEdit &&
    j.approval?.files &&
    !reserved.has(`${j.property}:${j.slot}`),
);

console.log(
  JSON.stringify({
    dir: values.dir,
    namespace,
    totalJobs: items.length,
    approvedReady: ready.length,
    batchSize,
    maxBatches,
    dryRun: values['dry-run'],
  }),
);

if (values['dry-run'] || ready.length === 0) {
  process.exit(0);
}

if (
  process.env.CLOUDINARY_CLOUD_NAME !== 'px6inzzq' ||
  !process.env.CLOUDINARY_API_KEY ||
  !process.env.CLOUDINARY_API_SECRET ||
  !process.env.MONGODB_URI
) {
  throw new Error('Missing Cloudinary or MONGODB_URI configuration');
}

cloud.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
  timeout: 60000,
});

const live = new MongoClient(process.env.MONGODB_URI, {
  maxPoolSize: 2,
  serverSelectionTimeoutMS: 10000,
});
if (live.db().databaseName !== 'pgOnline') {
  throw new Error('Unexpected database: ' + live.db().databaseName);
}
const local = new MongoClient(
  'mongodb://127.0.0.1:27191/pginfo_restore?replicaSet=testset',
  { serverSelectionTimeoutMS: 4000 },
);

try {
  await Promise.all([live.connect(), local.connect()]);
  await local.db().admin().ping();
  const [livePendingPg, livePendingProp] = await Promise.all([
    live.db().collection('pgupdaterequests').distinct('pg', { status: 'pending' }),
    live.db().collection('propertyupdaterequests').distinct('property', { status: 'pending' }),
  ]);
  const livePending = new Set([...livePendingPg, ...livePendingProp].map(String));
  const filteredReady = ready.filter((x) => !livePending.has(x.property));
  if (filteredReady.length !== ready.length) {
    console.log(
      `Skipped ${ready.length - filteredReady.length} items with live pending property edits.`,
    );
  }
  for (let b = 0; b < maxBatches; b++) {
    const slice = filteredReady.slice(b * batchSize, (b + 1) * batchSize);
    if (slice.length === 0) break;
    const id = randomUUID();
    const operation = 'photos-' + id;
    const dir = root + 'publications/' + id + '/';
    mkdirSync(dir, { recursive: true, mode: 0o700 });

    const job = {
      operation,
      items: slice.map((x) => ({
        property: x.property,
        slot: x.slot,
        index: x.index,
        revision: x.revision,
      })),
      action: 'publish',
      actor: 'cli-city-batch',
      commitStarted: false,
      started: new Date().toISOString(),
    };
    const progress = (message, error) => {
      if (message === 'Updating MongoDB') job.commitStarted = true;
      Object.assign(job, { message, error, updated: new Date().toISOString() });
      writeFileSync(dir + 'job.tmp', JSON.stringify(job), { mode: 0o600 });
      renameSync(dir + 'job.tmp', dir + 'job.json');
    };

    console.log(`Starting batch ${b + 1}: ${operation} (${slice.length} items)`);
    try {
      await runPublication({
        root,
        dir,
        keyPath,
        action: 'publish',
        operation,
        ids: slice.map((x) => x.index),
        properties: slice.map((x) => x.property),
        slots: slice.map((x) => x.slot),
        revisions: slice.map((x) => x.revision),
        namespace,
        allowSharedSource: true,
        allowAllCategories: true,
        allowExtraHosts: values['include-unsplash'],
        live,
        local,
        upload: (file, args) => cloud.uploader.upload(file, args),
        jobs: async () => loadStudioJobs(),
        progress,
        actor: 'cli-city-batch',
      });
      progress('Verified');
      console.log(`Committed & verified batch ${b + 1}: ${operation}`);
    } catch (err) {
      progress(job.message || 'Failed', err instanceof Error ? err.message : String(err));
      console.error(`Batch ${b + 1} (${operation}) failed:`, err instanceof Error ? err.message : err);
      if (!values['continue-on-error'] || job.commitStarted) throw err;
    }
  }
} finally {
  await Promise.allSettled([live.close(), local.close()]);
}
