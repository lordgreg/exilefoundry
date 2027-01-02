import { describe, expect, it } from 'vitest';
import {
  POE2_ECONOMY,
  POE2_ECONOMY_STALE_MS,
  parsePoe2Economy,
  poe2EconomyFreshness,
  type Poe2EconomySnapshot,
} from './economy.ts';

const fetchedAt = '2026-12-01T23:50:02.599Z';
const snapshot: Poe2EconomySnapshot = {
  schemaVersion: 1,
  league: { id: 'Forbidden Rites', name: 'Forbidden Rites' },
  fetchedAt,
  source: 'https://poe.ninja/poe2/economy',
  coverage: {
    currency: 'exchange/current/overview',
    ritual: 'exchange/current/overview?type=Ritual',
    abyss: 'exchange/current/overview?type=Abyss',
    breach: 'exchange/current/overview?type=Breach',
    delirium: 'exchange/current/overview?type=Delirium',
    expedition: 'exchange/current/overview?type=Expedition',
    primaryCurrency: 'divine',
  },
  tiers: {
    currency: { 'Divine Orb': 1, 'Exalted Orb': 3 },
    ritual: { 'Omen of Abyssal Echoes': 1 },
    abyss: { "Tecrod's Gaze": 1 },
    breach: { 'Refined Necrotic Catalyst': 1 },
    delirium: { 'Potent Liquid Ferocity': 1 },
    expedition: { 'Perfect Flux': 1 },
  },
};

describe('PoE 2 economy artifact', () => {
  it('parses the committed currency and category snapshot', () => {
    // The league rotates; the artifact must stay parseable across a rotation.
    expect(POE2_ECONOMY?.league.name.length).toBeGreaterThan(0);
    expect(Object.keys(POE2_ECONOMY?.tiers.currency ?? {})).toContain('Divine Orb');
    expect(Object.keys(POE2_ECONOMY?.tiers.ritual ?? {})).toContain(
      'Omen of Abyssal Echoes',
    );
    expect(Object.keys(POE2_ECONOMY?.tiers.expedition ?? {})).toContain('Perfect Flux');
    expect(parsePoe2Economy(snapshot)).toEqual(snapshot);
  });

  it('rejects malformed valuations instead of treating them as free items', () => {
    expect(
      parsePoe2Economy({ ...snapshot, tiers: { currency: {} } }),
    ).toBeNull();
    expect(
      parsePoe2Economy({
        ...snapshot,
        tiers: { currency: { 'Divine Orb': Number.NaN } },
      }),
    ).toBeNull();
    expect(
      parsePoe2Economy({
        ...snapshot,
        tiers: { currency: { 'Divine Orb': -1 } },
      }),
    ).toBeNull();
    expect(parsePoe2Economy({ ...snapshot, fetchedAt: 'not-a-date' })).toBeNull();
    expect(parsePoe2Economy({ ...snapshot, source: 'not a url' })).toBeNull();
    expect(parsePoe2Economy({ ...snapshot, league: { id: '', name: 'x' } })).toBeNull();
    expect(
      parsePoe2Economy({
        ...snapshot,
        tiers: { ...snapshot.tiers, ritual: { 'Omen of Abyssal Echoes': Number.NaN } },
      }),
    ).toBeNull();
    expect(
      parsePoe2Economy({
        ...snapshot,
        tiers: { ...snapshot.tiers, expedition: { 'Perfect Flux': -1 } },
      }),
    ).toBeNull();
  });

  it('reports the league and age, and marks a two-day-old snapshot as stale', () => {
    const fetched = Date.parse(fetchedAt);
    const fresh = poe2EconomyFreshness(snapshot, fetched + 60 * 60 * 1000);
    expect(fresh).toMatchObject({ stale: false, league: 'Forbidden Rites' });
    expect(fresh.ageLabel).toBe('1 hour ago');
    expect(fresh.notice).toContain(
      'Currency, Ritual, Abyss, Breach, Delirium and Expedition tiers from poe.ninja',
    );
    expect(fresh.notice).toContain(
      'Currency, Omens, Abyss, Breach, Delirium and Expedition only',
    );

    const stale = poe2EconomyFreshness(
      snapshot,
      fetched + POE2_ECONOMY_STALE_MS + 1,
    );
    expect(stale.stale).toBe(true);
    expect(stale.notice.startsWith('Stale snapshot.')).toBe(true);
  });
});
