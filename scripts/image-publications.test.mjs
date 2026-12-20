import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { MongoClient, ObjectId } from 'mongodb';
import { createPublisher } from './image-publications.mjs';
const digest = (x) => createHash('sha256').update(x).digest('hex');
test('isolated publish, interruption, retry and guarded restore', async (t) => {
  const root = mkdtempSync(tmpdir() + '/image-test-') + '/';
  mkdirSync(root + 'work');
  const keyPath = root + 'key';
  writeFileSync(keyPath, randomBytes(32));
  const dbName = 'image_test_' + randomUUID().replaceAll('-', '');
  const connect = (name) =>
    new MongoClient(
      'mongodb://127.0.0.1:27191/' + name + '?replicaSet=testset',
      { serverSelectionTimeoutMS: 2500 },
    );
  const monitor = connect(dbName);
  const db = monitor.db(),
    props = db.collection('properties');
  t.after(async () => {
    await db.dropDatabase();
    await monitor.close();
    rmSync(root, { recursive: true });
  });
  const refs = [],
    items = [],
    docs = [],
    media = new Map();
  for (const i of [1, 2]) {
    const _id = new ObjectId(),
      property = _id.toString(),
      url = 'https://res.cloudinary.com/original/' + i,
      publicId = 'original-' + i;
    media.set(url, Buffer.from(publicId));
    refs.push({ property, url, publicId, slot: 2, sha256: digest(publicId) });
    docs.push({
      _id,
      owner: 'owner',
      updatedAt: new Date(),
      status: 'approved',
      category: 'pg',
      photos: [{}, {}, { url, publicId, caption: 'keep' }],
    });
    const revision = i === 1 ? 'seed-1' : 'f'.repeat(32);
    const files = {};
    for (const k of ['after', '160', '480', '640', '960']) {
      const name = (i === 1 ? '1' : 'work/' + revision) + '-' + k + '.png';
      writeFileSync(root + name, name);
      files[k] = digest(name);
    }
    items.push({
      id: 'id' + i,
      property,
      index: i,
      slot: 2,
      revision,
      status: 'approved',
      approval: { actor: 'tester', at: 'today', files },
      result: { sha256: files.after },
    });
  }
  writeFileSync(root + 'manifest.json', JSON.stringify(refs));
  await props.insertMany(docs);
  let fail = true;
  const providers = () => ({
    live: connect(dbName),
    local: connect('pginfo_restore'),
    upload: async (file, { public_id }) => {
      if (fail && public_id.endsWith('/480')) throw Error('interrupted');
      const secure_url = 'https://res.cloudinary.com/upload/v2/' + public_id;
      media.set(secure_url, readFileSync(file));
      return { secure_url, public_id };
    },
    download: async (url) => {
      const bytes = media.get(
        url.replace('/v1/', '/v2/').replace(/w_\d+[^/]+\//, ''),
      );
      assert.ok(bytes, url);
      return new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
    },
  });
  const make = () => createPublisher({ root, keyPath, providers });
  let p = make();
  const submit = (body) => p.submit(body, 'me', async () => ({ items }));
  const done = async (state) => {
    for (let i = 0; p.history().running && i < 500; i++) await wait(20);
    const b = p.history().batches[0];
    assert.equal(b.state, state, b.message);
  };
  const payload = { action: 'publish', items };
  await assert.rejects(
    submit({ action: 'publish', items: [{ id: 'id1', revision: 'stale' }] }),
  );
  const { operation } = await submit(payload);
  await assert.rejects(submit(payload));
  await done('failed');
  assert.deepEqual(await props.find().toArray(), docs);
  assert.equal(p.history().batches[0].backup, true);
  fail = false;
  p = make();
  await submit({ action: 'retry', operation });
  await done('committed');
  await assert.rejects(submit(payload));
  assert.equal(media.size, 12);
  const edited = await props.find().toArray();
  assert.match(edited[0].photos[2].url, /upload/);
  await props.updateOne(
    { _id: docs[1]._id },
    { $set: { 'photos.2.caption': 'changed' } },
  );
  await submit({ action: 'rollback', operation });
  await done('failed');
  assert.deepEqual(await props.findOne({ _id: docs[0]._id }), edited[0]);
  await props.replaceOne({ _id: docs[1]._id }, edited[1]);
  await submit({ action: 'retry', operation });
  await done('rolled-back');
  assert.deepEqual(await props.find().toArray(), docs);
});

for (const scenario of ['pune', 'mumbai', 'mumbai-unchanged']) {
  const mumbai = scenario !== 'pune';
  test(
    scenario + ' multi-slot same-property batch commit and exact rollback',
    async (t) => {
      const root = mkdtempSync(tmpdir() + '/image-multi-') + '/';
      mkdirSync(root + 'work');
      const keyPath = root + 'key';
      writeFileSync(keyPath, randomBytes(32));
      const dbName = 'image_test_' + randomUUID().replaceAll('-', '');
      const connect = (name) =>
        new MongoClient(
          'mongodb://127.0.0.1:27191/' + name + '?replicaSet=testset',
          { serverSelectionTimeoutMS: 2500 },
        );
      const monitor = connect(dbName);
      const db = monitor.db(),
        props = db.collection('properties');
      t.after(async () => {
        await db.dropDatabase();
        await monitor.close();
        rmSync(root, { recursive: true });
      });
      const _id = new ObjectId(),
        property = _id.toString(),
        media = new Map();
      const url0 = 'https://res.cloudinary.com/original/slot0';
      const url1 = 'https://res.cloudinary.com/original/slot1';
      media.set(url0, Buffer.from('orig-0'));
      media.set(url1, Buffer.from('orig-1'));
      const doc = {
        _id,
        owner: 'owner',
        updatedAt: new Date(),
        status: 'approved',
        category: mumbai ? 'pg' : 'commercial',
        city: mumbai ? 'Mumbai' : 'Pune',
        photos: [
          { url: url0, publicId: 'orig-0', caption: 'front' },
          { url: url1, publicId: 'orig-1', caption: 'room' },
        ],
      };
      await props.insertOne(doc);
      const refs = [
        {
          property,
          slot: 0,
          url: url0,
          publicId: 'orig-0',
          sha256: digest('orig-0'),
        },
        {
          property,
          slot: 1,
          url: url1,
          publicId: 'orig-1',
          sha256: digest('orig-1'),
        },
      ];
      if (mumbai)
        for (const ref of refs)
          Object.assign(ref, { city: 'Mumbai', workflow: 'mumbai-clean' });
      writeFileSync(root + 'manifest.json', JSON.stringify(refs));
      const items = refs.map((ref, idx) => {
        const i = idx + 1;
        const revision = String(i).repeat(32);
        const files = {};
        for (const k of ['after', '160', '480', '640', '960']) {
          const name = 'work/' + revision + '-' + k + '.png';
          writeFileSync(root + name, name);
          files[k] = digest(name);
        }
        return {
          id: 'multi-' + i,
          property,
          index: i,
          slot: ref.slot,
          revision,
          status: 'approved',
          approval: { actor: 'tester', at: 'today', files },
          result: { sha256: files.after, unbranded: mumbai },
        };
      });
      if (scenario === 'mumbai-unchanged') {
        for (const [index, item] of items.entries()) {
          const files = item.approval.files;
          const publicId = `pginfo/mumbai-clean-v1/${property}/${digest(JSON.stringify(files)).slice(0, 20)}/after`;
          const url = `https://res.cloudinary.com/upload/v2/${publicId}`;
          const bytes = readFileSync(
            root + 'work/' + item.revision + '-after.png',
          );
          media.set(url, bytes);
          Object.assign(doc.photos[index], { url, publicId });
          Object.assign(refs[index], { url, publicId, sha256: digest(bytes) });
        }
        await props.replaceOne({ _id }, doc);
        writeFileSync(root + 'manifest.json', JSON.stringify(refs));
      }
      const providers = () => ({
        live: connect(dbName),
        local: connect('pginfo_restore'),
        upload: async (file, { public_id }) => {
          const secure_url =
            'https://res.cloudinary.com/upload/v2/' + public_id;
          media.set(secure_url, readFileSync(file));
          return { secure_url, public_id };
        },
        download: async (url) => {
          const bytes = media.get(
            url.replace('/v1/', '/v2/').replace(/w_\d+[^/]+\//, ''),
          );
          assert.ok(bytes, url);
          return new Response(bytes, {
            headers: { 'Content-Type': 'image/png' },
          });
        },
      });
      const p = createPublisher({
        root,
        keyPath,
        providers,
        namespace: mumbai ? 'pginfo/mumbai-clean-v1/' : 'pginfo/pune-v1/',
        allowSharedSource: !mumbai,
        allowAllCategories: !mumbai,
      });
      const { operation } = await p.submit(
        { action: 'publish', items },
        'me',
        async () => ({ items }),
      );
      for (let i = 0; p.history().running && i < 500; i++) await wait(20);
      assert.equal(p.history().batches[0].state, 'committed');
      const updated = await props.findOne({ _id });
      assert.match(
        updated.photos[0].url,
        mumbai ? /pginfo\/mumbai-clean-v1/ : /pginfo\/pune-v1/,
      );
      assert.match(
        updated.photos[1].url,
        mumbai ? /pginfo\/mumbai-clean-v1/ : /pginfo\/pune-v1/,
      );
      assert.equal(updated.photos[0].caption, 'front');
      assert.equal(updated.photos[1].caption, 'room');
      await p.submit({ action: 'rollback', operation }, 'me', async () => ({
        items,
      }));
      for (let i = 0; p.history().running && i < 500; i++) await wait(20);
      assert.equal(p.history().batches[0].state, 'rolled-back');
      assert.deepEqual(await props.findOne({ _id }), doc);
    },
  );
}
