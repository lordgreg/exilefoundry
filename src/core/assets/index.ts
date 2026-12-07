/**
 * ExileFoundry Asset Registry — public API surface.
 *
 * This module provides the versioned unified asset registry/schema supporting:
 *   - Game-qualified identifiers (prevents cross-game resolution)
 *   - Aliases / renamed entities
 *   - Variants (different representations of the same base asset)
 *   - Provenance / source / version / checksum / license metadata
 *   - Multiple representations (sprites, textures, node frames, etc.)
 *
 * Key design guarantees:
 *   - Duplicate / invalid identifiers are rejected at validation time
 *   - Output is deterministic and byte-identical given stable input
 *   - Cross-game resolution is impossible — every identifier carries a game tag
 *   - Aliases are game-scoped; the same alias name in different games is
 *     tracked separately
 *   - Unresolved / excluded rights are never presented as approved
 *   - `src/core` has no React imports
 */

// Re-export core types for convenience
export type {
  Asset,
  AssetVariant,
  AssetRepresentationMeta,
  AssetProvenance,
  AssetRegistry,
  AssetError,
  AssetRepresentation,
} from './types';
export { AssetErrorCode } from './types';

// Import additional types needed for buildRegistry
import type {
  GameId,
  AssetRepresentationMeta,
  AssetVariant,
  AssetProvenance,
  AssetRegistry,
  AssetError,
} from './types';

// Validation functions from validate.ts
import { validateAsset, validateRegistry } from './validate';
export { validateAsset, validateRegistry };

// Registry building/compilation functions from compile.ts
import {
  createEmptyRegistry,
  addAssetToRegistry,
  compileRegistry,
  assetChecksum,
  resolveAssetByQualifiedId,
  resolveAlias,
} from './compile';
export {
  createEmptyRegistry,
  addAssetToRegistry,
  compileRegistry,
  assetChecksum,
  resolveAssetByQualifiedId,
  resolveAlias,
};

// Utility functions from types.ts
import {
  parseQualifiedAssetId,
  qualifyAssetId,
  areSameAsset,
} from './types';
export { parseQualifiedAssetId, qualifyAssetId, areSameAsset };

// Convenience: quickly check if an identifier is game-qualified
export function isQualifiedAssetId(id: string): boolean {
  return /^(poe1|poe2):.+$/.test(id);
}

// Legacy alias for existing code that may reference the old export shape
/**
 * Deprecated: use `isQualifiedAssetId` instead.
 * @deprecated Use `isQualifiedAssetId` instead.
 */
export const isGameQualifiedId = isQualifiedAssetId;

// Registry bootstrapping helper (used by tests and build scripts)
/**
 * Build a minimal asset registry from a plain object structure.
 * Validates each asset as it is added; returns errors if any. This helper
 * supplies wall-clock `generatedAt`; serialized determinism applies when
 * registry metadata is fixed.
 */
export function buildRegistry(
  rawAssets: Array<{
    game: GameId;
    id: string;
    name: string;
    representation: AssetRepresentationMeta;
    aliases?: string[];
    variants?: AssetVariant[];
    provenance: AssetProvenance;
    description?: string;
    tags?: string[];
  }>,
): { registry: AssetRegistry; errors: AssetError[] } {
  const registry = createEmptyRegistry({
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
  });

  for (const raw of rawAssets) {
    const errors = addAssetToRegistry(registry, {
      game: raw.game,
      id: raw.id,
      name: raw.name,
      description: raw.description,
      representation: raw.representation,
      aliases: raw.aliases,
      variants: raw.variants,
      provenance: raw.provenance,
      tags: raw.tags,
    });

    if (errors.length > 0) {
      return { registry, errors };
    }
  }

  // Re-compile for deterministic ordering
  const compiled = compileRegistry(registry);
  return compiled;
}

// JSON Schema for asset registry validation.
// Imported from src/schema/asset-registry.schema.json; use with Ajv or similar validator.
import schema from '../../schema/asset-registry.schema.json' with { type: 'json' };
export const assetRegistrySchema = schema;
