import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:3011/api/v1/';
const res = await fetch(base + 'auth/login', {
  method: 'POST',
  redirect: 'error',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    email: 'review@local.example',
    password: readFileSync(
      homedir() + '/Library/Application Support/PGInfo Images/login',
      'utf8',
    ).trim(),
  }),
});
assert.ok(res.ok);
const headers = {
  Authorization: 'Bearer ' + (await res.json()).tokens.accessToken,
};
const endpoint = base + 'admin/listing-images';
const data = await (await fetch(endpoint, { headers })).json();
assert.equal(data.workspace, 'mumbai');
const gallery = Object.values(Object.groupBy(data.items, (j) => j.property));
let n = 0;
for (const jobs of gallery) {
  const req = await fetch(endpoint + '/' + jobs[0].id + '/gallery', {
    headers,
  });
  assert.ok(req.ok);
  const photos = await req.json();
  assert.equal(photos.length, jobs.length);
  for (const p of photos) {
    assert(p.published);
    const j = jobs.find((x) => x.slot === p.slot);
    assert(j.result.unbranded);
    assert.equal(data.pilot.items.find((x) => x.index === j.index).url, p.url);
    n++;
  }
}
assert.equal(n, data.items.length);
console.log('Verified studio galleries', gallery.length, 'photos', n);
