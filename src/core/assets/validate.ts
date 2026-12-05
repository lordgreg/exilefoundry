/**
 * Asset Registry Validation — core validation logic for the asset registry.
 *
 * Enforces:
 *   - Game-qualified identifier uniqueness within each game
 *   - No duplicate aliases within a game
 *   - Invalid identifier rejection (spaces, special chars)
 *   - Cross-game resolution prevention (same name in different games is OK
 *     only when game-qualified)
 *   - Provenance/license metadata integrity
 *   - Deterministic error ordering
 */

import type {
  Asset,
  AssetError,
  AssetErrorCode,
  AssetProvenance,
  AssetRepresentationMeta,
  AssetVariant,
  AssetRegistry,
} from './types';
import { AssetErrorCode as Code } from './types';

const VALID_REPRESENTATION_KINDS = [
  'sprite',
  'texture',
  'node-frame',
  'glyph',
  'card',
  'divination-card',
] as const;

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function validateRepresentation(
  value: unknown,
  id: string,
  game: Asset['game'],
  label: string,
): AssetError[] {
  const errors: AssetError[] = [];
  const invalid = (message: string) => {
    errors.push({
      code: Code.InvalidRepresentation,
      message: `${label} ${message}`,
      id,
      game,
    });
  };

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid('must be an object');
    return errors;
  }

  const representation = value as Record<string, unknown>;
  for (const key of Object.keys(representation)) {
    if (!['kind', 'size', 'format'].includes(key)) {
      invalid(`has unsupported field "${key}"`);
    }
  }

  const kind = representation.kind;
  if (
    typeof kind !== 'string' ||
    !VALID_REPRESENTATION_KINDS.includes(kind as (typeof VALID_REPRESENTATION_KINDS)[number])
  ) {
    invalid(`has invalid kind "${String(kind)}"`);
  }

  const size = representation.size;
  if (
    size !== undefined &&
    (!Array.isArray(size) ||
      size.length !== 2 ||
      size.some((dimension) => !Number.isInteger(dimension) || dimension <= 0))
  ) {
    invalid('size must contain exactly two positive integers');
  }

  const format = representation.format;
  if (
    format !== undefined &&
    (typeof format !== 'string' || format.trim().length === 0)
  ) {
    invalid('format must be a non-empty string when provided');
  }
  if (
    (kind === 'sprite' || kind === 'texture') &&
    (typeof format !== 'string' || format.trim().length === 0)
  ) {
    invalid(`kind "${kind}" requires a non-empty format`);
  }

  return errors;
}

/**
 * Validate that an asset id does not contain characters that could cause
 * ambiguity in game-qualified form (spaces, quotes).
 */
function isValidAssetId(id: string): boolean {
  return /^[a-zA-Z0-9_.\-]+$/.test(id);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function runtimeShapeErrors(asset: unknown): AssetError[] {
  const errors: AssetError[] = [];
  const add = (field: string, code: AssetErrorCode, message: string) => {
    errors.push({
      code,
      field,
      message,
      id: isRecord(asset) && typeof asset.id === 'string' ? asset.id : undefined,
      game: isRecord(asset) && (asset.game === 'poe1' || asset.game === 'poe2') ? asset.game : undefined,
    });
  };
  if (!isRecord(asset)) {
    add('asset', Code.MissingRequiredField, 'asset must be an object');
    return errors;
  }
  if (asset.game !== undefined &&
      (typeof asset.game !== 'string' || (asset.game !== 'poe1' && asset.game !== 'poe2'))) {
    add('game', Code.InvalidIdentifier, 'asset.game must be "poe1" or "poe2"');
  }
  if (asset.id !== undefined && typeof asset.id !== 'string') {
    add('id', Code.InvalidIdentifier, 'asset.id must be a string');
  }
  if (asset.name !== undefined && typeof asset.name !== 'string') {
    add('name', Code.InvalidIdentifier, 'asset.name must be a string');
  }
  if (!isRecord(asset.representation) || typeof asset.representation.kind !== 'string') {
    add('representation', Code.InvalidRepresentation, 'asset.representation must be an object with a string kind');
  }
  if (asset.description !== undefined && typeof asset.description !== 'string') {
    add('description', Code.InvalidIdentifier, 'asset.description must be a string');
  }
  if (asset.aliases !== undefined &&
      (!Array.isArray(asset.aliases) || asset.aliases.some((alias) => typeof alias !== 'string'))) {
    add('aliases', Code.InvalidIdentifier, 'asset.aliases must be an array of strings');
  }
  if (asset.tags !== undefined &&
      (!Array.isArray(asset.tags) || asset.tags.some((tag) => typeof tag !== 'string'))) {
    add('tags', Code.InvalidIdentifier, 'asset.tags must be an array of strings');
  }
  if ((asset.provenance !== undefined && !isRecord(asset.provenance)) ||
      (isRecord(asset.provenance) && asset.provenance.source !== undefined && typeof asset.provenance.source !== 'string') ||
      ['sourceVersion', 'checksum', 'license', 'retrievedAt'].some(
        (key) => asset.provenance !== undefined && isRecord(asset.provenance) &&
          asset.provenance[key] !== undefined && typeof asset.provenance[key] !== 'string',
      )) {
    add('provenance', Code.InvalidProvenance, 'asset.provenance fields must be strings and include source');
  }
  if (asset.variants !== undefined &&
      (!Array.isArray(asset.variants) || asset.variants.some((variant) =>
        !isRecord(variant) ||
        typeof variant.id !== 'string' ||
        !isRecord(variant.representation) ||
        typeof variant.representation.kind !== 'string' ||
        (variant.isDefault !== undefined && typeof variant.isDefault !== 'boolean'),
      ))) {
    add('variants', Code.InvalidRepresentation, 'asset.variants must contain valid variant objects');
  }
  return errors;
}

/**
 * Validate a single asset entry against the registry constraints.
 *
 * @param asset The asset to validate
 * @param allExistingAssets All assets in the registry, grouped by game
 * @returns Array of validation errors (empty = valid)
 */
export function validateAsset(
  asset: Asset,
  allExistingAssets: { poe1: Map<string, Asset>; poe2: Map<string, Asset> } = {
    poe1: new Map(),
    poe2: new Map(),
  },
): AssetError[] {
  const shapeErrors = runtimeShapeErrors(asset);
  if (shapeErrors.length > 0) return shapeErrors;
  const errors: AssetError[] = [];

  // --- Required field: game ---
  if (!asset.game) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.game is required',
      id: asset.id ?? 'undefined',
      game: '??',
    });
    return errors; // cannot meaningfully continue without a game
  }

  if (asset.game !== 'poe1' && asset.game !== 'poe2') {
    errors.push({
      code: Code.InvalidIdentifier,
      message: `invalid game "${asset.game}"; must be "poe1" or "poe2"`,
      id: asset.id,
    });
    // Continue with other checks where possible, but game is invalid
  }

  // --- Required field: id ---
  if (!asset.id) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.id is required',
      id: 'undefined',
      game: asset.game,
    });
    // Can't check duplicates without an id
    return errors;
  }

  if (!isValidAssetId(asset.id)) {
    errors.push({
      code: Code.InvalidIdentifier,
      message: `asset id contains invalid characters: "${asset.id}"`,
      id: asset.id,
    });
  }

  errors.push(
    ...validateRepresentation(asset.representation, asset.id, asset.game, 'asset representation'),
  );

  // --- Check duplicate ID within the same game ---
  const gameMap = asset.game === 'poe1' ? allExistingAssets.poe1 : allExistingAssets.poe2;
  if (gameMap && gameMap.has(asset.id)) {
    errors.push({
      code: Code.DuplicateId,
      message: `duplicate asset id within game ${asset.game}: "${asset.id}"`,
      id: asset.id,
      game: asset.game,
    });
  }

  // --- Check duplicate aliases within the same game ---
  // First, check for duplicate aliases within the same asset's aliases array
  if (asset.aliases && asset.aliases.length > 0) {
    const seenAliases = new Set<string>();
    for (const alias of asset.aliases) {
      if (seenAliases.has(alias)) {
        errors.push({
          code: Code.DuplicateAlias,
          message: `duplicate alias "${alias}" within asset ${asset.id}`,
          alias,
          game: asset.game,
        });
      }
      seenAliases.add(alias);
    }
  }

  // Then, check for duplicate aliases against existing assets in the same game
  if (asset.aliases && asset.aliases.length > 0) {
    const gameMap = asset.game === 'poe1' ? allExistingAssets.poe1 : allExistingAssets.poe2;
    for (const alias of asset.aliases) {
      // Skip if the alias is the asset's own id (shouldn't happen but guard)
      if (alias === asset.id) continue;
      if (gameMap && gameMap.has(alias)) {
        // Avoid reporting the same duplicate twice
        if (!errors.some((e) => e.alias === alias && e.code === Code.DuplicateAlias)) {
          errors.push({
            code: Code.DuplicateAlias,
            message: `duplicate alias "${alias}" within game ${asset.game}`,
            alias,
            game: asset.game,
          });
        }
      }
    }
  }

  // --- Provenance validation ---
  if (!asset.provenance) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.provenance is required',
      id: asset.id,
      game: asset.game,
    });
  } else {
    const p = asset.provenance;
    if (typeof p.source !== 'string' || p.source.trim().length === 0) {
      errors.push({
        code: Code.MissingRequiredField,
        message: 'provenance.source is required when provenance is provided',
        id: asset.id,
        game: asset.game,
      });
    } else {
      // Validate license field if present
      if (p.license !== undefined && typeof p.license !== 'string') {
        errors.push({
          code: Code.InvalidProvenance,
          message: 'provenance.license must be a string',
          id: asset.id,
          game: asset.game,
        });
      }
    }
    if (
      p.checksum !== undefined &&
      (typeof p.checksum !== 'string' || !/^[a-fA-F0-9]{64}$/.test(p.checksum))
    ) {
      errors.push({
        code: Code.InvalidProvenance,
        message: 'provenance.checksum must be a 64-character SHA-256 hex string',
        id: asset.id,
        game: asset.game,
      });
    }
  }

  // --- Variants validation ---
  if (asset.variants && asset.variants.length > 0) {
    const seenVariantIds = new Set<string>();
    for (const variant of asset.variants) {
      if (!variant.id) {
        errors.push({
          code: Code.MissingRequiredField,
          message: 'variant missing "id"',
          id: asset.id,
          game: asset.game,
        });
        continue;
      }
      if (seenVariantIds.has(variant.id)) {
        errors.push({
          code: Code.DuplicateAlias, // reusing code for duplicate variant ids
          message: `duplicate variant id "${variant.id}" within asset ${asset.id}`,
          alias: variant.id,
          game: asset.game,
        });
      }
      seenVariantIds.add(variant.id);

      if (!isValidAssetId(variant.id)) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `variant id contains invalid characters: "${variant.id}"`,
          id: asset.id,
          game: asset.game,
        });
      }

      errors.push(
        ...validateRepresentation(
          variant.representation,
          asset.id,
          asset.game,
          `variant "${variant.id}" representation`,
        ),
      );
    }
  }

  // --- Name validation ---
  if (!asset.name || asset.name.length === 0) {
    errors.push({
      code: Code.MissingRequiredField,
      message: 'asset.name is required',
      id: asset.id,
      game: asset.game,
    });
  }

  // --- Sort errors deterministically ---
  if (errors.length > 0) {
    errors.sort((a, b) => {
      const sortKey = (e: AssetError) =>
        [e.code, e.game ?? '', e.id ?? '', e.alias ?? '', e.field ?? '', e.message].join(':');
      return compareCodeUnits(sortKey(a), sortKey(b));
    });
  }

  return errors;
}

/**
 * Validate the complete asset registry.
 *
 * Checks:
 *   - No duplicate asset IDs within each game
 *   - No duplicate aliases within each game
 *   - No cross-game resolution conflicts (same alias mapping to different games)
 *   - All asset entries have required fields
 *   - Provenance metadata integrity
 *   - Variant consistency
 *
 * @param registry The complete asset registry to validate
 * @returns Array of validation errors (empty = valid)
 */
export function validateRegistry(
  registry: AssetRegistry,
): AssetError[] {
  const errors: AssetError[] = [];
  if (!isRecord(registry) || !(registry.assets instanceof Map)) {
    return [{
      code: Code.InvalidIdentifier,
      field: 'assets',
      message: 'registry.assets must be a Map',
    }];
  }
  if (!isRecord(registry.meta)) {
    errors.push({
      code: Code.InvalidIdentifier,
      field: 'meta',
      message: 'registry.meta must be an object',
    });
  } else {
    for (const field of ['version', 'generatedAt'] as const) {
      if (typeof registry.meta[field] !== 'string') {
        errors.push({
          code: Code.InvalidIdentifier,
          field: `meta.${field}`,
          message: `registry.meta.${field} must be a string`,
        });
      }
    }
    if (registry.meta.sourceTree !== undefined && typeof registry.meta.sourceTree !== 'string') {
      errors.push({
        code: Code.InvalidIdentifier,
        field: 'meta.sourceTree',
        message: 'registry.meta.sourceTree must be a string',
      });
    }
  }

  // Build per-game asset maps from the registry
  const gameAssets: {
    poe1: Map<string, Asset>;
    poe2: Map<string, Asset>;
  } = {
    poe1: new Map(),
    poe2: new Map(),
  };

  const aliasOwners = new Map<string, Map<string, string>>();
  for (const [game, gameMap] of registry.assets.entries()) {
    if (game !== 'poe1' && game !== 'poe2') {
      errors.push({
        code: Code.InvalidIdentifier,
        message: `invalid game in registry: "${game}"`,
      });
      continue;
    }
    if (!(gameMap instanceof Map)) {
      errors.push({
        code: Code.InvalidIdentifier,
        field: `assets.${game}`,
        message: `registry asset map for "${game}" must be a Map`,
      });
      continue;
    }

    for (const [id, asset] of gameMap.entries()) {
      if (!isRecord(asset)) {
        errors.push(...validateAsset(asset as unknown as Asset));
        continue;
      }
      const assetErrors = validateAsset(asset as unknown as Asset, {
        poe1: gameAssets.poe1,
        poe2: gameAssets.poe2,
      });
      if (assetErrors.length > 0) {
        errors.push(...assetErrors);
        continue;
      }
      if (asset.game !== game) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `asset game "${asset.game}" does not match registry game "${game}"`,
          id: asset.id,
          game,
        });
      }
      if (asset.id !== id) {
        errors.push({
          code: Code.InvalidIdentifier,
          message: `asset id "${asset.id}" does not match registry key "${id}"`,
          id: asset.id,
          game,
        });
      }

      // Invalid key/game mismatches must not participate in duplicate checks.
      if (asset.game !== game || asset.id !== id) continue;
      gameAssets[game].set(id, asset);

      for (const alias of asset.aliases ?? []) {
        let owners = aliasOwners.get(game);
        if (!owners) aliasOwners.set(game, owners = new Map());
        const owner = owners.get(alias);
        if (owner && owner !== id) {
          if (errors.some((error) =>
            error.code === Code.DuplicateAlias && error.alias === alias && error.game === game
          )) continue;
          errors.push({
            code: Code.DuplicateAlias,
            message: `duplicate alias "${alias}" within game ${game}`,
            alias,
            game,
          });
        } else {
          owners.set(alias, id);
        }
      }
    }
  }

  // Alias names share a namespace with canonical IDs within each game.
  for (const [game, gameMap] of registry.assets.entries()) {
    if ((game !== 'poe1' && game !== 'poe2') || !(gameMap instanceof Map)) continue;
    const canonicalIds = new Set(
      [...gameMap].filter(([id, asset]) => isRecord(asset) && asset.game === game && asset.id === id).map(([id]) => id),
    );
    for (const [id, asset] of gameMap) {
      if (!isRecord(asset) || !Array.isArray(asset.aliases)) continue;
      if (asset.game !== game || asset.id !== id) continue;
      for (const alias of asset.aliases ?? []) {
        if (!canonicalIds.has(alias)) continue;
        if (errors.some((error) =>
          error.code === Code.DuplicateAlias && error.alias === alias && error.game === game
        )) continue;
        errors.push({
          code: Code.DuplicateAlias,
          message: `alias "${alias}" conflicts with an asset id within game ${game}`,
          alias,
          game,
        });
      }
    }
  }

  // The legacy aliasMap is unqualified, so cross-game collisions cannot be
  // represented there. They are valid registry data only if resolved by game.

  // --- Sort errors deterministically ---
  if (errors.length > 0) {
    errors.sort((a, b) => {
      const sortKey = (e: AssetError) =>
        [e.code, e.game ?? '', e.id ?? '', e.alias ?? '', e.field ?? '', e.message].join(':');
      return compareCodeUnits(sortKey(a), sortKey(b));
    });
  }

  return errors;
}

/**
 * Build a blank/empty AssetRegistry with the given meta.
 */
export function createEmptyRegistry(meta: { version: string; generatedAt: string }): AssetRegistry {
  return {
    assets: new Map([
      ['poe1', new Map()],
      ['poe2', new Map()],
    ]),
    meta,
    aliasMap: new Map(),
  };
}

export type {
  Asset,
  AssetVariant,
  AssetRepresentationMeta,
  AssetProvenance,
  AssetRegistry,
  AssetError,
  AssetErrorCode,
};
