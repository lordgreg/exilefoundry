import { validateAsset } from '../../validate';
import type { Asset, AssetRepresentationMeta } from '../../types';
import { poe1FixtureProvider } from './fixture-provider';
import type { ProviderRecord } from './types';
import fixtureData from './fixtures/synthetic-assets.json' with { type: 'json' };
import canonicalInventory from './fixtures/canonical-inventory.json' with { type: 'json' };

interface FixtureData {
  records: ProviderRecord[];
}

interface CanonicalInventory {
  version: string;
  mappings: Record<string, string>;
  expectedIds: string[];
}

export interface Poe1SyntheticImportReport {
  game: 'poe1';
  source: 'synthetic-fixture';
  inventoryVersion: string;
  expected: number;
  imported: number;
  coveragePercent: number;
  importedIds: string[];
  missingExpectedIds: string[];
  unmappedSourceIds: string[];
  unusedMappingKeys: string[];
}

const isRepresentation = (value: unknown): value is AssetRepresentationMeta => {
  if (!value || typeof value !== 'object') return false;
  const { kind } = value as { kind?: unknown };
  return typeof kind === 'string' &&
    ['sprite', 'texture', 'node-frame', 'glyph', 'card', 'divination-card'].includes(kind);
};

/** Run the committed offline synthetic inputs; no external discovery is performed. */
export function importPoe1SyntheticFixtures(
  data: FixtureData = fixtureData as unknown as FixtureData,
  inventory?: unknown,
): Poe1SyntheticImportReport {
  if (inventory !== undefined) {
    throw new Error('Caller-supplied canonical inventories are not permitted');
  }
  const committedInventory = canonicalInventory as unknown as CanonicalInventory;
  if (!committedInventory || typeof committedInventory.version !== 'string' || !committedInventory.version ||
      !committedInventory.mappings || typeof committedInventory.mappings !== 'object' ||
      !Array.isArray(committedInventory.expectedIds)) {
    throw new Error('Invalid synthetic canonical inventory');
  }
  const expectedIds = new Set<string>();
  for (const id of committedInventory.expectedIds) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(id)) {
      throw new Error(`Invalid expected canonical asset id: "${id}"`);
    }
    if (expectedIds.has(id)) throw new Error(`Duplicate expected canonical asset id: "${id}"`);
    expectedIds.add(id);
  }

  for (const record of data.records) {
    if (!isRepresentation(record?.representation)) {
      throw new Error(`Invalid representation for synthetic source "${record?.sourceId}"`);
    }
  }
  const ingestion = poe1FixtureProvider.ingest(data.records, committedInventory.mappings);
  for (const asset of ingestion.assets) {
    const errors = validateAsset(asset);
    if (errors.length) throw new Error(`Registry validation failed for "${asset.id}": ${errors.map((e) => e.message).join('; ')}`);
  }
  const importedIds = ingestion.assets.map(({ id }: Asset) => id).sort();
  for (const id of importedIds) {
    if (!expectedIds.has(id)) throw new Error(`Imported ID is absent from canonical inventory: "${id}"`);
  }

  return {
    game: 'poe1',
    source: 'synthetic-fixture',
    inventoryVersion: committedInventory.version,
    expected: expectedIds.size,
    imported: importedIds.length,
    coveragePercent: expectedIds.size === 0 ? 100 : Math.round(importedIds.length / expectedIds.size * 10_000) / 100,
    importedIds,
    missingExpectedIds: [...expectedIds].filter((id) => !importedIds.includes(id)).sort(),
    unmappedSourceIds: [...ingestion.coverage.unmappedSourceIds].sort(),
    unusedMappingKeys: [...ingestion.coverage.unusedMappingKeys].sort(),
  };
}

/** Stable JSON for review, snapshots and downstream tools. */
export function serializePoe1SyntheticImportReport(): string {
  return `${JSON.stringify(importPoe1SyntheticFixtures(), null, 2)}\n`;
}
