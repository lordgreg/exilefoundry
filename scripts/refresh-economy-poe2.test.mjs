import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { atomicWrite, buildSnapshot, cachePath, createCachedFetcher, POE2_EXCHANGE_TYPES, refresh, validateOverview } from './refresh-economy-poe2.mjs';

const fixture = {
  core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
  items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'chaos', name: 'Chaos Orb' }],
  lines: [{ id: 'divine', primaryValue: 1 }, { id: 'chaos', primaryValue: 0.2 }],
};
const ritualFixture = {
  core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
  items: [{ id: 'omen-of-abyssal-echoes', name: 'Omen of Abyssal Echoes' }],
  lines: [{ id: 'omen-of-abyssal-echoes', primaryValue: 2.99 }],
};
const extraFixtures = {
  Ritual: ritualFixture,
  Abyss: {
    core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
    items: [{ id: 'tecrods-gaze', name: "Tecrod's Gaze" }],
    lines: [{ id: 'tecrods-gaze', primaryValue: 36.02 }],
  },
  Breach: {
    core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
    items: [{ id: 'refined-necrotic-catalyst', name: 'Refined Necrotic Catalyst' }],
    lines: [{ id: 'refined-necrotic-catalyst', primaryValue: 2.8 }],
  },
  Delirium: {
    core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
    items: [{ id: 'potent-liquid-ferocity', name: 'Potent Liquid Ferocity' }],
    lines: [{ id: 'potent-liquid-ferocity', primaryValue: 4.18 }],
  },
  Expedition: {
    core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 10 } },
    items: [{ id: 'perfect-flux', name: 'Perfect Flux' }],
    lines: [{ id: 'perfect-flux', primaryValue: 28.56 }],
  },
};
const fixtureFor = (path, currency = fixture) => {
  const type = new URL(path, 'https://poe.ninja').searchParams.get('type');
  if (!type || type === 'Currency') return currency;
  return extraFixtures[type] ?? fixture;
};
await mkdir('.cache', { recursive: true });
const leagues = [{ id: 'Forbidden Rites', name: 'Forbidden Rites' }, { id: 'Runes of Aldur', name: 'Runes of Aldur' }];

test('normalizes valuations in explicitly reported primary-currency units', () => {
  assert.equal(validateOverview(fixture).values.get('Chaos Orb'), 0.2);
  const snapshot = buildSnapshot(
    leagues[0], fixture, '2026-01-01T00:00:00Z', null, extraFixtures,
  );
  assert.equal(snapshot.tiers.currency['Chaos Orb'], 2);
  assert.equal(snapshot.tiers.ritual['Omen of Abyssal Echoes'], 1);
  assert.equal(snapshot.tiers.abyss["Tecrod's Gaze"], 1);
  assert.equal(snapshot.tiers.breach['Refined Necrotic Catalyst'], 1);
  assert.equal(snapshot.tiers.delirium['Potent Liquid Ferocity'], 1);
  assert.equal(snapshot.tiers.expedition['Perfect Flux'], 1);
  assert.equal(snapshot.coverage.ritual, 'exchange/current/overview?type=Ritual');
  assert.equal(snapshot.coverage.expedition, 'exchange/current/overview?type=Expedition');
});

test('rejects duplicate, invalid, partial, and mismatched source data', () => {
  const cases = [
    { ...fixture, items: [...fixture.items, fixture.items[0]] },
    { ...fixture, items: [{ ...fixture.items[0], name: 7 }, fixture.items[1]] },
    { ...fixture, lines: [{ ...fixture.lines[0] }, { ...fixture.lines[0] }] },
    { ...fixture, lines: [{ id: 'divine', primaryValue: 1 }, { id: 'chaos', primaryValue: Infinity }] },
    { ...fixture, lines: [fixture.lines[0]] },
    { ...fixture, core: { ...fixture.core, rates: {} } },
  ];
  for (const payload of cases) assert.throws(() => validateOverview(payload));
});

test('explicit override finds exact ID by membership, never registry order', async () => {
  await assert.rejects(refresh({ leagueId: 'forbidden-rites', outputPath: '/does/not/matter', fetchJson: async () => leagues }), /Override PoE 2 league not returned/);
  await assert.rejects(refresh({
    leagueId: 'Forbidden Rites',
    outputPath: '/does/not/matter',
    fetchJson: async () => [...leagues, { id: 4, name: 'Invalid' }],
  }), /Invalid PoE 2 league registry/);
  await assert.rejects(refresh({
    leagueId: 'Forbidden Rites',
    outputPath: '/does/not/matter',
    fetchJson: async () => [...leagues, leagues[0]],
  }), /Invalid PoE 2 league registry/);
  const calls = [];
  const response = async (path) => {
    calls.push(path);
    if (path === '/leagues') return leagues;
    return fixtureFor(path);
  };
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  try {
    const outputPath = join(directory, 'economy.json');
    const result = await refresh({ leagueId: 'Forbidden Rites', outputPath, fetchJson: response, fetchedAt: '2026-01-01T00:00:00Z' });
    assert.equal(result.changed, true);
    assert.equal(result.snapshot.league.id, 'Forbidden Rites');
    assert.match(calls[1], /league=Forbidden%20Rites/);
    assert.deepEqual(
      calls.slice(1).map((path) => new URL(path, 'https://poe.ninja').searchParams.get('type')),
      POE2_EXCHANGE_TYPES,
    );
    assert.equal(result.snapshot.tiers.ritual['Omen of Abyssal Echoes'], 1);
    assert.equal(result.snapshot.tiers.expedition['Perfect Flux'], 1);
    const original = await readFile(outputPath);
    const originalMtime = (await stat(outputPath)).mtimeMs;
    const repeat = await refresh({ leagueId: 'Forbidden Rites', outputPath, fetchJson: response, fetchedAt: '2026-01-02T00:00:00Z' });
    assert.equal(repeat.changed, false);
    assert.deepEqual(await readFile(outputPath), original);
    assert.equal((await stat(outputPath)).mtimeMs, originalMtime);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('automatically follows committed league config through a league transition', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const leagueConfigPath = join(directory, 'league.yaml');
  const outputPath = join(directory, 'economy.json');
  const configure = slug => writeFile(leagueConfigPath, `schemaVersion: 1\ngame: poe2\nleague: ${slug}\n`);
  const registry = [
    { id: 'Standard', name: 'Standard' },
    { id: 'Hardcore Forbidden Rites', name: 'Hardcore Forbidden Rites' },
    { id: 'Forbidden Rites', name: 'Forbidden Rites' },
    { id: 'new-league-id', name: 'Conquerors of Wraeclast' },
  ];
  const calls = [];
  const fetchJson = async path => {
    calls.push(path);
    if (path === '/leagues') return registry;
    return fixtureFor(path);
  };
  try {
    await configure('forbidden-rites');
    const first = await refresh({ leagueConfigPath, outputPath, fetchJson });
    assert.equal(first.snapshot.league.id, 'Forbidden Rites');
    assert.match(calls.at(-1), /league=Forbidden%20Rites/);
    await configure('conquerors-of-wraeclast');
    const next = await refresh({ leagueId: '', leagueConfigPath, outputPath, fetchJson });
    assert.equal(next.changed, true);
    assert.deepEqual(next.snapshot.league, registry[3]);
    assert.match(calls.at(-1), /league=new-league-id/);
    assert.equal((await refresh({ leagueConfigPath, outputPath, fetchJson })).changed, false);
    // The override is exact and takes precedence even if config cannot be read.
    const manual = await refresh({ leagueId: 'Forbidden Rites', leagueConfigPath: join(directory, 'missing.yaml'), outputPath, fetchJson });
    assert.equal(manual.snapshot.league.id, 'Forbidden Rites');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('missing or ambiguous default league and invalid config preserve last good bytes', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const leagueConfigPath = join(directory, 'league.yaml');
  const outputPath = join(directory, 'economy.json');
  const previous = JSON.stringify(buildSnapshot(leagues[0], fixture, '2026-01-01T00:00:00Z'));
  try {
    await writeFile(outputPath, previous);
    await writeFile(leagueConfigPath, 'schemaVersion: 1\ngame: poe2\nleague: conquerors-of-wraeclast\n');
    for (const [registry, count] of [
      [leagues, 0],
      [[{ id: 'first', name: 'Conquerors of Wraeclast' }, { id: 'second', name: 'Conquerors-of-Wraeclast' }], 2],
    ]) {
      const fetchJson = async path => {
        assert.equal(path, '/leagues'); // Never use the wrong market endpoint.
        return registry;
      };
      await assert.rejects(refresh({ leagueConfigPath, outputPath, fetchJson }), new RegExp(`found ${count}`));
      assert.equal(await readFile(outputPath, 'utf8'), previous);
    }
    await writeFile(leagueConfigPath, 'schemaVersion: 1\ngame: poe1\nleague: conquerors-of-wraeclast\n');
    await assert.rejects(refresh({ leagueConfigPath, outputPath, fetchJson: async () => leagues }), /Invalid PoE 2 league configuration/);
    assert.equal(await readFile(outputPath, 'utf8'), previous);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('source failure and invalid payload preserve the last-good bytes', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const outputPath = join(directory, 'economy.json');
  const good = `${JSON.stringify(buildSnapshot(leagues[0], fixture, '2026-01-01T00:00:00Z'))}\n`;
  try {
    await writeFile(outputPath, good);
    for (const badResponse of [async () => { throw new Error('offline'); }, async (path) => path === '/leagues' ? leagues : { ...fixture, lines: [] }]) {
      await assert.rejects(refresh({ leagueId: leagues[0].id, outputPath, fetchJson: badResponse }));
      assert.equal(await readFile(outputPath, 'utf8'), good);
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('invalid prior is retained on failed refresh and replaced only after valid source data', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const outputPath = join(directory, 'economy.json');
  try {
    await writeFile(outputPath, '{invalid prior');
    await assert.rejects(refresh({ leagueId: leagues[0].id, outputPath, fetchJson: async () => { throw Error('failed'); } }));
    assert.equal(await readFile(outputPath, 'utf8'), '{invalid prior');
    await refresh({ leagueId: leagues[0].id, outputPath, fetchJson: async (path) => path === '/leagues' ? leagues : fixture });
    assert.deepEqual(JSON.parse(await readFile(outputPath, 'utf8')).league, { id: leagues[0].id, name: leagues[0].name });
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('atomic write cleanup removes only its owned temporary file', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const targetDirectory = join(directory, 'target');
  try {
    await writeFile(join(directory, 'occupied'), 'sentinel');
    await mkdir(targetDirectory);
    await assert.rejects(atomicWrite(targetDirectory, 'will fail'));
    assert.deepEqual((await readdir(directory)).sort(), ['occupied', 'target']);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('ETag cache replays only the exact endpoint body after a valid 304', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const endpoint = '/exchange/current/overview?league=Forbidden%20Rites&type=Currency';
  const requests = [];
  let call = 0;
  const fetchImpl = async (_url, options) => {
    requests.push(options.headers['if-none-match'] ?? null);
    call += 1;
    if (call === 1) return new Response(JSON.stringify(fixture), { status: 200, headers: { etag: '"fixture-v1"' } });
    return new Response(null, { status: 304 });
  };
  try {
    const fetchJson = createCachedFetcher({ cacheDirectory: directory, fetchImpl });
    assert.deepEqual(await fetchJson(endpoint), fixture);
    assert.deepEqual(await fetchJson(endpoint), fixture);
    assert.deepEqual(requests, [null, '"fixture-v1"']);
    assert.equal((await readFile(cachePath(directory, endpoint), 'utf8')).includes(endpoint), true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('corrupt cache is ignored and cannot authorize a 304 replay', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-economy-'));
  const endpoint = '/leagues';
  try {
    await writeFile(cachePath(directory, endpoint), JSON.stringify({ endpoint, etag: '"bad"', body: [{ id: 8, name: null }] }));
    let conditional = false;
    const fetchJson = createCachedFetcher({
      cacheDirectory: directory,
      fetchImpl: async (_url, options) => {
        conditional = Boolean(options.headers['if-none-match']);
        return new Response(null, { status: 304 });
      },
    });
    await assert.rejects(fetchJson(endpoint), /304 without a valid matching cache/);
    assert.equal(conditional, false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('reports prices and tier changes separately, without changing unchanged snapshot bytes', async () => {
  const directory = await mkdtemp(join(process.cwd(), '.cache/poe2-market-report-'));
  const outputPath = join(directory, 'economy.json');
  const { createMarketReport, writeMarketReport } = await import('./economy-report.mjs');
  async function run(payload, { cache = false, fail = false, fetchedAt = '2026-01-02T00:00:00Z' } = {}) {
    const report = createMarketReport('poe2');
    const fetchJson = createCachedFetcher({
      cacheDirectory: directory, report,
      fetchImpl: async (url) => {
        if (url.endsWith('/leagues')) return new Response(JSON.stringify(leagues), { status: 200, headers: { etag: '"league"' } });
        if (fail) return new Response(null, { status: 503 });
        if (cache) return new Response(null, { status: 304 });
        const body = fixtureFor(url, payload);
        return new Response(JSON.stringify(body), { status: 200, headers: { etag: '"prices"' } });
      },
    });
    const options = { leagueId: leagues[0].id, outputPath, fetchJson, report, fetchedAt };
    if (fail) {
      await assert.rejects(refresh(options), /HTTP 503/);
      return report;
    }
    return (await refresh(options)).report;
  }
  try {
    const initial = await run(fixture);
    assert.deepEqual(initial.league, leagues[0]);
    assert.equal(initial.pricesRetrieved, 7);
    assert.equal(initial.changedPrices, null);
    assert.equal(initial.changedTiers, null);
    assert.equal(initial.snapshotDisposition, 'updated');
    const bytes = await readFile(outputPath);
    const repriced = structuredClone(fixture);
    repriced.lines[1].primaryValue = 0.3;
    const changed = await run(repriced, { fetchedAt: '2026-01-03T00:00:00Z' });
    assert.equal(changed.changedPrices, 1);
    assert.equal(changed.changedTiers, 0);
    assert.equal(changed.snapshotDisposition, 'retained');
    assert.deepEqual(await readFile(outputPath), bytes);
    const cached = await run(repriced, { cache: true });
    assert.equal(cached.freshness, 'mixed');
    assert.equal(cached.changedPrices, 0);
    assert.equal(cached.changedTiers, 0);
    assert.equal(cached.requests.at(-1).status, 'revalidated');
    repriced.lines[1].primaryValue = 0.01;
    const tierChanged = await run(repriced, { fetchedAt: '2026-01-04T00:00:00Z' });
    assert.equal(tierChanged.changedPrices, 1);
    assert.equal(tierChanged.changedTiers, 1);
    assert.equal(tierChanged.snapshotDisposition, 'updated');
    const newBytes = await readFile(outputPath);
    assert.notDeepEqual(newBytes, bytes);
    const failed = await run(repriced, { fail: true });
    assert.equal(failed.freshness, 'failed');
    assert.equal(failed.pricesRetrieved, null);
    assert.equal(failed.changedTiers, null);
    assert.equal(failed.snapshotDisposition, 'retained-on-failure');
    assert.equal(failed.snapshotFetchedAt, tierChanged.snapshotFetchedAt);
    assert.deepEqual(await readFile(outputPath), newBytes);
    const reportPath = join(directory, 'report.json');
    await writeMarketReport(failed, reportPath);
    assert.deepEqual(JSON.parse(await readFile(reportPath, 'utf8')), failed);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
