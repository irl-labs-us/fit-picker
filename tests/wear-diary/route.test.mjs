import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wearDiaryRoute } from '../../src/wear-diary.mjs';

const wearer = '00000000-0000-4000-8000-000000000001';
const id = '00000000-0000-4000-8000-000000000002';
const garment = '00000000-0000-4000-8000-000000000003';
const row = { id, worn_on: '2026-11-28', pieces: [{ id: garment, name: 'Raincoat' }], version: 1 };

function exercise({ replies = [], fields = {}, remove = false, recentDate, method = 'POST', user = true, origin = 'https://fits.test' } = {}) {
  const requests = [];
  const options = {
    path: recentDate ? '/closet/diary/recent' : remove ? '/closet/diary/delete' : '/closet/diary',
    req: { method, headers: { origin }, url:'/closet/diary/recent?today=' + recentDate },
    origin: 'https://fits.test', user: user ? { uid: wearer, csrf: 'fictional', access: 'user-token' } : null,
    formFields: async () => new URLSearchParams({ id, csrf: 'fictional', version: '0',
      worn_on: row.worn_on, pieces: JSON.stringify([garment]), ...fields }),
    api: async (url, method, access, body) => {
      assert.equal(access, 'user-token');
      requests.push({ url, method, body });
      const [status, result] = replies.shift();
      return Response.json(result, { status });
    },
    reply: (status, body) => ({ status, body, requests })
  };
  return wearDiaryRoute(options);
}

test('first save and lost create acknowledgement yield the same version', async () => {
  const first = await exercise({ replies: [[201, [row]]] });
  assert.equal(first.status, 200);
  assert.deepEqual(first.requests[0].body, { id, worn_on: row.worn_on, piece_ids: [garment] });
  const retry = await exercise({ replies: [[409, {}], [200, [row]]] });
  assert.deepEqual(JSON.parse(retry.body), row);
  assert.match(retry.requests[1].url, new RegExp('account_id=eq.' + wearer));
});

test('edit replay checks version and exact final pieces', async () => {
  const options = { fields: { version: '1' } };
  const retried = await exercise({ ...options, replies: [[200, []], [200, [{ ...row, version: 2 }]]] });
  assert.equal(retried.status, 200);
  assert.match(retried.requests[0].url, /version=eq.1/);
  const stale = await exercise({ ...options, replies: [[200, []], [200, [{ ...row, version: 3 }]]] });
  assert.equal(stale.status, 409);
  const different = await exercise({ ...options, replies: [[200, []], [200, [{ ...row, version: 2, pieces: [] }]]] });
  assert.equal(different.status, 409);
});

test('delete retry succeeds if already removed and rejects a stale version', async () => {
  const options = { remove: true, fields: { version: '1' } };
  assert.equal((await exercise({ ...options, replies: [[200, []], [200, []]] })).status, 204);
  assert.equal((await exercise({ ...options, replies: [[200, []], [200, [row]]] })).status, 409);
});

test('unconfirmed, malformed and unauthorized requests do not write', async () => {
  const cases = [
    [{ method: 'GET', user: false }, 401], [{ origin: 'https://elsewhere.test' }, 403],
    [{ fields: { csrf: '' } }, 403], [{ fields: { pieces: '[]' } }, 400],
    [{ fields: { worn_on: '2026-02-30' } }, 400],
    [{ fields: { pieces: JSON.stringify([garment, garment]) } }, 400]
  ];
  for (const [options, expected] of cases) {
    const result = await exercise(options);
    assert.equal(result.status, expected);
    assert.deepEqual(result.requests, []);
  }
});

test('recent history is read-only and filters the owner and both local date boundaries',async()=>{
  const result = await exercise({method:'GET', recentDate:'2026-01-04', replies:[[200,[row]]]});
  const query = new URL(result.requests[0].url,'https://fits.test').searchParams;
  assert.equal(query.get('account_id'),'eq.' + wearer);
  assert.deepEqual(query.getAll('worn_on'),['gte.2025-12-22','lte.2026-01-04']);
  assert.equal((await exercise({recentDate:'2026-01-04'})).status,405);
  assert.equal((await exercise({method:'GET',recentDate:'2026-02-30'})).status,400);
  assert.equal((await exercise({method:'GET',recentDate:'2026-01-04',user:false})).status,401);
});
