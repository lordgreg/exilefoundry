import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createPoe2FixtureProvider, serializePoe2Coverage } from './index';
import type { Poe2Fixture, Poe2SyntheticInventory } from './types';

const fixture = JSON.parse(readFileSync(
  new URL('./__fixtures__/synthetic-assets.json', import.meta.url),
  'utf8',
)) as Poe2Fixture;
const inventory = JSON.parse(readFileSync(
  new URL('./__fixtures__/synthetic-inventory.json', import.meta.url),
  'utf8',
)) as Poe2SyntheticInventory;

describe('PoE 2 fixture provider', () => {
  it('imports synthetic records through a separate canonical inventory and reports anchored coverage', () => {
    const provider = createPoe2FixtureProvider(fixture);
    const result = provider.load();

    expect(provider.id).toBe('synthetic-poe2-fixture');
    expect(result.assets.map(({ game, id, name, provenance }) => [
      game, id, name, provenance.source, provenance.sourceVersion, provenance.license,
    ])).toEqual([
      ['poe2', 'fixture-gem-glyph', 'Synthetic Gem', 'synthetic-poe2-fixture', 'fixture-v1', 'unset'],
      ['poe2', 'fixture-map-texture', 'Synthetic Map', 'synthetic-poe2-fixture', 'fixture-v1', 'unset'],
    ]);
    expect(result.coverage).toEqual({
      inventoryVersion: 1,
      fixtureVersion: 1,
      expected: ['fixture-gem-glyph', 'fixture-map-texture'],
      present: ['fixture-gem-glyph', 'fixture-map-texture'],
      missing: [],
    });
    expect(provider.load()).toEqual(result);
    expect(serializePoe2Coverage(result)).toBe(`{
  "inventoryVersion": 1,
  "fixtureVersion": 1,
  "expected": [
    "fixture-gem-glyph",
    "fixture-map-texture"
  ],
  "present": [
    "fixture-gem-glyph",
    "fixture-map-texture"
  ],
  "missing": []
}
`);
  });

  it('reports absent fixture entries against the independent expected-ID inventory', () => {
    const incompleteFixture: Poe2Fixture = {
      ...fixture,
      records: fixture.records.filter(({ id }) => id !== 'synthetic-map'),
    };
    const result = createPoe2FixtureProvider(incompleteFixture).load();

    expect(result.coverage).toEqual({
      inventoryVersion: 1,
      fixtureVersion: 1,
      expected: ['fixture-gem-glyph', 'fixture-map-texture'],
      present: ['fixture-gem-glyph'],
      missing: ['fixture-map-texture'],
    });
  });

  it('does not resolve fixture identifiers through PoE 1', () => {
    const { assets } = createPoe2FixtureProvider(fixture).load();
    expect(assets.every(({ game }) => game === 'poe2')).toBe(true);
    expect(assets.some(({ id }) => id === 'synthetic-poe1-fallback')).toBe(false);
  });

  it('rejects fixtures not explicitly marked synthetic', () => {
    const unmarked = { ...fixture, fixtureType: 'external' } as unknown as Poe2Fixture;
    expect(() => createPoe2FixtureProvider(unmarked).load()).toThrow(/synthetic fixtures/);
  });

  it('rejects fixture representation disagreement with canonical mappings', () => {
    const mismatch: Poe2Fixture = {
      ...fixture,
      records: fixture.records.map((record) => record.id === 'synthetic-gem'
        ? { ...record, kind: 'sprite' }
        : record),
    };
    expect(() => createPoe2FixtureProvider(mismatch).load()).toThrow(/Representation mismatch/);
  });

  it('rejects duplicate fixture IDs and records without canonical mappings', () => {
    const unmappedFixture: Poe2Fixture = {
      ...fixture,
      records: [...fixture.records, { id: 'synthetic-extra', name: 'Synthetic Extra', kind: 'glyph' }],
    };
    expect(() => createPoe2FixtureProvider(unmappedFixture).load()).toThrow(/Unmapped synthetic fixture records/);

    const duplicateFixture: Poe2Fixture = {
      ...fixture,
      records: [...fixture.records, fixture.records[0]],
    };
    expect(() => createPoe2FixtureProvider(duplicateFixture).load()).toThrow(/Fixture record IDs.*duplicates/);

  });

  it('rejects caller-supplied narrowed inventories', () => {
    const narrowedInventory = { ...inventory, expectedIds: [inventory.expectedIds[0]], mappings: inventory.mappings.slice(0, 1) };
    const createWithExtraInput = createPoe2FixtureProvider as unknown as (
      fixture: Poe2Fixture,
      inventory: Poe2SyntheticInventory,
    ) => ReturnType<typeof createPoe2FixtureProvider>;

    expect(() => createWithExtraInput(fixture, narrowedInventory).load()).toThrow(/checked-in canonical inventory/);
  });

  it('rejects fixture names and tags that conflict with canonical mappings', () => {
    const wrongName: Poe2Fixture = {
      ...fixture,
      records: fixture.records.map((record) => record.id === 'synthetic-gem'
        ? { ...record, name: 'Caller-supplied name' }
        : record),
    };
    expect(() => createPoe2FixtureProvider(wrongName).load()).toThrow(/Name mismatch/);

    const wrongTags: Poe2Fixture = {
      ...fixture,
      records: fixture.records.map((record) => record.id === 'synthetic-gem'
        ? { ...record, tags: ['caller-supplied'] }
        : record),
    };
    expect(() => createPoe2FixtureProvider(wrongTags).load()).toThrow(/Tag mismatch/);
  });

  it('rejects null and malformed runtime fixture records with provider errors', () => {
    const nullRecord = { ...fixture, records: [null] } as unknown as Poe2Fixture;
    expect(() => createPoe2FixtureProvider(nullRecord).load())
      .toThrow(/Invalid synthetic PoE 2 fixture record at index 0/);

    const malformedTags: Poe2Fixture = {
      ...fixture,
      records: [{
        ...fixture.records[0],
        tags: 42 as unknown as string[],
      }, fixture.records[1]],
    };
    expect(() => createPoe2FixtureProvider(malformedTags).load())
      .toThrow(/Fixture tags.*must be an array of strings/);
  });

  it('rejects malformed runtime fixture collections', () => {
    const malformed = { ...fixture, records: null } as unknown as Poe2Fixture;
    expect(() => createPoe2FixtureProvider(malformed).load())
      .toThrow(/PoE 2 fixture records must be an array/);
  });
});
