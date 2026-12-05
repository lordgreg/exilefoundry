import type { Asset } from '../../types';
import { validateAsset } from '../../validate';
import type {
  AssetProvider,
  ProviderIngestion,
  ProviderRecord,
} from './types';

/**
 * Fixture-only PoE 1 adapter. It performs no discovery and reads no external
 * source; callers provide both the records and canonical-ID mapping.
 */
export const poe1FixtureProvider: AssetProvider<ProviderRecord> = {
  id: 'poe1-synthetic-fixture',
  game: 'poe1',
  enabled: true,

  ingest(records, mappings): ProviderIngestion {
    const seenSourceIds = new Set<string>();
    const seenCanonicalIds = new Set<string>();
    const assets: Asset[] = [];
    const mappedKeys = new Set<string>();
    const unmappedSourceIds: string[] = [];

    for (const record of records) {
      if (!record || typeof record.sourceId !== 'string' || !record.sourceId.trim() ||
          record.sourceId !== record.sourceId.trim() || seenSourceIds.has(record.sourceId)) {
        throw new Error(`Provider sourceId must be non-empty and unique: "${record?.sourceId}"`);
      }
      if (typeof record.name !== 'string' || !record.name.trim() ||
          !record.representation || typeof record.representation !== 'object' ||
          typeof record.representation.kind !== 'string' ||
          !['sprite', 'texture', 'node-frame', 'glyph', 'card', 'divination-card'].includes(record.representation.kind)) {
        throw new Error(`Invalid synthetic asset record for "${record.sourceId}"`);
      }
      const representationErrors = validateAsset({
        game: 'poe1',
        id: 'provider-validation',
        name: record.name,
        representation: record.representation,
        provenance: {
          source: 'synthetic-fixture',
          sourceVersion: '1',
          license: 'unset',
        },
      });
      if (representationErrors.length > 0) {
        throw new Error(
          `Invalid synthetic asset record for "${record.sourceId}": ${representationErrors.map(({ message }) => message).join('; ')}`,
        );
      }
      seenSourceIds.add(record.sourceId);

      const hasMapping = Object.hasOwn(mappings, record.sourceId);
      if (!hasMapping) {
        unmappedSourceIds.push(record.sourceId);
        continue;
      }
      const id: unknown = mappings[record.sourceId];
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(id)) {
        throw new Error(`Invalid PoE 1 canonical asset id for "${record.sourceId}": "${id}"`);
      }
      if (seenCanonicalIds.has(id)) {
        throw new Error(`Duplicate PoE 1 canonical asset id: "${id}"`);
      }
      seenCanonicalIds.add(id);
      mappedKeys.add(record.sourceId);
      assets.push({
        game: 'poe1',
        id,
        name: record.name,
        representation: record.representation,
        provenance: {
          source: 'synthetic-fixture',
          sourceVersion: '1',
          license: 'unset',
        },
        tags: ['synthetic', 'fixture'],
      });
      const errors = validateAsset(assets[assets.length - 1]);
      if (errors.length > 0) {
        throw new Error(`Invalid synthetic asset "${id}": ${errors.map(({ message }) => message).join('; ')}`);
      }
    }

    return {
      assets,
      coverage: {
        total: records.length,
        mapped: assets.length,
        unmappedSourceIds: unmappedSourceIds.sort(),
        unusedMappingKeys: Object.keys(mappings)
          .filter((key) => !mappedKeys.has(key))
          .sort(),
      },
    };
  },
};
