import { buildRegistry, validateAsset } from '../../index';
import canonicalInventoryData from './__fixtures__/synthetic-inventory.json';
import type {
  Poe2AssetProvider,
  Poe2Fixture,
  Poe2ProviderResult,
  Poe2SyntheticInventory,
} from './types';

const FIXTURE_SOURCE = 'synthetic-poe2-fixture';
const REPRESENTATIONS = new Set(['sprite', 'texture', 'node-frame', 'glyph', 'card', 'divination-card']);
const CANONICAL_INVENTORY = canonicalInventoryData as Poe2SyntheticInventory;
const compareIds = (left: { id: string }, right: { id: string }) =>
  left.id < right.id ? -1 : left.id > right.id ? 1 : 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sortedUnique(values: readonly string[], label: string): string[] {
  if (values.some((value) => typeof value !== 'string' || value.length === 0)) {
    throw new Error(`${label} must contain non-empty strings.`);
  }
  const sorted = [...values].sort();
  if (new Set(sorted).size !== sorted.length) {
    throw new Error(`${label} must not contain duplicates.`);
  }
  return sorted;
}

/** Offline-only synthetic import; it does not fetch or carry asset bytes. */
export function createPoe2FixtureProvider(
  fixture: Poe2Fixture,
  ...unexpectedInventory: readonly unknown[]
): Poe2AssetProvider {
  return {
    id: FIXTURE_SOURCE,
    load(): Poe2ProviderResult {
      if (unexpectedInventory.length > 0) {
        throw new Error('PoE 2 fixture coverage uses only the checked-in canonical inventory.');
      }
      if (!isRecord(fixture)) {
        throw new Error('Invalid synthetic PoE 2 fixture; expected an object.');
      }
      if (fixture.fixtureType !== 'synthetic' || fixture.version !== 1) {
        throw new Error('Unsupported PoE 2 fixture; only versioned synthetic fixtures are accepted.');
      }
      if (!Array.isArray(fixture.records)) {
        throw new Error('PoE 2 fixture records must be an array.');
      }
      for (const [index, record] of fixture.records.entries()) {
        if (!isRecord(record) ||
            typeof record.id !== 'string' || !record.id.trim() ||
            typeof record.name !== 'string' || !record.name.trim() ||
            typeof record.kind !== 'string' || !REPRESENTATIONS.has(record.kind)) {
          throw new Error(`Invalid synthetic PoE 2 fixture record at index ${index}.`);
        }
        if (record.tags !== undefined &&
            (!Array.isArray(record.tags) || record.tags.some((tag) => typeof tag !== 'string'))) {
          throw new Error(`Fixture tags for "${record.id}" must be an array of strings.`);
        }
      }
      const inventory = CANONICAL_INVENTORY;
      if (inventory.inventoryType !== 'synthetic' || inventory.version !== 1) {
        throw new Error('Unsupported PoE 2 inventory; only versioned synthetic inventories are accepted.');
      }
      if (!Array.isArray(inventory.expectedIds) || !Array.isArray(inventory.mappings)) {
        throw new Error('Invalid synthetic PoE 2 canonical inventory.');
      }
      for (const [index, mapping] of inventory.mappings.entries()) {
        if (!isRecord(mapping) ||
            typeof mapping.id !== 'string' || !mapping.id.trim() ||
            typeof mapping.fixtureId !== 'string' || !mapping.fixtureId.trim() ||
            typeof mapping.name !== 'string' || !mapping.name.trim() ||
            !isRecord(mapping.representation) ||
            typeof mapping.representation.kind !== 'string' ||
            (mapping.tags !== undefined &&
              (!Array.isArray(mapping.tags) || mapping.tags.some((tag) => typeof tag !== 'string')))) {
          throw new Error(`Invalid canonical PoE 2 mapping at index ${index}.`);
        }
      }

      const expected = sortedUnique(inventory.expectedIds, 'Expected IDs');
      const mappings = [...inventory.mappings].sort(compareIds);
      const mappedIds = sortedUnique(mappings.map(({ id }) => id), 'Canonical mapping IDs');
      if (expected.length !== mappedIds.length || expected.some((id, i) => id !== mappedIds[i])) {
        throw new Error('Canonical mappings must match the independent expected-ID inventory exactly.');
      }
      const fixtureIds = sortedUnique(mappings.map(({ fixtureId }) => fixtureId), 'Mapped fixture IDs');
      for (const mapping of mappings) {
        if (!mapping.representation || !REPRESENTATIONS.has(mapping.representation.kind)) {
          throw new Error(`Invalid representation kind for "${mapping.id}": "${mapping.representation?.kind}".`);
        }
        if (!mapping.name.trim()) throw new Error(`Canonical mapping "${mapping.id}" requires a name.`);
        const validationErrors = validateAsset({
          game: 'poe2',
          id: mapping.id,
          name: mapping.name,
          representation: mapping.representation,
          tags: mapping.tags,
          provenance: { source: FIXTURE_SOURCE, sourceVersion: `fixture-v${inventory.version}`, license: 'unset' },
        });
        if (validationErrors.length) {
          throw new Error(
            `Invalid canonical PoE 2 mapping "${mapping.id}": ${validationErrors.map((error) => error.message).join('; ')}`,
          );
        }
      }

      const records = [...fixture.records].sort(compareIds);
      const recordIds = sortedUnique(records.map(({ id }) => id), 'Fixture record IDs');
      const recordById = new Map(records.map((record) => [record.id, record]));
      const unmapped = recordIds.filter((id) => !fixtureIds.includes(id));
      if (unmapped.length) {
        throw new Error(`Unmapped synthetic fixture records: ${unmapped.join(', ')}.`);
      }

      const { registry, errors } = buildRegistry(mappings.flatMap((mapping) => {
        const record = recordById.get(mapping.fixtureId);
        if (!record) return [];
        if (record.kind !== mapping.representation.kind) {
          throw new Error(`Representation mismatch for "${mapping.id}": fixture "${record.kind}", mapping "${mapping.representation.kind}".`);
        }
        if (record.name !== mapping.name) {
          throw new Error(`Name mismatch for "${mapping.id}": fixture "${record.name}", mapping "${mapping.name}".`);
        }
        const recordTags = sortedUnique(record.tags ?? [], `Fixture tags for "${record.id}"`);
        const mappingTags = sortedUnique(mapping.tags ?? [], `Canonical mapping tags for "${mapping.id}"`);
        if (recordTags.length !== mappingTags.length || recordTags.some((tag, index) => tag !== mappingTags[index])) {
          throw new Error(`Tag mismatch for "${mapping.id}": fixture and canonical mapping tags must match.`);
        }
        return [{
          game: 'poe2',
          id: mapping.id,
          name: mapping.name,
          representation: mapping.representation,
          tags: mapping.tags ? [...mapping.tags] : undefined,
          provenance: { source: FIXTURE_SOURCE, sourceVersion: `fixture-v${fixture.version}`, license: 'unset' },
        }];
      }));

      if (errors.length) {
        throw new Error(`Invalid synthetic PoE 2 fixture: ${errors.map((error) => error.message).join('; ')}`);
      }

      const assets = [...(registry.assets.get('poe2')?.values() ?? [])];
      const present = assets.map(({ id }) => id);
      const availableIds = new Set(present);
      const missing = expected.filter((id) => !availableIds.has(id));

      return {
        assets,
        coverage: {
          inventoryVersion: inventory.version,
          fixtureVersion: fixture.version,
          expected,
          present,
          missing,
        },
      };
    },
  };
}

/** Stable JSON for committing or comparing machine-readable coverage reports. */
export function serializePoe2Coverage(result: Poe2ProviderResult): string {
  return `${JSON.stringify(result.coverage, null, 2)}\n`;
}
