import { MongoClient, ObjectId } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
try {
  const input = await Array.fromAsync(process.stdin.setEncoding('utf8'));
  const rows = JSON.parse(input.join(''));
  const db = client.db('pgOnline');
  const counts = new Map(rows.map(row => [row.url, 0]));
  const listings = new Map();
  const cursor = db.collection('properties').find(
    { 'photos.url': { $in: [...counts.keys()] } },
    { projection: { 'photos.url': 1, 'photos.publicId': 1, city: 1, category: 1, status: 1 } },
  );
  for await (const doc of cursor) {
    listings.set(String(doc._id), doc);
    for (const url of new Set(doc.photos.map(photo => photo.url))) {
      if (counts.has(url)) counts.set(url, counts.get(url) + 1);
    }
  }
  const ids = rows.map(row => new ObjectId(row.property));
  const pending = new Set();
  for (const [collection, field] of [['pgupdaterequests','pg'],['propertyupdaterequests','property']]) {
    const matches = await db.collection(collection).distinct(field, { [field]: { $in: ids }, status: 'pending' });
    for (const id of matches) pending.add(String(id));
  }
  console.log(JSON.stringify(rows.map(row => {
    const doc = listings.get(row.property);
    const photo = doc?.photos[row.slot];
    if (doc?.city !== 'Bengaluru' || doc.category !== 'pg' || doc.status !== 'approved' ||
        photo?.url !== row.url || (photo.publicId ?? '') !== (row.publicId ?? '')) return 'Listing changed';
    if (pending.has(row.property)) return 'Pending property edit';
    if (counts.get(row.url) !== 1) return 'Shared source';
    return '';
  })));
} finally {
  await client.close();
}
