import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ECONOMY, ECONOMY_TIERS } from './economy.ts';
import raw from '../../generated/poe1/economy.json';
import knownBaseTypesRegistry from '../data/known-base-types.json';

const overrides = parse(
  readFileSync(
    new URL('../../presets/poe1/filter/global-presets.yaml', import.meta.url),
    'utf8',
  ),
) as { tiers?: Record<string, Record<string, number>> };

const CATEGORIES = ['currency', 'fragment', 'divination', 'uniqueBase'];

const knownBaseTypes = new Set(knownBaseTypesRegistry.names);

describe('economy overrides', () => {
  it('only names known base types in a known category', () => {
    const problems: string[] = [];
    for (const [category, values] of Object.entries(overrides.tiers ?? {})) {
      const tiers = (raw.tiers as Record<string, Record<string, number>>)[
        category
      ];
      if (!tiers) {
        problems.push(`unknown category "${category}"`);
        continue;
      }
      for (const [name, tier] of Object.entries(values ?? {})) {
        // An override is authored data: it may seed a tier for an item the
        // snapshot stopped listing, but never a name the game does not know.
        if (!knownBaseTypes.has(name)) {
          problems.push(`${category}: "${name}" is not a known base type`);
        }
        if (![1, 2, 3].includes(tier)) {
          problems.push(`${category}: ${name} has tier ${tier}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('keeps tier keys sorted so the preset hash is stable', () => {
    for (const category of CATEGORIES) {
      const keys = Object.keys(
        ECONOMY_TIERS[category as keyof typeof ECONOMY_TIERS],
      );
      expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('is compiled into the preset data', () => {
    for (const category of CATEGORIES) {
      expect(Object.keys(ECONOMY_TIERS[category as keyof typeof ECONOMY_TIERS])
        .length).toBeGreaterThan(0);
    }

    const expected = structuredClone(raw.tiers) as Record<
      string,
      Record<string, number>
    >;
    for (const [category, values] of Object.entries(overrides.tiers ?? {})) {
      for (const [name, tier] of Object.entries(values ?? {})) {
        expected[category]![name] = tier;
      }
    }

    expect(ECONOMY_TIERS).toEqual(expected);
    expect(ECONOMY.league).toEqual(raw.league);
  });
});
