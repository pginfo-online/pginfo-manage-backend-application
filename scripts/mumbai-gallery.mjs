import { MongoClient, ObjectId } from 'mongodb';
import { v2 as cloud } from 'cloudinary';
import { runPublication } from './image-publication-engine.mjs';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
const home = homedir(),
  root = fileURLToPath(
    new URL('../../image-processing/mumbai/audit/', import.meta.url),
  );
const cfg = parseEnv(
  readFileSync(
    home + '/Library/Application Support/PGInfo Images/mumbai.env',
    'utf8',
  ),
);
assert.equal(cfg.CLOUDINARY_CLOUD_NAME, 'fkpvvzve');
cloud.config({
  cloud_name: cfg.CLOUDINARY_CLOUD_NAME,
  api_key: cfg.CLOUDINARY_API_KEY,
  api_secret: cfg.CLOUDINARY_API_SECRET,
  secure: true,
});
const live = new MongoClient(process.env.MONGODB_URI),
  local = new MongoClient(
    'mongodb://127.0.0.1:27191/pginfo_restore?replicaSet=testset',
  );
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const action = process.argv[2],
  wave = Number(process.argv[3]);
assert(['publish', 'backup', 'verify', 'rollback', 'stage'].includes(action));
const group = [
  [1356, 1357, 1359, 1360, 1361, 2512, 2514, 2515],
  [2998, 2999, 3001, 3002, 3003, 3315, 3317, 3318, 3319, 3320],
  [3592, 3593, 3595, 3946, 3947, 4741, 4742, 4744],
  Array.from({ length: 12 }, (_, i) => 58 + i),
  [792, 793, 794, 795, 796, 797],
][wave - 1];
const dir = root + 'wave-' + wave + '/';
const items = read(root + 'manifest.json').filter((r) =>
  group.includes(r.index),
);
assert.deepEqual(
  items.map((r) => r.index),
  group,
);
const operation = 'mumbai-gallery-clean-20261217-' + wave;
assert.equal(live.db().databaseName, 'pgOnline');
try {
  for (const r of items) {
    const prop = await live
      .db()
      .collection('properties')
      .findOne(
        {
          _id: new ObjectId(r.property),
          city: 'Mumbai',
          category: 'pg',
          status: 'approved',
        },
        { projection: { photos: 1 } },
      );
    assert(prop?.photos[r.slot]);
    assert(r.result.unbranded && !r.result.uncertain);
    const ref = read(root + 'audit.json').find((x) => x.index === r.index);
    assert(
      ref &&
        !ref.publishedHash &&
        ref.property === r.property &&
        ref.slot === r.slot &&
        ref.sha256 === r.sha256 &&
        ref.url === r.url,
    );
    assert(
      read(root + '../cleared/verified.json').some(
        (x) => x.property === r.property && x.slot !== r.slot,
      ),
    );
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  await runPublication({
    root,
    dir,
    keyPath: home + '/.pginfo-image-pilot-1216.key',
    operation,
    action,
    actor: 'local-mumbai-sample-review',
    ids: group,
    properties: items.map((r) => r.property),
    slots: items.map((r) => r.slot),
    revisions: items.map((r) => r.revision),
    namespace: 'pginfo/mumbai-clean-v1/',
    live,
    local,
    jobs: async () => ({ items }),
    upload: async (f, o) => {
      const a = await cloud.uploader.upload(f, o);
      assert(
        a.secure_url.startsWith(
          'https://res.cloudinary.com/fkpvvzve/image/upload/',
        ),
      );
      return {
        ...a,
        secure_url: a.secure_url.replace('/upload/', '/upload/f_png/'),
      };
    },
    progress: console.log,
  });
} catch (e) {
  console.error(
    String(e.message || e.error?.message || e.name)
      .replaceAll(cfg.CLOUDINARY_API_SECRET, '***')
      .replaceAll(cfg.CLOUDINARY_API_KEY, '***')
      .slice(0, 150),
  );
  process.exitCode = 1;
} finally {
  await Promise.all([local.close(), live.close()]);
}
