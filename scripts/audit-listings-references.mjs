// Run from backend with node --env-file=.env scripts/audit-listings-references.mjs.
// Output contains counts only. Each bounded query is an independent observation.
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI, {
  appName: 'listings-reference-audit',
  readPreference: 'secondaryPreferred',
  maxPoolSize: 1,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 15000,
});
const db = client.db();
const options = { maxTimeMS: 10000, allowDiskUse: false };
const lookup = (from, localField, as) => ({
  $lookup: {
    from,
    localField,
    foreignField: '_id',
    pipeline: [{ $project: { _id: 1 } }],
    as,
  },
});
const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
try {
  for (const collection of [
    'leads',
    'visitrequests',
    'pgupdaterequests',
    'propertyupdaterequests',
    'rentalbookings',
  ]) {
    const rows = await db
      .collection(collection)
      .aggregate(
        [
          {
            $project: {
              pg: 1,
              property: 1,
              target: { $ifNull: ['$property', '$pg'] },
            },
          },
          lookup('properties', 'target', 'canonical'),
          lookup('pgs', 'target', 'legacy'),
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              conflictingFields: countIf({
                $and: [
                  { $eq: [{ $type: '$pg' }, 'objectId'] },
                  { $eq: [{ $type: '$property' }, 'objectId'] },
                  { $ne: ['$pg', '$property'] },
                ],
              }),
              legacyFieldOnly: countIf({
                $and: [
                  { $eq: [{ $type: '$pg' }, 'objectId'] },
                  { $ne: [{ $type: '$property' }, 'objectId'] },
                ],
              }),
              missingCanonical: countIf({ $eq: [{ $size: '$canonical' }, 0] }),
              onlyInLegacy: countIf({
                $and: [
                  { $eq: [{ $size: '$canonical' }, 0] },
                  { $gt: [{ $size: '$legacy' }, 0] },
                ],
              }),
            },
          },
          { $unset: '_id' },
        ],
        options,
      )
      .toArray();
    console.log(collection, JSON.stringify(rows[0] ?? { total: 0 }));
  }
  for (const collection of ['pgs', 'properties']) {
    const result = await db
      .collection(collection)
      .aggregate(
        [
          { $project: { owner: 1, cityId: 1, areaId: 1 } },
          lookup('users', 'owner', 'u'),
          lookup('cities', 'cityId', 'c'),
          lookup('areas', 'areaId', 'a'),
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              unresolvedOwner: countIf({ $eq: [{ $size: '$u' }, 0] }),
              unresolvedCity: countIf({ $eq: [{ $size: '$c' }, 0] }),
              unresolvedArea: countIf({ $eq: [{ $size: '$a' }, 0] }),
            },
          },
          { $unset: '_id' },
        ],
        options,
      )
      .toArray();
    console.log(collection, JSON.stringify(result[0] ?? { total: 0 }));
  }
} catch (error) {
  console.error('Audit incomplete', error?.name, error?.code ?? '');
  process.exitCode = 1;
} finally {
  await client.close();
}
