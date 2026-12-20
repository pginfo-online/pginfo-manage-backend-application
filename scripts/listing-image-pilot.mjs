// Bounded operator tool. No collection-wide updates or source deletions.
import { MongoClient } from 'mongodb';
import { v2 as cloud } from 'cloudinary';
import { strict as assert } from 'node:assert';
import { mkdirSync } from 'node:fs';
import { runPublication } from './image-publication-engine.mjs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

process.umask(0o077);
const root = fileURLToPath(
  new URL('../../image-processing/stage4/', import.meta.url),
);
const batch10 = process.argv[3] === 'batch10';
assert.ok(batch10 || process.argv[3] === undefined);
const dir = root + (batch10 ? 'batch10/' : 'pilot/');
const keyPath = homedir() + '/.pginfo-image-pilot-1216.key';
const ids = batch10
  ? [8, 18, 25, 26, 27, 28, 30, 32, 41, 44]
  : [7, 16, 20, 37, 43];
const properties = batch10
  ? [
      '6a29810e2a8273ca95b4100c',
      '6957a78d12690afbfe92c43e',
      '67652e624c9643f200c74547',
      '678f6d8044ab4a023f91f133',
      '67600048ce1904125ea0d248',
      '675ff9e96954cab3f2e4e13a',
      '67c68cdf6cde3729b65154bb',
      '6a6d880d785e054ce4babb4d',
      '6a72b3aa581f1f08a72b3123',
      '6a8d80d0bfdbc482cf4a2cd8',
    ]
  : [
      '6a7b5aad00bdd19220bd5251',
      '6a609912403aa9d3295fea8c',
      '6a45544d6e83059a142a1e30',
      '6a7ae6a220befa734df9c8a1',
      '6a87e15e0a41b01960263bd2',
    ];
const operation = batch10
  ? 'pginfo-photos-20261216-v2'
  : 'pginfo-photos-20261216-v1';
const action = process.argv[2];
const live = new MongoClient(process.env.MONGODB_URI, {
  maxPoolSize: 2,
  serverSelectionTimeoutMS: 10000,
});
const local = new MongoClient(
  'mongodb://127.0.0.1:27191/pginfo_restore?replicaSet=testset',
  { serverSelectionTimeoutMS: 4000 },
);
assert.equal(live.db().databaseName, 'pgOnline');
assert.equal(process.env.CLOUDINARY_CLOUD_NAME, 'px6inzzq');
cloud.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});
mkdirSync(dir, { recursive: true, mode: 0o700 });
async function approvals() {
  const res = await fetch('http://127.0.0.1:8791/jobs', {
    headers: { Authorization: 'Bearer ' + process.env.IMAGE_WORKER_TOKEN },
    redirect: 'error',
  });
  assert.ok(res.ok);
  return res.json();
}
try {
  await runPublication({
    root,
    dir,
    keyPath,
    action,
    operation,
    ids,
    properties,
    revisions: ids.map((i) => 'seed-' + i),
    live,
    local,
    jobs: approvals,
    upload: cloud.uploader.upload.bind(cloud.uploader),
    actor: 'cli',
  });
} catch (e) {
  console.error(
    e.name,
    e.code || e.http_code || '',
    String(e.message || '')
      .split('\n')[0]
      .slice(0, 150),
  );
  process.exitCode = 1;
} finally {
  await Promise.all([local.close(), live.close()]);
}
