import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createCachedFetcher as createPoe1Fetcher, refreshPoe1Economy } from './economy-poe1.mjs';
import { createCachedFetcher as createPoe2Fetcher, refresh as refreshPoe2Economy } from './refresh-economy-poe2.mjs';

const poe1Leagues = [{ id: 'Keepers', name: 'Keepers' }];
const poe1Responses = [
  poe1Leagues,
  { lines: [{ currencyTypeName: 'Divine Orb', chaosEquivalent: 200 }, { currencyTypeName: 'Chaos Orb', chaosEquivalent: 1 }] },
  { lines: [{ currencyTypeName: 'Simulacrum', chaosEquivalent: 150 }] },
  { items: [{ id: 'card-1', name: 'The Doctor' }], lines: [{ id: 'card-1', primaryValue: 2 }] },
  { lines: [{ baseType: 'Leather Belt', chaosValue: 500 }] },
  { lines: [{ baseType: 'Heavy Belt', chaosValue: 300 }] },
  { lines: [{ baseType: 'Leather Belt', chaosValue: 200 }] },
  { lines: [{ baseType: 'Heavy Belt', chaosValue: 100 }] },
  { lines: [{ baseType: 'Leather Belt', chaosValue: 50 }] },
];
const poe2Leagues = [{ id: 'POE2-TEST', name: 'PoE 2 Test League' }];
const poe2Overview = {
  core: { primary: 'divine', rates: { divine: 1 } },
  items: [{ id: 'divine', name: 'Divine Orb' }],
  lines: [{ id: 'divine', primaryValue: 1 }],
};

test('PoE 1 and PoE 2 refreshes keep output and API data game-isolated', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-economy-isolation-'));
  const poe1Output = join(directory, 'poe1', 'economy.json');
  const poe2Output = join(directory, 'poe2', 'economy.json');
  let poe1Calls = 0;
  const poe1Fetch = async () => {
    const body = poe1Responses[poe1Calls];
    poe1Calls += 1;
    if (!body) throw new Error('Unexpected PoE 1 request');
    return body;
  };
  const poe2Calls = [];
  const poe2Fetch = async (endpoint) => {
    poe2Calls.push(endpoint);
    return endpoint === '/leagues' ? poe2Leagues : poe2Overview;
  };
  try {
    const one = await refreshPoe1Economy({
      outputPath: poe1Output,
              knownNames: new Set(['Divine Orb', 'Chaos Orb', 'Simulacrum', 'The Doctor', 'Leather Belt', 'Heavy Belt']),
      fetchJson: poe1Fetch,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    const two = await refreshPoe2Economy({
      leagueId: poe2Leagues[0].id,
      outputPath: poe2Output,
      fetchJson: poe2Fetch,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    const poe1Bytes = await readFile(poe1Output, 'utf8');
    const poe2Bytes = await readFile(poe2Output, 'utf8');
    const poe1Snapshot = JSON.parse(poe1Bytes);
    const poe2Snapshot = JSON.parse(poe2Bytes);

    assert.equal(one.snapshot.source, 'https://poe.ninja/poe1/economy');
    assert.equal(two.snapshot.source, 'https://poe.ninja/poe2/economy');
    assert.equal(poe1Snapshot.league.id, 'Keepers');
    assert.equal(poe2Snapshot.league.id, 'POE2-TEST');
    assert.deepEqual(Object.keys(poe1Snapshot.tiers), ['currency', 'fragment', 'divination', 'uniqueBase']);
    assert.deepEqual(Object.keys(poe2Snapshot.tiers), ['currency']);
    assert.match(poe2Calls[1], /type=Currency/);

    await assert.rejects(refreshPoe2Economy({
      leagueId: poe2Leagues[0].id,
      outputPath: poe2Output,
      fetchJson: async () => { throw new Error('PoE 2 API offline'); },
    }), /PoE 2 API offline/);
    assert.equal(await readFile(poe1Output, 'utf8'), poe1Bytes);
    assert.equal(await readFile(poe2Output, 'utf8'), poe2Bytes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test('both market fetchers retry transient failures and preserve validators and ETags', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-market-retries-'));
  try {
    for (const [game, factory, leagues] of [
      ['poe1', createPoe1Fetcher, poe1Leagues],
      ['poe2', createPoe2Fetcher, poe2Leagues],
    ]) {
      const requests = [];
      const delays = [];
      const fetchJson = factory({
        cacheDirectory: join(directory, game),
        retryOptions: { sleep: async ms => delays.push(ms), random: () => 0 },
        fetchImpl: async (url, options) => {
          assert.equal(url, `https://poe.ninja/${game}/api/economy/leagues`);
          requests.push(options.headers['if-none-match']);
          switch (requests.length) {
            case 1: return new Response(null, { status: 503 });
            case 2: return new Response(JSON.stringify(leagues), { headers: { etag: '"retry"' } });
            case 3: return new Response(null, { status: 429, headers: { 'Retry-After': '1' } });
            case 4: return new Response(null, { status: 304 });
            default: return new Response(null, { status: 404 });
          }
        },
      });
      assert.deepEqual(await fetchJson('/leagues'), leagues);
      assert.deepEqual(await fetchJson('/leagues'), leagues);
      assert.deepEqual(requests, [undefined, undefined, '"retry"', '"retry"']);
      assert.equal(delays.length, 2);
      assert.ok(delays[1] >= 1000, 'Retry-After is respected');
      await assert.rejects(fetchJson('/leagues'), /HTTP 404/);
      assert.equal(requests.length, 5, 'permanent error is never retried');
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
