import { describe, expect, it } from 'vitest';
import fixtureData from './fixtures/synthetic-assets.json' with { type: 'json' };
import inventory from './fixtures/canonical-inventory.json' with { type: 'json' };
import {
  importPoe1SyntheticFixtures,
  serializePoe1SyntheticImportReport,
} from './import-pipeline';
import type { ProviderRecord } from './types';

const records = fixtureData.records as unknown as ProviderRecord[];
const sourceData = {
  records,
};

describe('PoE 1 synthetic import pipeline', () => {
  it('uses the independent versioned inventory and reports deterministic coverage', () => {
    const report = importPoe1SyntheticFixtures();
    expect(report).toEqual({
      game: 'poe1',
      source: 'synthetic-fixture',
      inventoryVersion: 'synthetic-1',
      expected: 3,
      imported: 2,
      coveragePercent: 66.67,
      importedIds: ['synthetic-amber-token', 'synthetic-blue-token'],
      missingExpectedIds: ['synthetic-green-token'],
      unmappedSourceIds: ['fixture-item-unmapped'],
      unusedMappingKeys: ['fixture-unused'],
    });
    expect(serializePoe1SyntheticImportReport()).toBe(`${JSON.stringify(report, null, 2)}\n`);
  });

  it('rejects invalid representations at runtime', () => {
    expect(() => importPoe1SyntheticFixtures({
      ...sourceData,
      records: [{ ...records[0], representation: { kind: 'unknown' } as never }],
    }))
      .toThrow(/Invalid representation/);
  });

  it('rejects caller-supplied narrowed inventories', () => {
    expect(() => importPoe1SyntheticFixtures(sourceData, {
      ...inventory,
      expectedIds: [inventory.expectedIds[0]],
    })).toThrow(/Caller-supplied canonical inventories are not permitted/);
  });

  it('keeps normal coverage anchored to the committed inventory', () => {
    const report = importPoe1SyntheticFixtures({ records: records.slice(0, 1) });
    expect(report.expected).toBe(3);
    expect(report.imported).toBe(1);
    expect(report.missingExpectedIds).toEqual([
      'synthetic-blue-token',
      'synthetic-green-token',
    ]);
  });
});
