import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import schema from '../../schema/asset-registry.schema.json' with { type: 'json' };
import { compileRegistry, createEmptyRegistry } from './compile';
import { validateAsset, validateRegistry } from './validate';
import type { Asset, GameId } from './types';

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

/** Validates a complete serialized registry before it is used as promotion input. */
export function validateAssetRegistryDocument(value: unknown): asserts value is {
  meta: { version: string; generatedAt: string; sourceTree?: string };
  assets: Partial<Record<GameId, Record<string, Asset>>>;
} {
  if (!validateSchema(value)) {
    const details = (validateSchema.errors ?? []).map(({ instancePath, message }) => `${instancePath} ${message}`).join('; ');
    throw new Error(`Existing registry failed JSON Schema validation: ${details}`);
  }
  const document = value as {
    assets: Partial<Record<GameId, Record<string, Asset>>>;
  };
  for (const game of ['poe1', 'poe2'] as const) {
    const entries = document.assets[game] ?? {};
    for (const [id, asset] of Object.entries(entries)) {
      if (asset.game !== game || asset.id !== id) {
        throw new Error(`Existing registry failed full validation: ${game} entry "${id}" has mismatched identity`);
      }
    }
    validateAssetCandidate(Object.values(entries), game);
  }
}

/** Applies semantic validation, JSON Schema validation, and canonical compilation. */
export function validateAssetCandidate(assets: readonly Asset[], game: GameId): Asset[] {
  if (game !== 'poe1' && game !== 'poe2') {
    throw new Error('Candidate registry failed full validation: invalid game scope');
  }
  if (!Array.isArray(assets)) {
    throw new Error('Candidate registry failed full validation: assets must be an array');
  }
  const registry = createEmptyRegistry({ version: 'candidate', generatedAt: '2026-01-01T00:00:00Z' });
  const gameAssets = registry.assets.get(game)!;
  const ids = new Set<string>();
  const aliases = new Set<string>();
  for (const [index, rawAsset] of assets.entries()) {
    const assetErrors = validateAsset(rawAsset as Asset);
    if (assetErrors.length) {
      throw new Error(
        `Candidate registry failed full validation: asset at index ${index}: ${assetErrors.map(({ message }) => message).join('; ')}`,
      );
    }
    const asset = rawAsset as Asset;
    if (asset.game !== game) throw new Error('Candidate registry failed full validation: mixed game scope');
    if (ids.has(asset.id)) throw new Error(`Candidate registry failed full validation: duplicate ID "${asset.id}"`);
    ids.add(asset.id);
  }
  for (const asset of assets) {
    for (const alias of asset.aliases ?? []) {
      if (aliases.has(alias)) throw new Error(`Candidate registry failed full validation: duplicate alias "${alias}"`);
      aliases.add(alias);
      if (ids.has(alias)) throw new Error(`Candidate registry failed full validation: alias conflicts with asset ID "${alias}"`);
    }
    gameAssets.set(asset.id, asset);
  }

  const semanticErrors = validateRegistry(registry);
  if (semanticErrors.length) {
    throw new Error(`Candidate registry failed full validation: ${semanticErrors.map(({ message }) => message).join('; ')}`);
  }
  for (const asset of assets) {
    const representations: Array<[string, Asset['representation']]> = [
      ['asset representation', asset.representation],
      ...(asset.variants ?? []).map((variant: NonNullable<Asset['variants']>[number]): [string, Asset['representation']] =>
        [`variant "${variant.id}" representation`, variant.representation]),
    ];
    for (const [label, representation] of representations) {
      if ((representation.kind === 'sprite' || representation.kind === 'texture') &&
          (typeof representation.format !== 'string' || representation.format.length === 0)) {
        throw new Error(`Candidate registry failed JSON Schema validation: ${label} format is required`);
      }
    }
  }

  const document = {
    meta: registry.meta,
    assets: Object.fromEntries([...registry.assets].map(([gameId, entries]) => [
      gameId,
      Object.fromEntries(entries),
    ])),
  };
  if (!validateSchema(document)) {
    const details = (validateSchema.errors ?? []).map(({ instancePath, message }) => `${instancePath} ${message}`).join('; ');
    throw new Error(`Candidate registry failed JSON Schema validation: ${details}`);
  }

  const { registry: compiled, errors } = compileRegistry(registry);
  if (errors.length) throw new Error(`Candidate registry failed compilation: ${errors.map(({ message }) => message).join('; ')}`);
  return [...(compiled.assets.get(game)?.values() ?? [])];
}
