import { MongoClient, ObjectId } from 'mongodb';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const base = new URL('../../image-processing/mumbai/next200/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, base)));
const manifest = read('manifest.json');
const db = new MongoClient(process.env.MONGODB_URI);
const report = [];
try {
  assert.equal(db.db().databaseName, 'pgOnline');
  const records = [];
  for (let i = 1; i <= 10; i++) {
    const receipt = read('wave-' + i + '/receipt.json');
    assert.equal(receipt.state, 'committed');
    const ledger = await db
      .db()
      .collection('listingImageMigrations')
      .findOne({ _id: receipt.operation });
    assert.equal(ledger.state, 'committed');
    for (const row of receipt.items) {
      const item = manifest.find((r) => r.index === row.index);
      assert.equal(item.property, row.property);
      assert.equal(item.slot, row.slot);
      assert.equal(row.sha256, item.result.sha256);
      const proof = readFileSync(
        new URL('work/' + item.revision + '-after.png', base),
      );
      assert.equal(
        createHash('sha256').update(proof).digest('hex'),
        row.sha256,
      );
      records.push(row);
    }
  }
  const urls = new Set();
  for (const [id, rows] of Object.entries(
    Object.groupBy(records, (x) => x.property),
  )) {
    const doc = await db
      .db()
      .collection('properties')
      .findOne(
        {
          _id: new ObjectId(id),
          city: 'Mumbai',
          category: 'pg',
          status: 'approved',
        },
        { projection: { photos: 1, title: 1 } },
      );
    assert.equal(doc.photos.length, rows.length);
    for (const [slot, p] of doc.photos.entries()) {
      const r = rows.find((x) => x.slot === slot);
      assert.equal(p.url, r.url);
      assert.ok(p.url.endsWith('/' + p.publicId + '.png'));
      assert.deepEqual(Object.keys(r.thumbnails), ['160', '480', '640', '960']);
      for (const u of [p.url, ...Object.values(r.thumbnails)]) {
        assert.ok(
          u.startsWith(
            'https://res.cloudinary.com/fkpvvzve/image/upload/f_png/',
          ),
        );
        assert.ok(u.includes('/pginfo/mumbai-clean-v1/' + id + '/'));
        urls.add(u);
      }
    }
    report.push({ property: id, title: doc.title, photos: rows.length });
  }
  assert.equal(urls.size, 1000);
  assert.equal(records.length, 200);
  assert.equal(report.length, 28);
  writeFileSync(
    new URL('properties.json', base),
    JSON.stringify(
      { checkedAt: new Date(), cloudinaryFiles: urls.size, properties: report },
      null,
      2,
    ),
  );
  console.log('Verified', report.length, records.length, urls.size);
} finally {
  await db.close();
}
