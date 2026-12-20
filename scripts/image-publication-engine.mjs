import { ObjectId, BSON } from 'mongodb';
import { strict as assert } from 'node:assert';
import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  existsSync,
  renameSync,
  statSync,
} from 'node:fs';

export async function runPublication({
  root,
  dir,
  keyPath,
  action,
  operation,
  ids,
  properties,
  slots,
  revisions,
  namespace = 'pginfo/pilot-v1/',
  allowSharedSource = false,
  allowAllCategories = false,
  allowExtraHosts = false,
  live,
  local,
  upload,
  jobs,
  download = fetch,
  progress = () => {},
  actor,
}) {
  const mumbai = namespace === 'pginfo/mumbai-clean-v1/';
  const hash = (b) => createHash('sha256').update(b).digest('hex');
  const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
  // The encrypted local backup can contain many originals in one document.
  // Size the serialization buffer for the full backup before writing it.
  const bson = (value) =>
    BSON.serialize(value, {
      minInternalBufferSize: BSON.calculateObjectSize(value),
    });
  const same = (a, b) =>
    assert.ok(bson({ a }).equals(bson({ a: b })), 'BSON mismatch');
  async function mapLimit(items, limit, fn) {
    const out = new Array(items.length);
    let next = 0;
    const workers = Array.from(
      { length: Math.min(limit, items.length) },
      async () => {
        while (next < items.length) {
          const idx = next++;
          out[idx] = await fn(items[idx], idx);
        }
      },
    );
    const settled = await Promise.allSettled(workers);
    const failure = settled.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
    return out;
  }
  const file = (i, kind) =>
    (revisions[ids.indexOf(i)] === 'seed-' + i
      ? root + i
      : root + 'work/' + revisions[ids.indexOf(i)]) +
    '-' +
    kind +
    '.png';
  const sizes = ['after', '160', '480', '640', '960'];
  function findRef(manifest, idx, property, slot) {
    const atIndex = manifest[idx - 1];
    if (
      atIndex &&
      atIndex.property === property &&
      (slot === undefined || atIndex.slot === slot)
    )
      return atIndex;
    return manifest.find(
      (m) => m.property === property && (slot === undefined || m.slot === slot),
    );
  }
  function groupByProperty(records) {
    const groups = new Map();
    for (const r of records) {
      const key = String(r.doc._id);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    return [...groups.values()];
  }
  function save(name, obj) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', readFileSync(keyPath), iv);
    const data = Buffer.concat([
      iv,
      cipher.update(bson(obj)),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    writeFileSync(dir + name + '.tmp', data, { mode: 0o600 });
    renameSync(dir + name + '.tmp', dir + name);
  }
  function load(name) {
    const data = readFileSync(dir + name);
    const d = createDecipheriv(
      'aes-256-gcm',
      readFileSync(keyPath),
      data.subarray(0, 12),
    );
    d.setAuthTag(data.subarray(-16));
    return BSON.deserialize(
      Buffer.concat([d.update(data.subarray(12, -16)), d.final()]),
    );
  }
  async function fetchImage(url, sha) {
    const u = new URL(url);
    assert.equal(u.protocol, 'https:');
    assert.ok(
      [
        'pgdekhoprod.s3.ap-south-1.amazonaws.com',
        'pgdekhoprod.s3.amazonaws.com',
        'res.cloudinary.com',
        ...(allowExtraHosts ? ['images.unsplash.com'] : []),
      ].includes(u.hostname),
    );
    let response;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        response = await download(url, {
          redirect: 'error',
          signal: AbortSignal.timeout(25000),
        });
        if (response.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        break;
      } catch (err) {
        if (attempt === 2) throw err;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    const ct = response.headers.get('content-type')?.toLowerCase() ?? '';
    assert.ok(
      response.ok &&
        (ct.startsWith('image/') ||
          (Boolean(sha) && ct === 'application/octet-stream')),
      'Image retrieval failed ' + response.status,
    );
    const body = Buffer.from(await response.arrayBuffer());
    if (sha) assert.equal(hash(body), sha);
    return body;
  }

  async function approvals() {
    const { items } = await jobs();
    const manifest = read(root + 'manifest.json');
    return ids.map((i, j) => {
      const targetSlot = slots?.[j];
      const job = items.find(
        (x) =>
          x.index === i &&
          x.property === properties[j] &&
          (targetSlot === undefined || x.slot === targetSlot),
      );
      const ref = findRef(manifest, i, properties[j], targetSlot);
      assert.ok(ref, 'Missing manifest entry');
      assert.ok(job && job.status === 'approved', 'Approval required');
      assert.equal(job.property, properties[j]);
      assert.equal(job.slot, ref.slot);
      assert.equal(job.revision, revisions[j], 'Changed revision');
      assert.equal(
        hash(readFileSync(file(i, 'after'))),
        job.result.sha256,
        'Changed proof',
      );
      if (mumbai) {
        assert.ok(ref.city);
        assert.equal(ref.workflow, 'mumbai-clean');
        assert.ok(job.result.unbranded && !job.result.uncertain);
      }
      assert.ok(job.approval, 'Missing approval');
      const files = Object.fromEntries(
        sizes.map((k) => [k, hash(readFileSync(file(i, k)))]),
      );
      if (job.approval.files)
        assert.deepEqual(files, job.approval.files, 'Changed approved files');
      return {
        i,
        property: job.property,
        slot: job.slot,
        actor: job.approval.actor,
        approvedAt: job.approval.at,
        files,
      };
    });
  }
  async function backup() {
    assert.ok(
      !existsSync(dir + 'backup.enc'),
      'Existing backup must not be replaced',
    );
    const manifest = read(root + 'manifest.json');
    const records = await approvals();
    const categoryFilter = allowAllCategories
      ? { $in: ['pg', 'commercial', 'residential_rental'] }
      : 'pg';
    const propIds = [...new Set(records.map((r) => r.property))].map(
      (id) => new ObjectId(id),
    );
    const docs = await live
      .db()
      .collection('properties')
      .find({
        _id: { $in: propIds },
        status: 'approved',
        category: categoryFilter,
      })
      .toArray();
    const docCache = new Map(docs.map((d) => [String(d._id), d]));
    const urlPromiseCache = new Map();
    await mapLimit(records, 8, async (r) => {
      progress('Backing up photo ' + r.i);
      const ref = findRef(manifest, r.i, r.property, r.slot);
      assert.ok(ref && ref.property === r.property && ref.slot === r.slot);
      const doc = docCache.get(r.property);
      assert.ok(doc, 'Approved listing not found ' + r.property);
      if (mumbai) assert.equal(doc.city, ref.city);
      assert.equal(doc.photos[r.slot].url, ref.url);
      assert.equal(doc.photos[r.slot].publicId ?? '', ref.publicId ?? '');
      const urlCount = await live
        .db()
        .collection('properties')
        .countDocuments({ 'photos.url': ref.url });
      if (allowSharedSource) assert.ok(urlCount >= 1);
      else if (urlCount !== 1) {
        throw new Error(
          `Photo ${r.i}: source used by ${urlCount} listings. Check this photo before publishing.`,
        );
      }
      let promise = urlPromiseCache.get(ref.url);
      if (!promise) {
        promise = fetchImage(ref.url, ref.sha256);
        urlPromiseCache.set(ref.url, promise);
      }
      const bytes = await promise;
      r.sourceHash = ref.sha256;
      r.doc = doc;
      r.original = bytes.toString('base64');
    });
    if (!existsSync(keyPath) && action === 'backup')
      writeFileSync(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 });
    save('backup.enc', { records });
    same(records, load('backup.enc').records);
    console.log(
      'Encrypted and restored documents and original files: ' + records.length,
    );
  }
  function postGroup(group) {
    const photos = group[0].doc.photos.slice();
    for (const r of group) {
      photos[r.slot] = {
        ...photos[r.slot],
        url: r.assets.after.url,
        publicId: r.assets.after.publicId,
      };
    }
    return photos;
  }
  function post(r) {
    return postGroup([r]);
  }
  async function apply(client, records, undo = false) {
    const db = client.db(),
      props = db.collection('properties'),
      ledger = db.collection('listingImageMigrations');
    const groups = groupByProperty(records);
    await client.withSession((s) =>
      s.withTransaction(
        async () => {
          const prev = await ledger.findOne({ _id: operation }, { session: s });
          if (prev?.state === (undo ? 'rolled-back' : 'committed')) return;
          if (undo) assert.equal(prev?.state, 'committed');
          else assert.ok(!prev);
          for (const group of groups) {
            const old = group[0].doc,
              after = postGroup(group);
            const from = undo ? after : old.photos,
              to = undo ? old.photos : after;
            const filter = {
              _id: old._id,
              status: old.status,
              ...(mumbai ? { city: old.city, category: 'pg' } : {}),
              owner: old.owner,
              photos: from,
              updatedAt: old.updatedAt,
            };
            if (client === live) {
              for (const [name, field] of [
                ['pgupdaterequests', 'pg'],
                ['propertyupdaterequests', 'property'],
              ])
                assert.ok(
                  !(await db
                    .collection(name)
                    .findOne(
                      { [field]: old._id, status: 'pending' },
                      { session: s },
                    )),
                  'Pending property edit',
                );
              if (!undo) {
                for (const r of group) {
                  const cnt = await props.countDocuments(
                    { 'photos.url': from[r.slot].url },
                    { session: s },
                  );
                  if (allowSharedSource) assert.ok(cnt >= 1, 'Missing source');
                  else assert.equal(cnt, 1, 'Shared source');
                }
              }
            }
            const updates = {};
            for (const r of group) {
              updates['photos.' + r.slot + '.url'] = to[r.slot].url;
              updates['photos.' + r.slot + '.publicId'] = to[r.slot].publicId;
            }
            const change = await props.updateOne(
              filter,
              { $set: updates },
              { session: s },
            );
            // Reprocessing can produce exactly the asset already on the listing.
            // Matching the original snapshot still guards against concurrent edits.
            assert.equal(
              change.matchedCount,
              1,
              'Concurrent edit on ' + group[0].i,
            );
            same(
              (await props.findOne({ _id: old._id }, { session: s })).photos,
              to,
            );
          }
          if (undo)
            await ledger.updateOne(
              { _id: operation },
              {
                $set: {
                  state: 'rolled-back',
                  rolledBackAt: new Date(),
                  rolledBackBy: actor,
                },
              },
              { session: s },
            );
          else
            await ledger.insertOne(
              {
                _id: operation,
                state: 'committed',
                committedAt: new Date(),
                publishedBy: actor,
                items: records.map(({ doc, original, ...r }) => ({
                  ...r,
                  before: doc.photos[r.slot],
                  after: post({ doc, ...r })[r.slot],
                })),
              },
              { session: s },
            );
        },
        { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
      ),
    );
  }
  async function verify(client, records, undo = false) {
    await mapLimit(groupByProperty(records), 8, async (group) => {
      const old = group[0].doc;
      const doc = await client
        .db()
        .collection('properties')
        .findOne({ _id: old._id });
      const expectedPhotos = undo ? old.photos : postGroup(group);
      same(doc.photos, expectedPhotos);
      if (client === local) same(doc, { ...old, photos: expectedPhotos });
    });
  }
  async function rehearse(records) {
    const db = local.db();
    assert.equal(db.databaseName, 'pginfo_restore');
    const props = db.collection('properties');
    const ledger = db.collection('listingImageMigrations');
    const uniqueDocs = [
      ...new Map(records.map((r) => [String(r.doc._id), r.doc])).values(),
    ];
    await props.deleteMany({ _id: { $in: uniqueDocs.map((d) => d._id) } });
    await ledger.deleteOne({ _id: operation });
    await props.insertMany(uniqueDocs);
    await verify(local, records, true);
    for (const r of records) {
      assert.equal(hash(Buffer.from(r.original, 'base64')), r.sourceHash);
      r.assets ??= {
        after: {
          url: 'https://example.invalid/' + r.i,
          publicId: 'test/' + r.i,
        },
      };
    }
    const lastRec = records.at(-1);
    const last = lastRec.doc;
    await props.updateOne(
      { _id: last._id },
      { $set: { ['photos.' + lastRec.slot + '.caption']: 'conflict-test' } },
    );
    await assert.rejects(apply(local, records), /Concurrent edit/);
    const earlierRecords = records.filter(
      (r) => String(r.doc._id) !== String(last._id),
    );
    if (earlierRecords.length) await verify(local, earlierRecords, true);
    await props.replaceOne({ _id: last._id }, last);
    await apply(local, records);
    await apply(local, records);
    await verify(local, records);
    await apply(local, records, true);
    await verify(local, records, true);
    console.log(
      'Replica restore, concurrent edit abort, atomic commit, replay and exact rollback passed',
    );
  }
  async function stage(records) {
    same(
      await approvals(),
      records.map(({ doc, original, sourceHash, ...r }) => r),
    );
    await verify(live, records, true);
    const assets = existsSync(dir + 'assets.enc') ? load('assets.enc') : {};
    await mapLimit(records, 4, async (r) => {
      progress('Uploading photo ' + r.i);
      const id =
        namespace +
        r.property +
        '/' +
        hash(JSON.stringify(r.files)).slice(0, 20);
      assets[r.i] ??= {};
      const uploads = await Promise.allSettled(
        sizes.map(async (k) => {
          const p = file(r.i, k),
            publicId = id + '/' + k;
          assert.equal(hash(readFileSync(p)), r.files[k]);
          const bytes = statSync(p).size;
          if (bytes > 10_485_760) {
            throw new Error(
              `Photo ${r.i} (${(bytes / 1048576).toFixed(1)} MB) exceeds Cloudinary 10 MB limit.`,
            );
          }
          if (!assets[r.i][k]) {
            const up = await upload(p, {
              public_id: publicId,
              overwrite: false,
              resource_type: 'image',
              type: 'upload',
            });
            assert.equal(up.public_id, publicId);
            assets[r.i][k] = {
              url: up.secure_url,
              publicId,
              assetId: up.asset_id,
              version: up.version,
              bytes: up.bytes,
              width: up.width,
              height: up.height,
            };
          }
          await fetchImage(assets[r.i][k].url, r.files[k]);
        }),
      );
      save('assets.enc', assets);
      for (const upload of uploads)
        if (upload.status === 'rejected') {
          const msg =
            upload.reason instanceof Error
              ? upload.reason.message
              : String(upload.reason ?? 'Upload failed');
          throw new Error(
            msg.startsWith('Photo ') ? msg : `Photo ${r.i}: ${msg}`,
          );
        }
      console.log('Verified five Cloudinary files for item', r.i);
    });
  }
  function receipt(records, state) {
    const report = {
      operation,
      state,
      verifiedAt: new Date().toISOString(),
      items: records.map((r) => ({
        index: r.i,
        property: r.property,
        slot: r.slot,
        sha256: r.files.after,
        url: r.assets.after.url,
        thumbnails: Object.fromEntries(
          sizes.slice(1).map((k) => [k, r.assets[k].url]),
        ),
      })),
    };
    writeFileSync(dir + 'receipt.tmp', JSON.stringify(report, null, 2));
    renameSync(dir + 'receipt.tmp', dir + 'receipt.json');
  }
  async function main() {
    assert.ok(
      ids.length &&
        new Set(ids.map((id, j) => `${properties[j]}:${slots?.[j] ?? id}`))
          .size === ids.length,
    );
    for (const [j, rev] of revisions.entries())
      assert.ok(rev === 'seed-' + ids[j] || /^[a-f0-9]{32}$/.test(rev));
    if (action === 'backup') await backup();
    if (action === 'publish' && !existsSync(dir + 'backup.enc')) await backup();
    const { records } = load('backup.enc');
    assert.deepEqual(
      records.map((r) => r.property),
      properties,
    );
    assert.deepEqual(
      records.map((r) => r.i),
      ids,
    );
    if (action === 'backup' || action === 'rehearse') return rehearse(records);
    if (action === 'stage') return stage(records);
    if (action === 'publish') {
      const prior = await live
        .db()
        .collection('listingImageMigrations')
        .findOne({ _id: operation });
      if (prior) {
        assert.equal(prior.state, 'committed');
        action = 'verify';
      } else {
        progress('Testing backup and rollback');
        await rehearse(records);
        for (const r of records) delete r.assets;
        await stage(records);
        action = 'commit';
      }
    }
    const assets = load('assets.enc');
    for (const r of records) r.assets = assets[r.i];
    if (action === 'rollback') {
      for (const r of records)
        await fetchImage(r.doc.photos[r.slot].url, r.sourceHash);
      progress('Restoring MongoDB');
      await apply(live, records, true);
      await verify(live, records, true);
      receipt(records, 'rolled-back');
      return;
    }
    if (action === 'commit') {
      const active = await approvals();
      same(
        active,
        records.map(({ doc, original, sourceHash, assets, ...r }) => r),
      );
      progress('Testing restore');
      await rehearse(records);
      progress('Checking Cloudinary files');
      await mapLimit(records, 4, async (r) => {
        await fetchImage(r.doc.photos[r.slot].url, r.sourceHash);
        await Promise.all(
          sizes.map(async (k) => {
            const asset = r.assets[k];
            await fetchImage(asset.url, r.files[k]);
            if (k !== 'after')
              await fetchImage(
                asset.url.replace(/\/v\d+\//, '/v1/'),
                r.files[k],
              );
          }),
        );
        await fetchImage(
          r.assets.after.url.replace(
            '/upload/',
            '/upload/w_640,h_440,c_fill,q_auto,f_auto/',
          ),
        );
        await fetchImage(
          r.assets.after.url.replace(
            '/upload/',
            '/upload/w_960,h_640,c_fill,q_auto,f_auto/',
          ),
        );
        for (const [name, field] of [
          ['pgupdaterequests', 'pg'],
          ['propertyupdaterequests', 'property'],
        ])
          assert.equal(
            await live
              .db()
              .collection(name)
              .countDocuments({ [field]: r.doc._id, status: 'pending' }),
            0,
          );
      });
      same(await approvals(), active);
      progress('Updating MongoDB');
      await apply(live, records);
    }
    assert.ok(['verify', 'commit'].includes(action));
    progress('Verifying database and files');
    await verify(live, records);
    await mapLimit(records, 4, async (r) => {
      await Promise.all(
        sizes.map((k) => fetchImage(r.assets[k].url, r.files[k])),
      );
    });
    receipt(records, 'committed');
    console.log(
      'Verified property IDs, ordered photos, original metadata and replacement bytes: ' +
        records.length,
    );
  }
  await main();
}
