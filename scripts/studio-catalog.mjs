import { MongoClient } from 'mongodb';
import { writeFileSync, renameSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
const config = parseEnv(
  readFileSync(new URL('../.env', import.meta.url), 'utf8'),
);
const client = new MongoClient(config.MONGODB_URI, {
  serverSelectionTimeoutMS: 10000,
});
const file = new URL(
  '../../image-processing/mumbai/cities.json',
  import.meta.url,
);
const temp = new URL(file.href + '.' + process.pid);
try {
  const props = client.db('pgOnline').collection('properties');
  const rows = await props
    .find(
      {},
      {
        projection: {
          city: 1,
          category: 1,
          status: 1,
          state: 1,
          title: 1,
          area: 1,
          'photos.url': 1,
          'photos.publicId': 1,
        },
      },
    )
    .sort({ _id: 1 })
    .toArray();
  writeFileSync(temp, JSON.stringify(rows), { mode: 0o600 });
  renameSync(temp, file);
} finally {
  await client.close();
}
