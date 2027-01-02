import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { refreshPoe1Economy } from './economy-poe1.mjs';
import { refresh as refreshPoe2Economy } from './refresh-economy-poe2.mjs';

const poe1Leagues = [{ id: 'Keepers', name: 'Keepers' }];
const poe1Responses = [
  poe1Leagues,
  {
    core: { primary: 'chaos' },
    items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'chaos', name: 'Chaos Orb' }],
    lines: [{ id: 'divine', primaryValue: 200 }, { id: 'chaos', primaryValue: 1 }],
  },
  {
    core: { primary: 'chaos' },
    items: [{ id: 'simulacrum', name: 'Simulacrum' }],
    lines: [{ id: 'simulacrum', primaryValue: 150 }],
  },
  {
    core: { primary: 'chaos' },
    items: [{ id: 'card-1', name: 'The Doctor' }],
    lines: [{ id: 'card-1', primaryValue: 2 }],
  },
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
const poe2Extras = {
  Ritual: {
    core: { primary: 'divine', rates: { divine: 1 } },
    items: [{ id: 'omen-of-abyssal-echoes', name: 'Omen of Abyssal Echoes' }],
    lines: [{ id: 'omen-of-abyssal-echoes', primaryValue: 2.99 }],
  },
  Abyss: {
    core: { primary: 'divine', rates: { divine: 1 } },
    items: [{ id: 'tecrods-gaze', name: "Tecrod's Gaze" }],
    lines: [{ id: 'tecrods-gaze', primaryValue: 36.02 }],
  },
  Breach: {
    core: { primary: 'divine', rates: { divine: 1 } },
    items: [{ id: 'refined-necrotic-catalyst', name: 'Refined Necrotic Catalyst' }],
    lines: [{ id: 'refined-necrotic-catalyst', primaryValue: 2.8 }],
  },
  Delirium: {
    core: { primary: 'divine', rates: { divine: 1 } },
    items: [{ id: 'potent-liquid-ferocity', name: 'Potent Liquid Ferocity' }],
    lines: [{ id: 'potent-liquid-ferocity', primaryValue: 4.18 }],
  },
  Expedition: {
    core: { primary: 'divine', rates: { divine: 1 } },
    items: [{ id: 'perfect-flux', name: 'Perfect Flux' }],
    lines: [{ id: 'perfect-flux', primaryValue: 28.56 }],
  },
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
    if (endpoint === '/leagues') return poe2Leagues;
    const type = new URL(endpoint, 'https://poe.ninja').searchParams.get('type');
    return type === 'Currency' ? poe2Overview : poe2Extras[type];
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
    assert.deepEqual(Object.keys(poe2Snapshot.tiers), [
      'currency', 'ritual', 'abyss', 'breach', 'delirium', 'expedition',
    ]);
    assert.match(poe2Calls[1], /type=Currency/);
    assert.match(poe2Calls[2], /type=Ritual/);
    assert.equal(poe2Snapshot.tiers.ritual['Omen of Abyssal Echoes'], 1);
    assert.equal(poe2Snapshot.tiers.abyss["Tecrod's Gaze"], 1);
    assert.equal(poe2Snapshot.tiers.expedition['Perfect Flux'], 1);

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
