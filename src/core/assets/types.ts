/**
 * Asset Registry — versioned unified registry/schema for game assets.
 *
 * Supports:
 *   - Game-qualified identifiers (prevents cross-game resolution)
 *   - Aliases / renamed entities
 *   - Variants (different representations of the same base asset)
 *   - Provenance / source / version / checksum / license metadata
 *   - Multiple representations (sprites, textures, node frames)
 *
 * Constraints (enforced at schema validation time):
 *   - Duplicate identifiers within a game are rejected
 *   - Same name may exist across different games (disambiguated by game qualifier)
 *   - Unknown / invalid identifiers are rejected
 *   - Output is deterministic given stable input order
 */

export type { GameId } from '../games/types';
import type { GameId } from '../games/types';

// ---------------------------------------------------------------------------
// Representation kinds — the concrete "shape" an asset takes
// ---------------------------------------------------------------------------

export type AssetRepresentation =
  | 'sprite'
  | 'texture'
  | 'node-frame'
  | 'glyph'
  | 'card'
  | 'divination-card';

export interface AssetRepresentationMeta {
  kind: AssetRepresentation;
  /** Optional size hint (pixels) for sprites/textures */
  size?: readonly [number, number];
  /** Optional format (png, webp, etc.) */
  format?: string;
}

// ---------------------------------------------------------------------------
// Provenance / source metadata — who / when / from where / under what terms
// ---------------------------------------------------------------------------

export interface AssetProvenance {
  /** Source of the asset data (e.g. 'repoe', 'poe.ninja', 'manual', 'synthetic') */
  source: string;
  /** Version of the source data (e.g. repoe export version, poe.ninja tier version) */
  sourceVersion?: string;
  /** Checksum of the original data (SHA-256 hex string) */
  checksum?: string;
  /** License identifier or SPDX token; 'unset' means no license claimed */
  license?: string | 'unset';
  /** Optional date or revision identifier */
  retrievedAt?: string;
}

/**
 * A single asset entry in the registry.
 *
 * Game-qualified identifiers ensure that an asset named "Gold" in PoE 1 and
 * an asset named "Gold" in PoE 2 are treated as distinct entries.  The `game`
 * field is mandatory and is the primary guard against cross-game resolution.
 */
export interface Asset {
  /** Game identifier — must be 'poe1' or 'poe2' */
  game: GameId;
  /** Stable, game-qualified identifier (must be unique within its game) */
  id: string;
  /** Human-readable name */
  name: string;
  /** Description / notes */
  description?: string;
  /** Primary representation */
  representation: AssetRepresentationMeta;
  /** Aliases / old names / renamed entities that also map to this asset */
  aliases?: string[];
  /** Variants — alternative representations of the same conceptual asset */
  variants?: AssetVariant[];
  /** Provenance and source metadata */
  provenance: AssetProvenance;
  /** Optional tags for categorisation / filtering */
  tags?: readonly string[];
}

/**
 * A named variant of an asset (e.g. a different sprite size, texture format,
// or a "normal map" variant of the same base).
 */
export interface AssetVariant {
  /** Identifier distinguishing this variant from others */
  id: string;
  /** The representation this variant points to */
  representation: AssetRepresentationMeta;
  /** Optional: whether this is the "default"/primary variant */
  isDefault?: boolean;
}

// ---------------------------------------------------------------------------
// Registry-level metadata
// ---------------------------------------------------------------------------

export interface AssetRegistryMeta {
  /** Registry version (bumped when the schema changes) */
  version: string;
  /** When the registry was last rebuilt */
  generatedAt: string;
  /** Identifier of the source data tree / commit */
  sourceTree?: string;
}

/** Complete asset registry state */
export interface AssetRegistry {
  /** Game-scoped asset entries */
  assets: Map<GameId, Map<string, Asset>>;
  /** Meta information about the registry itself */
  meta: AssetRegistryMeta;
  /** Mapping from alias → (game, asset id) for quick lookup */
  aliasMap: Map<string, readonly [GameId, string]>;
}

// ---------------------------------------------------------------------------
// Asset identifier utilities
// ---------------------------------------------------------------------------

/**
 * Format an asset id as a game-qualified string: `poe1:<id>` or `poe2:<id>`.
 */
export function qualifyAssetId(game: GameId, id: string): string {
  return `${game}:${id}`;
}

/**
 * Parse a game-qualified asset identifier into its components.
 * Returns null if the format is invalid.
 */
export function parseQualifiedAssetId(qualified: string): {
  game: GameId;
  id: string;
} | null {
  const match = qualified.match(/^(poe1|poe2):(.+)$/);
  if (!match) return null;
  return { game: match[1] as GameId, id: match[2] };
}

/**
 * Check whether two asset identifiers refer to the same asset,
 * respecting game qualification.
 */
export function areSameAsset(
  a: readonly [GameId, string],
  b: readonly [GameId, string],
): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

// ---------------------------------------------------------------------------
// Duplicate / invalid detection
// ---------------------------------------------------------------------------

/**
 * Error types for asset registry validation.
 */
export const AssetErrorCode = {
  DuplicateId: 'DUPLICATE_ID',
  DuplicateAlias: 'DUPLICATE_ALIAS',
  InvalidIdentifier: 'INVALID_IDENTIFIER',
  InvalidRepresentation: 'INVALID_REPRESENTATION',
  InvalidProvenance: 'INVALID_PROVENANCE',
  CrossGameResolution: 'CROSS_GAME_RESOLUTION',
  MissingRequiredField: 'MISSING_REQUIRED_FIELD',
} as const;
export type AssetErrorCode = typeof AssetErrorCode[keyof typeof AssetErrorCode];

export interface AssetError {
  code: AssetErrorCode;
  message: string;
  id?: string;
  alias?: string;
  game?: GameId | '??';
  field?: string;
}
