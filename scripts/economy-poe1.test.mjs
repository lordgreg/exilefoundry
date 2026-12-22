import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import {
  POE1_ECONOMY_OUTPUT,
  cachePath,
  calculatePoe1Tiers,
  createCachedFetcher,
  currencyTier,
  refreshPoe1Economy,
  uniqueBaseTier,
} from './economy-poe1.mjs';

const leagues = [{ id: 'Keepers', name: 'Keepers' }];
const knownNames = new Set([
  'Divine Orb', 'Chaos Orb', 'High Currency', 'Low Currency',
  'Simulacrum', 'The Doctor', 'Leather Belt', 'Heavy Belt',
  'Iron Ring', 'Iron Hat', 'Small Life Flask',
]);
const chaosCore = { primary: 'chaos' };
const responses = [
  leagues,
  {
    core: chaosCore,
    items: [
      { id: 'divine', name: 'Divine Orb' },
      { id: 'chaos', name: 'Chaos Orb' },
      { id: 'high', name: 'High Currency' },
      { id: 'low', name: 'Low Currency' },
      { id: 'unknown', name: 'Unregistered Currency' },
    ],
    lines: [
      { id: 'divine', primaryValue: 200 },
      { id: 'chaos', primaryValue: 1 },
      { id: 'high', primaryValue: 250 },
      { id: 'low', primaryValue: 4 },
      { id: 'unknown', primaryValue: 5000 },
    ],
  },
  {
    core: chaosCore,
    items: [{ id: 'simulacrum', name: 'Simulacrum' }],
    lines: [{ id: 'simulacrum', primaryValue: 250 }],
  },
  {
    core: chaosCore,
    items: [{ id: 'card-1', name: 'The Doctor' }],
    lines: [{ id: 'card-1', primaryValue: 400 }],
  },
  { lines: [{ baseType: 'Leather Belt', chaosValue: 2100 }] },
  { lines: [{ baseType: 'Heavy Belt', chaosValue: 700 }] },
  { lines: [{ baseType: 'Iron Ring', chaosValue: 25 }] },
  { lines: [{ baseType: 'Iron Hat', chaosValue: 30 }] },
  { lines: [{ baseType: 'Small Life Flask', chaosValue: 15 }] },
];

function fakeFetcher(payloads = responses) {
  const calls = [];
  return {
    calls,
    fetchJson: async (endpoint) => {
      calls.push(endpoint);
      const response = payloads[calls.length - 1];
      if (response instanceof Error) throw response;
      if (response === undefined) throw new Error(`Unexpected request: ${endpoint}`);
      return response;
    },
  };
}

test('calculates currency and unique tiers at the configured value boundaries', () => {
  assert.equal(currencyTier(200, 200), 1);
  assert.equal(currencyTier(10, 200), 2);
  assert.equal(currencyTier(9.99, 200), 3);
  assert.equal(uniqueBaseTier(2000, 200), 1);
  assert.equal(uniqueBaseTier(400, 200), 2);
  assert.equal(uniqueBaseTier(399.99, 200), 3);
  assert.throws(() => currencyTier(Number.NaN, 200), /Invalid economy value/);
  assert.throws(() => uniqueBaseTier(1, 0), /Invalid unique value/);
});

test('builds sorted tiers, keeps curated currency floors, and ignores unknown names', () => {
  const result = calculatePoe1Tiers({
    currency: responses[1],
    fragments: responses[2],
    divination: responses[3],
    uniqueGroups: responses.slice(4),
    knownNames,
  });
  assert.equal(result.divineChaos, 200);
  const currencyNames = Object.keys(result.tiers.currency);
  assert.ok(currencyNames.every((name, index) =>
    index === 0 || currencyNames[index - 1].localeCompare(name) <= 0));
  assert.equal(result.tiers.currency['Chaos Orb'], 2);
  assert.equal(result.tiers.currency['Divine Orb'], 1);
  assert.equal(result.tiers.currency['High Currency'], 1);
  assert.equal(result.tiers.currency['Low Currency'], 3);
  assert.equal(result.tiers.currency['Orb of Alchemy'], 2);
  assert.deepEqual(result.tiers.fragment, { Simulacrum: 1 });
  assert.deepEqual(result.tiers.divination, { 'The Doctor': 1 });
  assert.deepEqual(result.tiers.uniqueBase, {
    'Heavy Belt': 2,
    'Iron Hat': 3,
    'Iron Ring': 3,
    'Leather Belt': 1,
    'Small Life Flask': 3,
  });
  assert.equal(Object.hasOwn(result.tiers.currency, 'Unregistered Currency'), false);
});

test('serially fetches documented PoE 1 endpoints and writes a validated snapshot', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-economy-'));
  const { calls, fetchJson } = fakeFetcher();
  let concurrent = 0;
  let maximumConcurrent = 0;
  const serialFetch = async (endpoint) => {
    concurrent += 1;
    maximumConcurrent = Math.max(maximumConcurrent, concurrent);
    await Promise.resolve();
    concurrent -= 1;
    return fetchJson(endpoint);
  };
  const outputPath = join(directory, 'economy.json');
  try {
    const result = await refreshPoe1Economy({
      outputPath,
      knownNames,
      fetchJson: serialFetch,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    assert.equal(result.changed, true);
    assert.equal(result.snapshot.source, 'https://poe.ninja/poe1/economy');
    assert.equal(result.snapshot.league.id, 'Keepers');
    assert.equal(maximumConcurrent, 1);
    assert.equal(calls.length, 9);
    assert.match(calls[1], /^\/exchange\/current\/overview\?league=Keepers&type=Currency$/);
    assert.equal(await readFile(outputPath, 'utf8'), `${JSON.stringify(result.snapshot, null, 2)}\n`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('source and invalid valuation failures preserve the exact last valid snapshot bytes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-last-good-'));
  const outputPath = join(directory, 'economy.json');
  try {
    const initial = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher().fetchJson,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    assert.equal(initial.changed, true);
    const lastGoodBytes = await readFile(outputPath);

    const sourceFailure = fakeFetcher([...responses.slice(0, 4), new Error('offline')]);
    await assert.rejects(refreshPoe1Economy({
      outputPath, knownNames, fetchJson: sourceFailure.fetchJson,
    }), /offline/);
    assert.deepEqual(await readFile(outputPath), lastGoodBytes);

    const invalidPayloads = [...responses];
    invalidPayloads[1] = {
      core: chaosCore,
      items: [{ id: 'divine', name: 'Divine Orb' }],
      lines: [{ id: 'divine', primaryValue: 0 }],
    };
    await assert.rejects(refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher(invalidPayloads).fetchJson,
    }), /Divine Orb anchor/);
    assert.deepEqual(await readFile(outputPath), lastGoodBytes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('empty or malformed economy categories preserve the last valid snapshot', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-incomplete-'));
  const outputPath = join(directory, 'economy.json');
  try {
    await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher().fetchJson,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    const lastGoodBytes = await readFile(outputPath);

    for (const index of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const incomplete = structuredClone(responses);
      incomplete[index] = {
        ...incomplete[index],
        lines: [],
        ...(index === 3 ? { items: [] } : {}),
      };
      await assert.rejects(refreshPoe1Economy({
        outputPath, knownNames, fetchJson: fakeFetcher(incomplete).fetchJson,
      }), /empty|no valuation|Divine Orb/i);
      assert.deepEqual(await readFile(outputPath), lastGoodBytes, `endpoint response ${index}`);
    }

    const invalidPayloads = [
      [1, {
        core: chaosCore,
        items: [
          { id: 'divine', name: 'Divine Orb' },
          { id: 'chaos', name: 'Chaos Orb' },
        ],
        lines: [
          { id: 'divine', primaryValue: 200 },
          { id: 'chaos' },
        ],
      }],
      [2, {
        core: chaosCore,
        items: [{ id: 'simulacrum', name: 'Simulacrum' }],
        lines: [{ id: 'simulacrum', primaryValue: 'not-a-number' }],
      }],
      [3, {
        core: chaosCore,
        items: [{ id: 'card-1', name: 'The Doctor' }],
        lines: [{ id: 'unknown-card', primaryValue: 400 }],
      }],
      ...[4, 5, 6, 7, 8].map((index) => [index, { lines: [{ chaosValue: 100 }] }]),
    ];
    for (const [index, payload] of invalidPayloads) {
      const malformed = structuredClone(responses);
      malformed[index] = payload;
      await assert.rejects(refreshPoe1Economy({
        outputPath, knownNames, fetchJson: fakeFetcher(malformed).fetchJson,
      }), /invalid|incomplete|valuation/i);
      assert.deepEqual(await readFile(outputPath), lastGoodBytes, `malformed endpoint response ${index}`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('refreshes changed source metadata without timestamp-only churn', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-metadata-'));
  const outputPath = join(directory, 'economy.json');
  try {
    const initial = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher().fetchJson,
      fetchedAt: '2026-12-03T00:00:00.000Z',
    });
    const initialBytes = await readFile(outputPath);

    const same = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher().fetchJson,
      fetchedAt: '2026-12-04T00:00:00.000Z',
    });
    assert.equal(same.changed, false);
    assert.equal(same.snapshot.fetchedAt, initial.snapshot.fetchedAt);
    assert.deepEqual(await readFile(outputPath), initialBytes);

    const repriced = structuredClone(responses);
    repriced[1].lines.find((line) => line.id === 'divine').primaryValue = 201;
    const anchorChanged = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher(repriced).fetchJson,
      fetchedAt: '2026-12-05T00:00:00.000Z',
    });
    assert.equal(anchorChanged.changed, true);
    assert.deepEqual(anchorChanged.snapshot.tiers, initial.snapshot.tiers);
    assert.equal(anchorChanged.snapshot.divineChaos, 201);
    assert.equal(anchorChanged.snapshot.fetchedAt, '2026-12-05T00:00:00.000Z');

    const renamedLeague = structuredClone(responses);
    renamedLeague[0][0].name = 'Keepers League Name';
    const nameChanged = await refreshPoe1Economy({
      outputPath, knownNames, fetchJson: fakeFetcher(renamedLeague).fetchJson,
      fetchedAt: '2026-12-06T00:00:00.000Z',
    });
    assert.equal(nameChanged.changed, true);
    assert.deepEqual(nameChanged.snapshot.tiers, initial.snapshot.tiers);
    assert.equal(nameChanged.snapshot.league.name, 'Keepers League Name');
    assert.equal(nameChanged.snapshot.fetchedAt, '2026-12-06T00:00:00.000Z');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('ETag cache only replays validated bodies for the matching endpoint', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-cache-'));
  const endpoint = '/leagues';
  const sentEtags = [];
  let count = 0;
  const fetchJson = createCachedFetcher({
    cacheDirectory: directory,
    fetchImpl: async (_url, options) => {
      sentEtags.push(options.headers['if-none-match'] ?? null);
      count += 1;
      return count === 1
        ? new Response(JSON.stringify(leagues), { status: 200, headers: { etag: '"league-v1"' } })
        : new Response(null, { status: 304 });
    },
  });
  try {
    assert.deepEqual(await fetchJson(endpoint), leagues);
    assert.deepEqual(await fetchJson(endpoint), leagues);
    assert.deepEqual(sentEtags, [null, '"league-v1"']);
    assert.equal((await readFile(cachePath(directory, endpoint), 'utf8')).includes(endpoint), true);

    await writeFile(cachePath(directory, '/exchange/current/overview?league=x&type=Currency'),
      JSON.stringify({
        endpoint: '/exchange/current/overview?league=x&type=Currency',
        etag: '"invalid"',
        body: { lines: null },
      }));
    const invalidCache = createCachedFetcher({
      cacheDirectory: directory,
      fetchImpl: async (_url, options) => {
        assert.equal(options.headers['if-none-match'], undefined);
        return new Response(null, { status: 304 });
      },
    });
    await assert.rejects(
      invalidCache('/exchange/current/overview?league=x&type=Currency'),
      /304 without a valid matching cache entry/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('resolves repository data paths inside the checkout', () => {
  assert.match(POE1_ECONOMY_OUTPUT, /\/src\/generated\/poe1\/economy\.json$/);
  assert.equal(existsSync(resolve(dirname(POE1_ECONOMY_OUTPUT), '../../core/data/known-base-types.json')), true);
});

test('market telemetry distinguishes fresh, revalidated, unavailable and retained-on-failure data', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'exilefoundry-poe1-report-'));
  const outputPath = join(directory, 'economy.json');
  const { createMarketReport } = await import('./economy-report.mjs');
  const initialPayloads = structuredClone(responses);
  const repriced = structuredClone(initialPayloads);
  repriced[1].lines.find(line => line.id === 'low').primaryValue = 5;
  async function run(payloads, { revalidate = false, fail = false, fetchedAt = '2026-12-03T00:00:00.000Z' } = {}) {
    const report = createMarketReport('poe1');
    let index = 0;
    const fetchJson = createCachedFetcher({
      cacheDirectory: directory,
      report,
      fetchImpl: async () => {
        const body = payloads[index++];
        if (fail && index === 4) return new Response(null, { status: 503 });
        return revalidate ? new Response(null, { status: 304 })
          : new Response(JSON.stringify(body), { status: 200, headers: { etag: `"fixture-${index}"` } });
      },
    });
    const options = { outputPath, knownNames, fetchJson, report, fetchedAt };
    if (fail) {
      await assert.rejects(refreshPoe1Economy(options), /HTTP 503/);
      return report;
    }
    return (await refreshPoe1Economy(options)).report;
  }
  try {
    const initial = await run(initialPayloads);
    assert.equal(initial.league.id, 'Keepers');
    assert.equal(initial.pricesRetrieved, 12);
    assert.equal(initial.changedPrices, null);
    assert.equal(initial.changedTiers, null);
    assert.equal(initial.freshness, 'fresh');
    assert.equal(initial.snapshotDisposition, 'updated');
    const bytes = await readFile(outputPath);

    const changed = await run(repriced, { fetchedAt: '2026-12-04T00:00:00.000Z' });
    assert.equal(changed.changedPrices, 1);
    assert.equal(changed.changedTiers, 0);
    assert.equal(changed.snapshotDisposition, 'retained');
    assert.equal(changed.snapshotFetchedAt, initial.snapshotFetchedAt);
    assert.deepEqual(await readFile(outputPath), bytes);

    const cached = await run(repriced, { revalidate: true });
    assert.equal(cached.changedPrices, 0);
    assert.equal(cached.changedTiers, 0);
    assert.equal(cached.freshness, 'revalidated');
    assert.equal(cached.pricesRetrieved, 12);
    assert.ok(cached.requests.every(request => request.cacheStoredAt && request.checkedAt));

    const failed = await run(repriced, { fail: true });
    assert.equal(failed.league.name, 'Keepers');
    assert.equal(failed.pricesRetrieved, null);
    assert.equal(failed.changedPrices, null);
    assert.equal(failed.changedTiers, null);
    assert.equal(failed.freshness, 'failed');
    assert.equal(failed.snapshotDisposition, 'retained-on-failure');
    assert.equal(failed.requests.at(-1).status, 'failed');
    assert.match(failed.error, /HTTP 503/);
    assert.deepEqual(await readFile(outputPath), bytes);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
