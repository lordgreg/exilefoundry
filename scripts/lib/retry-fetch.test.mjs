import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithRetry } from './retry-fetch.mjs';
const url = 'https://user:password@api.github.com/repos/example/data?token=secret#fragment';
const options = overrides => ({ sleep: async () => {}, random: () => 0, ...overrides });
const reset = () => new TypeError('fetch failed', { cause: Object.assign(new Error('secret'), { code: 'ECONNRESET' }) });

test('transient transport and HTTP errors recover with fresh per-attempt signals', async () => {
  const waits = [], signals = [];
  const { data } = await fetchWithRetry(url, {}, options({ sleep: async ms => waits.push(ms), read: 'json', fetchImpl: async (_, { signal }) => {
    signals.push(signal);
    if (signals.length === 1) throw reset();
    if (signals.length === 2) return new Response(null, { status: 503 });
    if (signals.length === 3) return new Response(null, { status: 429, headers: { 'Retry-After': '5' } });
    return Response.json({ ok: true });
  } }));
  assert.deepEqual(data, { ok: true });
  assert.deepEqual(waits, [1000, 2000, 5000]);
  assert.equal(new Set(signals).size, 4);
});
test('four attempts maximum, with sanitized endpoint and known underlying cause', async () => {
  let calls = 0;
  await assert.rejects(fetchWithRetry(url, {}, options({ fetchImpl: async () => { calls++; throw reset(); } })), error => {
    assert.match(error.message, /https:\/\/api\.github\.com\/repos\/example\/data: HTTP unavailable; ECONNRESET; attempt 4\/4/);
    assert.doesNotMatch(error.message, /secret|password|token|fragment/);
    assert.equal(error.attempts, 4);
    return true;
  });
  assert.equal(calls, 4);
});
test('permanent HTTP and certificate errors do not retry', async () => {
  for (const status of [401, 403, 404, 422, 501]) {
    let calls = 0;
    await assert.rejects(fetchWithRetry(url, {}, options({ fetchImpl: async () => { calls++; return new Response('secret', { status }); } })), { status, attempts: 1 });
    assert.equal(calls, 1);
  }
  await assert.rejects(fetchWithRetry(url, {}, options({ fetchImpl: async () => { throw new TypeError('fetch failed', { cause: { code: 'CERT_HAS_EXPIRED' } }); } })), /CERT_HAS_EXPIRED; attempt 1\/4/);
});
test('honors primary rate-limit resets, Retry-After dates, and defers excessive delays', async () => {
  const now = 1700000000000, waits = [];
  let calls = 0;
  await fetchWithRetry(url, {}, options({ now: () => now, sleep: async ms => waits.push(ms), fetchImpl: async () => {
    calls++;
    if (calls === 1) return new Response(null, { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(now / 1000 + 5) } });
    if (calls === 2) return new Response(null, { status: 503, headers: { 'retry-after': new Date(now + 10000).toUTCString() } });
    return new Response('ok');
  } }));
  assert.deepEqual(waits, [5000, 10000]);
  calls = 0; waits.length = 0;
  await fetchWithRetry(url, {}, options({ sleep: async ms => waits.push(ms), fetchImpl: async () => ++calls === 1
    ? new Response('{"message":"You have exceeded a secondary rate limit"}', { status: 403 }) : new Response('ok') }));
  assert.deepEqual(waits, [60000]);
  await assert.rejects(fetchWithRetry(url, {}, options({ fetchImpl: async () => new Response(null, { status: 429, headers: { 'retry-after': '120' } }), sleep: async () => assert.fail('must defer') })), /exceeds 60s budget/);
});
test('body transport failure retries, malformed JSON does not; 304 keeps conditional requests', async () => {
  let calls = 0;
  const { data } = await fetchWithRetry(url, {}, options({ read: 'text', fetchImpl: async () => {
    if (++calls === 1) return new Response(new ReadableStream({ start(c) { c.error(reset()); } }));
    return new Response('ok');
  } }));
  assert.equal(data, 'ok');
  await assert.rejects(fetchWithRetry(url, {}, options({ read: 'json', fetchImpl: async () => new Response('bad json') })), /invalid JSON response; attempt 1\/4/);
  const cached = await fetchWithRetry(url, { headers: { 'If-None-Match': 'abc' } }, options({ read: 'json', acceptStatuses: [304], fetchImpl: async (_, init) => {
    assert.equal(init.headers['If-None-Match'], 'abc'); return new Response(null, { status: 304 });
  } }));
  assert.equal(cached.response.status, 304);
  assert.equal(cached.data, null);
});
