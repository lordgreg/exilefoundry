import { describe, expect, it } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import {
  AssetErrorCode,
  validateAsset as vA,
  validateRegistry as vR,
  compileRegistry as cR,
  createEmptyRegistry as crFn,
  addAssetToRegistry,
  assetChecksum,
  resolveAssetByQualifiedId,
  resolveAlias,
  buildRegistry as bR,
  qualifyAssetId,
  parseQualifiedAssetId,
  areSameAsset,
  isQualifiedAssetId,
  assetRegistrySchema,
} from './index';
import type { Asset, AssetRepresentationMeta, AssetRegistry } from './index';
import type { GameId } from '../games/types';

const poe1: GameId = 'poe1';
const poe2: GameId = 'poe2';

const validRepresentation: AssetRepresentationMeta = { kind: 'sprite', size: [64, 64], format: 'png' };

const createAsset = (overrides: Partial<Asset> = {}): Asset => ({
  game: poe1,
  id: 'test-asset',
  name: 'Test Asset',
  description: 'A test asset',
  representation: validRepresentation,
  aliases: [],
  variants: [],
  provenance: { source: 'synthetic' },
  tags: undefined,
  ...overrides,
});

const createPoe1Asset = (overrides: Partial<Asset> = {}): Asset => ({
  ...createAsset(overrides),
  ...overrides,
  game: poe1,
});

const createPoe2Asset = (overrides: Partial<Asset> = {}): Asset => ({
  ...createAsset(overrides),
  ...overrides,
  game: poe2,
});

type ExistingAssets = {
  poe1: Map<string, Asset>;
  poe2: Map<string, Asset>;
};

const buildExistingAssets = (poe1Map: Map<string, Asset> = new Map(), poe2Map: Map<string, Asset> = new Map()): ExistingAssets => ({
  poe1: poe1Map,
  poe2: poe2Map,
});

describe('asset registry: basic utilities', () => {
  it('qualifyAssetId produces game-qualified identifier', () => {
    expect(qualifyAssetId(poe1, 'test')).toBe('poe1:test');
    expect(qualifyAssetId(poe2, 'test')).toBe('poe2:test');
  });

  it('parseQualifiedAssetId parses correctly', () => {
    const result = parseQualifiedAssetId('poe1:test');
    expect(result).toEqual({ game: poe1, id: 'test' });
    expect(parseQualifiedAssetId('invalid')).toBeNull();
    expect(parseQualifiedAssetId('poe3:test')).toBeNull();
  });

  it('areSameAsset detects same vs different', () => {
    expect(areSameAsset([poe1, 'test'], [poe1, 'test'])).toBe(true);
    expect(areSameAsset([poe1, 'test'], [poe1, 'different'])).toBe(false);
    expect(areSameAsset([poe1, 'test'], [poe2, 'test'])).toBe(false);
  });

  it('isQualifiedAssetId recognizes game-qualified identifiers', () => {
    expect(isQualifiedAssetId('poe1:test')).toBe(true);
    expect(isQualifiedAssetId('poe2:test')).toBe(true);
    expect(isQualifiedAssetId('')).toBe(false);
    expect(isQualifiedAssetId('test')).toBe(false);
    expect(isQualifiedAssetId('poe3:test')).toBe(false);
  });
});

describe('asset registry: createEmptyRegistry', () => {
  it('creates an empty registry with meta', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    expect(registry.assets.get(poe1)?.size).toBe(0);
    expect(registry.assets.get(poe2)?.size).toBe(0);
    expect(registry.meta.version).toBe('1.0.0');
    expect(registry.meta.generatedAt).toBe('2024-01-01T00:00:00Z');
    expect(registry.aliasMap.size).toBe(0);
  });
});

describe('asset registry: validateAsset', () => {
  const existing = buildExistingAssets();

  it('accepts a minimal valid asset', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, existing);
    expect(errors).toEqual([]);
  });

  it('requires formats for sprite and texture representations', () => {
    const spriteErrors = vA(
      createAsset({ representation: { kind: 'sprite' } }),
      buildExistingAssets(),
    );
    const textureErrors = vA(
      createAsset({ representation: { kind: 'texture' } }),
      buildExistingAssets(),
    );
    expect(spriteErrors.some((error) => error.code === AssetErrorCode.InvalidRepresentation)).toBe(
      true,
    );
    expect(textureErrors.some((error) => error.code === AssetErrorCode.InvalidRepresentation)).toBe(
      true,
    );
  });

  it('rejects malformed representation sizes and unknown fields', () => {
    const fractionalSize = vA(
      createAsset({
        representation: {
          kind: 'sprite',
          format: 'png',
          size: [32.5, 64] as unknown as readonly [number, number],
        },
      }),
      buildExistingAssets(),
    );
    const unknownField = vA(
      createAsset({
        representation: { ...validRepresentation, url: '/unreviewed.png' } as AssetRepresentationMeta,
      }),
      buildExistingAssets(),
    );
    expect(fractionalSize.some((error) => error.code === AssetErrorCode.InvalidRepresentation)).toBe(
      true,
    );
    expect(unknownField.some((error) => error.code === AssetErrorCode.InvalidRepresentation)).toBe(
      true,
    );
  });

  it('validates representation metadata on variants', () => {
    const errors = vA(
      createAsset({
        variants: [{ id: 'alternate', representation: { kind: 'sprite' } }],
      }),
      buildExistingAssets(),
    );
    expect(errors.some((error) => error.code === AssetErrorCode.InvalidRepresentation)).toBe(true);
  });

  it('rejects variant ids outside the asset identifier pattern', () => {
    const errors = vA(
      createAsset({ variants: [{ id: 'invalid variant', representation: validRepresentation }] }),
      buildExistingAssets(),
    );
    expect(errors.some((error) => error.code === AssetErrorCode.InvalidIdentifier)).toBe(true);
  });

  it('rejects malformed provenance checksums', () => {
    const errors = vA(
      createAsset({ provenance: { source: 'synthetic', checksum: 'not-a-sha256' } }),
      buildExistingAssets(),
    );
    expect(errors.some((error) => error.code === AssetErrorCode.InvalidProvenance)).toBe(true);
  });

  it('rejects asset without game', () => {
    const asset = {
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    } as Asset;
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.MissingRequiredField && e.message.includes('asset.game'))).toBe(true);
  });

  it('rejects asset with invalid game', () => {
    const asset: Asset = {
      game: 'poe3' as GameId,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.InvalidIdentifier)).toBe(true);
  });

  it('rejects asset without id', () => {
    const asset = {
      game: poe1,
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    } as Asset;
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.MissingRequiredField && e.message.includes('asset.id'))).toBe(true);
  });

  it('rejects asset id with invalid characters', () => {
    const asset: Asset = {
      game: poe1,
      id: 'invalid name',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.InvalidIdentifier)).toBe(true);
  });

  it('rejects duplicate id within same game', () => {
    const existing = buildExistingAssets(new Map().set('test', createAsset()), new Map());
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, existing);
    expect(errors.some((e) => e.code === AssetErrorCode.DuplicateId)).toBe(true);
  });

  it('allows same id in different game', () => {
    const existing = buildExistingAssets(new Map(), new Map());
    const asset: Asset = {
      game: poe2,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, existing);
    expect(errors.filter((e) => e.code === AssetErrorCode.DuplicateId).length).toBe(0);
  });

  it('rejects duplicate aliases within same asset', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      aliases: ['same', 'same'],
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.DuplicateAlias)).toBe(true);
  });

  it('rejects duplicate alias against existing asset in same game', () => {
    const existing = buildExistingAssets(
      new Map().set('other', createAsset({ id: 'other', name: 'Other', aliases: [] })),
      new Map()
    );
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      aliases: ['other'],
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, existing);
    expect(errors.some((e) => e.code === AssetErrorCode.DuplicateAlias)).toBe(true);
  });

  it('allows same alias in different game', () => {
    const existing = buildExistingAssets(
      new Map().set('other', createAsset({ id: 'other', name: 'Other', aliases: [] })),
      new Map()
    );
    const asset: Asset = {
      game: poe2,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      aliases: ['other'],
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, existing);
    // Cross-game same alias is allowed
    expect(errors.filter((e) => e.code === AssetErrorCode.DuplicateAlias).length).toBe(0);
  });

  it('validates provenance source is required', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: {} as Asset['provenance'],
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.MissingRequiredField && e.message.includes('provenance.source'))).toBe(true);
  });

  it('rejects missing provenance and blank provenance sources', () => {
    const missingProvenance = createAsset({ provenance: undefined as unknown as Asset['provenance'] });
    expect(vA(missingProvenance, buildExistingAssets()).some(
      (error) => error.code === AssetErrorCode.MissingRequiredField && error.message.includes('provenance'),
    )).toBe(true);

    for (const source of ['', ' \t ']) {
      const errors = vA(createAsset({ provenance: { source } }), buildExistingAssets());
      expect(errors.some(
        (error) => error.code === AssetErrorCode.MissingRequiredField && error.message.includes('provenance.source'),
      )).toBe(true);
    }
  });

  it('validates provenance license field type', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic', license: 123 as any },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.InvalidProvenance)).toBe(true);
  });

  it('accepts provenance license set to unset', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic', license: 'unset' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors).toEqual([]);
  });

  it('validates variant representation kind', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      variants: [{ id: 'v1', representation: { kind: 'invalid-type' as AssetRepresentationMeta['kind'] } }],
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.InvalidRepresentation)).toBe(true);
  });

  it('allows variants with valid representation kinds', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: 'Test',
      representation: validRepresentation,
      variants: [
        { id: 'v1', representation: { kind: 'sprite', size: [64, 64], format: 'png' } },
        { id: 'v2', representation: { kind: 'texture', format: 'webp' } },
      ],
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors).toEqual([]);
  });

  it('rejects asset without name', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test',
      name: '',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const errors = vA(asset, buildExistingAssets());
    expect(errors.some((e) => e.code === AssetErrorCode.MissingRequiredField && e.message.includes('asset.name'))).toBe(true);
  });
});

describe('asset registry JSON schema representation constraints', () => {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(assetRegistrySchema);

  const registryWithRepresentation = (
    game: GameId,
    representation: unknown,
    provenance: unknown = { source: 'synthetic' },
  ) => ({
    meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' },
    assets: {
      [game]: {
        sample: {
          game,
          id: 'sample',
          name: 'Synthetic sample',
          representation,
          provenance,
        },
      },
    },
  });

  it('requires format for sprites and textures in both game schemas', () => {
    for (const game of [poe1, poe2]) {
      expect(validate(registryWithRepresentation(game, { kind: 'sprite' }))).toBe(false);
      expect(validate(registryWithRepresentation(game, { kind: 'texture' }))).toBe(false);
      expect(
        validate(registryWithRepresentation(game, { kind: 'sprite', format: 'png' })),
      ).toBe(true);
    }
  });

  it('rejects whitespace-only formats for primary and variant representations in both game schemas', () => {
    for (const game of [poe1, poe2]) {
      expect(validate(registryWithRepresentation(game, { kind: 'sprite', format: '   ' }))).toBe(false);
      expect(
        validate(
          registryWithRepresentation(game, validRepresentation, undefined),
        ),
      ).toBe(true);
      const registry = registryWithRepresentation(game, validRepresentation);
      const asset = registry.assets[game].sample as { variants?: unknown };
      asset.variants = [{ id: 'alternate', representation: { kind: 'glyph', format: '\t ' } }];
      expect(validate(registry)).toBe(false);
    }
  });

  it('rejects non-positive or fractional dimensions in both game schemas', () => {
    for (const game of [poe1, poe2]) {
      expect(
        validate(
          registryWithRepresentation(game, {
            kind: 'sprite',
            format: 'png',
            size: [32.5, 64],
          }),
        ),
      ).toBe(false);
      expect(
        validate(
          registryWithRepresentation(game, {
            kind: 'sprite',
            format: 'png',
            size: [0, 64],
          }),
        ),
      ).toBe(false);
    }
  });

  it('requires source checksums to be SHA-256 hex strings in both schemas', () => {
    for (const game of [poe1, poe2]) {
      expect(
        validate(
          registryWithRepresentation(game, validRepresentation, {
            source: 'synthetic',
            checksum: 'not-a-sha256',
          }),
        ),
      ).toBe(false);
    }
  });

  it('requires provenance and a non-blank source in both game schemas', () => {
    for (const game of [poe1, poe2]) {
      const missingProvenance = registryWithRepresentation(game, validRepresentation);
      delete (missingProvenance.assets[game].sample as { provenance?: unknown }).provenance;
      expect(validate(missingProvenance)).toBe(false);
      for (const source of ['', ' \t ']) {
        expect(validate(registryWithRepresentation(game, validRepresentation, { source }))).toBe(false);
      }
    }
  });

  it('keeps map-key agreement as a validateRegistry semantic check', () => {
    for (const game of [poe1, poe2]) {
      const registry = registryWithRepresentation(game, validRepresentation) as {
        assets: Record<string, Record<string, { game: GameId; id: string }>>;
      };
      registry.assets[game].sample.game = game === poe1 ? poe2 : poe1;
      expect(validate(registry)).toBe(true);

      const asset = createAsset({ game: game === poe1 ? poe2 : poe1, id: 'sample' });
      const internalRegistry: AssetRegistry = {
        assets: new Map([[game, new Map([['sample', asset]])]]),
        meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' },
        aliasMap: new Map(),
      };
      expect(vR(internalRegistry).some((error) => error.message.includes('does not match registry game'))).toBe(true);
    }
  });

  it('keeps asset id/key agreement as a validateRegistry semantic check', () => {
    const raw = registryWithRepresentation(poe1, validRepresentation) as {
      assets: Record<string, Record<string, { id: string }>>;
    };
    raw.assets.poe1.sample.id = 'different-id';
    expect(validate(raw)).toBe(true);

    const asset = createAsset({ id: 'different-id' });
    const internalRegistry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['sample', asset]])]]),
      meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    expect(vR(internalRegistry).some((error) => error.message.includes('does not match registry key'))).toBe(true);
  });
});

describe('asset registry: validateRegistry', () => {
  it('returns structured errors for malformed aliases during the collision pass', () => {
    const asset = createPoe1Asset({ id: 'malformed', aliases: 123 as unknown as string[] });
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['malformed', asset]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };

    expect(() => vR(registry)).not.toThrow();
    expect(vR(registry)).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'aliases' }),
    ]));
  });

  it('validates an empty registry', () => {
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map()], [poe2, new Map()]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    const errors = vR(registry);
    expect(errors).toEqual([]);
  });

  it('rejects registry with invalid game', () => {
    const registry: AssetRegistry = {
      assets: new Map([[ 'poe3' as GameId, new Map() ]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    const errors = vR(registry);
    expect(errors.some((e) => e.code === AssetErrorCode.InvalidIdentifier && e.message.includes('invalid game'))).toBe(true);
  });

  it('rejects outer game and asset key mismatches for both games', () => {
    for (const [mapGame, assetGame] of [[poe1, poe2], [poe2, poe1]] as const) {
      const mismatchedGame = createAsset({ game: assetGame, id: 'asset' });
      const registry: AssetRegistry = {
        assets: new Map([[mapGame, new Map([['asset', mismatchedGame]])]]),
        meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
        aliasMap: new Map(),
      };
      expect(vR(registry).some((error) => error.message.includes('does not match registry game'))).toBe(true);
      expect(cR(registry).errors.length).toBeGreaterThan(0);
    }

    for (const game of [poe1, poe2]) {
      const asset = createAsset({ game, id: 'asset' });
      const registry: AssetRegistry = {
        assets: new Map([[game, new Map([['different-key', asset]])]]),
        meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
        aliasMap: new Map(),
      };
      expect(vR(registry).some((error) => error.message.includes('does not match registry key'))).toBe(true);
      expect(cR(registry).errors.length).toBeGreaterThan(0);
    }
  });

  it('sorts validation errors independently of map insertion order', () => {
    const first = createPoe1Asset({ id: 'first', name: '' });
    const second = createPoe1Asset({ id: 'second', name: '', representation: { kind: 'sprite' } });
    const createRegistry = (entries: [string, Asset][]): AssetRegistry => ({
      assets: new Map([[poe1, new Map(entries)]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    });
    expect(vR(createRegistry([['first', first], ['second', second]]))).toEqual(
      vR(createRegistry([['second', second], ['first', first]])),
    );
  });

  it('sorts validation errors by locale-independent code-unit order', () => {
    const assets = ['ä', 'a', 'A'].map((id) => createPoe1Asset({ id, name: '' }));
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map(assets.map((asset) => [asset.id, asset]))]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };

    expect(vR(registry).filter((error) => error.code === AssetErrorCode.MissingRequiredField)
      .map((error) => error.id)).toEqual(['A', 'a', 'ä']);
  });

  it('allows same alias in different games (no CrossGameResolution)', () => {
    const poe1Asset = createPoe1Asset({ id: 'a1', aliases: ['test-alias'] });
    const poe2Asset = createPoe2Asset({ id: 'a2', aliases: ['test-alias'] });

    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['a1', poe1Asset]])], [poe2, new Map([['a2', poe2Asset]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map([['test-alias', [poe1, 'a1']], ['test-alias', [poe2, 'a2']]]),
    };
    const errors = vR(registry);
    const crossGameErrors = errors.filter((e) => e.code === AssetErrorCode.CrossGameResolution);
    expect(crossGameErrors.length).toBe(0);
  });

  it('detects duplicate aliases across assets in same game', () => {
    const poe1Asset1 = createPoe1Asset({ id: 'a1', aliases: ['shared-alias'] });
    const poe1Asset2 = createPoe1Asset({ id: 'a2', aliases: ['shared-alias'] });

    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['a1', poe1Asset1], ['a2', poe1Asset2]])], [poe2, new Map()]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    const errors = vR(registry);
    expect(errors.some((e) => e.code === AssetErrorCode.DuplicateAlias)).toBe(true);
  });

  it('does not use mismatched registry entries in duplicate checks', () => {
    const invalid = createPoe1Asset({ id: 'different', aliases: [] });
    const valid = createPoe1Asset({ id: 'different', aliases: [] });
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['wrong-key', invalid], ['different', valid]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    const errors = vR(registry);
    expect(errors.filter((error) => error.code === AssetErrorCode.DuplicateId)).toEqual([]);
    expect(errors.filter((error) => error.message.includes('does not match registry key'))).toHaveLength(1);
  });

  it('rejects aliases colliding with canonical ids once, regardless of entry order', () => {
    const aliasOwner = createPoe1Asset({ id: 'owner', aliases: ['canonical'] });
    const canonical = createPoe1Asset({ id: 'canonical', aliases: [] });
    for (const entries of [
      [['owner', aliasOwner], ['canonical', canonical]],
      [['canonical', canonical], ['owner', aliasOwner]],
    ] as [string, Asset][][]) {
      const registry: AssetRegistry = {
        assets: new Map([[poe1, new Map(entries)]]),
        meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
        aliasMap: new Map(),
      };
      expect(vR(registry).filter(
        (error) => error.code === AssetErrorCode.DuplicateAlias && error.alias === 'canonical',
      )).toHaveLength(1);
    }
  });

  it('rejects an alias equal to its own canonical id', () => {
    const asset = createPoe1Asset({ id: 'self', aliases: ['self'] });
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['self', asset]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };

    expect(vR(registry)).toEqual([
      expect.objectContaining({
        code: AssetErrorCode.DuplicateAlias,
        alias: 'self',
        game: poe1,
        message: 'alias "self" conflicts with an asset id within game poe1',
      }),
    ]);
  });

  it('allows the same alias across games as game-scoped data', () => {
    const first = createPoe1Asset({ id: 'a1', aliases: ['shared'] });
    const second = createPoe2Asset({ id: 'a2', aliases: ['shared'] });
    const registry: AssetRegistry = {
      assets: new Map([[poe1, new Map([['a1', first]])], [poe2, new Map([['a2', second]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    };
    expect(vR(registry).filter((e) => e.code === AssetErrorCode.DuplicateAlias)).toEqual([]);
  });
});

describe('asset registry: addAssetToRegistry', () => {
  it('returns structured errors for malformed runtime assets without mutating maps', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const existing = createPoe1Asset({ id: 'existing', aliases: ['kept'] });
    registry.assets.get(poe1)!.set(existing.id, existing);
    registry.aliasMap.set('kept', [poe1, existing.id]);
    const beforeAssets = new Map([...registry.assets].map(([game, assets]) => [game, new Map(assets)]));
    const beforeAliases = new Map(registry.aliasMap);
    const malformed = [
      { ...createPoe1Asset(), id: 17 },
      { ...createPoe1Asset(), aliases: [42] },
      { ...createPoe1Asset(), variants: [{ id: 'v', representation: validRepresentation, isDefault: 1 }] },
      { ...createPoe1Asset(), provenance: { source: 'test', sourceVersion: 2 } },
      { ...createPoe1Asset(), game: 'constructor' },
    ];

    for (const asset of malformed) {
      expect(() => addAssetToRegistry(registry, asset as unknown as Asset)).not.toThrow();
      expect(addAssetToRegistry(registry, asset as unknown as Asset)).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: expect.any(String) })]),
      );
      expect(registry.assets).toEqual(beforeAssets);
      expect(registry.aliasMap).toEqual(beforeAliases);
    }
  });

  it('leaves maps unchanged when any alias conflicts', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const existing = createPoe1Asset({ id: 'existing', aliases: ['taken'] });
    registry.assets.get(poe1)!.set(existing.id, existing);
    registry.aliasMap.set('taken', [poe1, 'existing']);
    const assetsBefore = new Map([...registry.assets].map(([game, assets]) => [game, new Map(assets)]));
    const aliasesBefore = new Map(registry.aliasMap);
    const errors = addAssetToRegistry(registry, createPoe1Asset({
      id: 'new', aliases: ['fresh', 'taken'],
    }));
    expect(errors.some((e) => e.code === AssetErrorCode.DuplicateAlias)).toBe(true);
    expect(registry.assets).toEqual(assetsBefore);
    expect(registry.aliasMap).toEqual(aliasesBefore);
  });

  it('rejects same-game alias collisions without mutating either map', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const existing = createPoe1Asset({ id: 'existing', aliases: ['shared'] });
    registry.assets.get(poe1)!.set(existing.id, existing);
    registry.aliasMap.set('shared', [poe1, existing.id]);
    const beforeAssets = new Map([...registry.assets].map(([game, assets]) => [game, new Map(assets)]));
    const beforeAliases = new Map(registry.aliasMap);

    expect(addAssetToRegistry(registry, createPoe1Asset({ id: 'other', aliases: ['shared'] }))).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: AssetErrorCode.DuplicateAlias })]),
    );
    expect(registry.assets).toEqual(beforeAssets);
    expect(registry.aliasMap).toEqual(beforeAliases);
  });

  it('rejects an id that collides with an existing same-game alias without mutation', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const existing = createPoe1Asset({ id: 'existing', aliases: ['reserved-id'] });
    registry.assets.get(poe1)!.set(existing.id, existing);
    registry.aliasMap.set('reserved-id', [poe1, existing.id]);
    const beforeAssets = new Map([...registry.assets].map(([game, assets]) => [game, new Map(assets)]));
    const beforeAliases = new Map(registry.aliasMap);

    expect(addAssetToRegistry(registry, createPoe1Asset({ id: 'reserved-id' }))).toEqual([
      expect.objectContaining({
        code: AssetErrorCode.DuplicateAlias,
        alias: 'reserved-id',
        game: poe1,
        message: 'asset id "reserved-id" conflicts with an existing alias within game poe1',
      }),
    ]);
    expect(registry.assets).toEqual(beforeAssets);
    expect(registry.aliasMap).toEqual(beforeAliases);
  });

  it('allows cross-game aliases but resolves ambiguous aliases to null', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    expect(addAssetToRegistry(registry, createPoe1Asset({ id: 'one', aliases: ['shared'] }))).toEqual([]);
    expect(registry.aliasMap.get('shared')).toEqual([poe1, 'one']);
    expect(addAssetToRegistry(registry, createPoe2Asset({ id: 'two', aliases: ['shared'] }))).toEqual([]);
    expect(registry.aliasMap.has('shared')).toBe(false);
    expect(resolveAlias(registry, 'shared')).toBeNull();
  });

  it('indexes a unique alias after adding its asset', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    expect(
      addAssetToRegistry(registry, createPoe1Asset({ id: 'one', aliases: ['one-old-name'] })),
    ).toEqual([]);
    expect(registry.aliasMap.get('one-old-name')).toEqual([poe1, 'one']);
    expect(resolveAlias(registry, 'one-old-name')).toEqual([poe1, 'one']);
  });
});

describe('asset registry: compileRegistry', () => {
  it('compiles registries with omitted game maps into writable registries', () => {
    const meta = { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' };
    const registries: AssetRegistry[] = [
      { assets: new Map(), meta, aliasMap: new Map() },
      { assets: new Map([[poe1, new Map()]]), meta, aliasMap: new Map() },
    ];

    for (const registry of registries) {
      const { registry: compiled, errors } = cR(registry);
      expect(errors).toEqual([]);
      expect(compiled.assets.has(poe1)).toBe(true);
      expect(compiled.assets.has(poe2)).toBe(true);
      expect(addAssetToRegistry(compiled, createPoe2Asset({ id: 'poe2-added' }))).toEqual([]);
    }
  });

  it('returns structured errors for malformed runtime registry metadata', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.meta.version = 2 as unknown as string;
    expect(() => cR(registry)).not.toThrow();
    expect(cR(registry).errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'meta.version' }),
    ]));
  });

  it('keeps empty game maps usable after compiling empty and single-game registries', () => {
    const meta = { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' };
    const empty = cR(crFn(meta)).registry;
    expect(addAssetToRegistry(empty, createPoe1Asset({ id: 'one' }))).toEqual([]);
    expect(addAssetToRegistry(cR(empty).registry, createPoe2Asset({ id: 'two' }))).toEqual([]);

    const poe1Only = crFn(meta);
    expect(addAssetToRegistry(poe1Only, createPoe1Asset({ id: 'first' }))).toEqual([]);
    const compiledPoe1 = cR(poe1Only).registry;
    expect(addAssetToRegistry(compiledPoe1, createPoe2Asset({ id: 'second' }))).toEqual([]);
    expect(cR(compiledPoe1).registry.assets.get(poe2)?.has('second')).toBe(true);
  });

  it('produces deterministic output', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const a1 = createPoe1Asset({ id: 'first', aliases: ['z-alias'], name: 'First' });
    const a2 = createPoe1Asset({ id: 'second', aliases: ['a-alias'], name: 'Second' });
    registry.assets.get('poe1')!.set('first', a1);
    registry.assets.get('poe1')!.set('second', a2);

    const result1 = cR(registry);
    const result2 = cR(registry);
    // result1 and result2 are both { registry: AssetRegistry, errors: AssetError[] }
    expect(result1.errors).toEqual([]);
    expect(result2.errors).toEqual([]);
    // Access the registry property directly
    expect(result1.registry.assets.get('poe1')?.get('first')?.aliases).toEqual(result2.registry.assets.get('poe1')?.get('first')?.aliases);
    expect(result1.registry.assets.get('poe1')?.get('second')?.aliases).toEqual(result2.registry.assets.get('poe1')?.get('second')?.aliases);
  });

  it('serializes nested metadata identically when input property order differs', () => {
    const meta = { generatedAt: '2024-01-01T00:00:00Z', version: '1.0.0', sourceTree: 'fixture' };
    const firstAsset = createPoe1Asset({
      id: 'nested',
      representation: { format: 'png', size: [64, 64], kind: 'sprite' },
      variants: [{
        isDefault: true,
        representation: { format: 'webp', kind: 'texture', size: [32, 32] },
        id: 'small',
      }],
      provenance: {
        retrievedAt: '2024-01-01T00:00:00Z',
        license: 'unset',
        checksum: 'a'.repeat(64),
        sourceVersion: '1',
        source: 'synthetic',
      },
    });
    const secondAsset = createPoe1Asset({
      id: 'nested',
      representation: { kind: 'sprite', size: [64, 64], format: 'png' },
      variants: [{
        id: 'small',
        representation: { kind: 'texture', size: [32, 32], format: 'webp' },
        isDefault: true,
      }],
      provenance: {
        source: 'synthetic',
        sourceVersion: '1',
        checksum: 'a'.repeat(64),
        license: 'unset',
        retrievedAt: '2024-01-01T00:00:00Z',
      },
    });
    const make = (asset: Asset) => {
      const registry = crFn(meta);
      registry.assets.get(poe1)!.set(asset.id, asset);
      return cR(registry).registry;
    };
    const serialize = (registry: AssetRegistry) => JSON.stringify({
      meta: registry.meta,
      assets: [...registry.assets].map(([game, assets]) => [game, [...assets]]),
    });

    expect(serialize(make(firstAsset))).toBe(serialize(make(secondAsset)));
  });

  it('sorts assets by game then id', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const zAsset: Asset = {
      game: poe1, id: 'z-asset', name: 'Z',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const aAsset: Asset = {
      game: poe1, id: 'a-asset', name: 'A',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    const z2Asset: Asset = {
      game: poe2, id: 'z-asset', name: 'Z',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
    };
    registry.assets.get('poe1')!.set(zAsset.id, zAsset);
    registry.assets.get('poe1')!.set(aAsset.id, aAsset);
    registry.assets.get('poe2')!.set(z2Asset.id, z2Asset);

    const result = cR(registry);
    expect(result.errors).toEqual([]);
    const poe1Ids = Array.from(result.registry.assets.get('poe1')!.keys());
    expect(poe1Ids).toEqual(['a-asset', 'z-asset']);
  });

  it('sorts aliases within each asset', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const asset = createPoe1Asset({ id: 'test', aliases: ['z-alias', 'a-alias'] });
    registry.assets.get('poe1')!.set('test', asset);

    const result = cR(registry);
    expect(result.errors).toEqual([]);
    expect(result.registry.assets.get('poe1')?.get('test')?.aliases).toEqual(['a-alias', 'z-alias']);
  });

  it('sorts variants by id', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const asset = createPoe1Asset({
      id: 'test',
      variants: [
        { id: 'z-variant', representation: validRepresentation },
        { id: 'a-variant', representation: validRepresentation },
      ],
    });
    registry.assets.get('poe1')!.set('test', asset);

    const result = cR(registry);
    expect(result.errors).toEqual([]);
    expect(result.registry.assets.get('poe1')?.get('test')?.variants?.map((v) => v.id)).toEqual(['a-variant', 'z-variant']);
  });

  it('sorts variant IDs with locale-independent ordering', () => {
    const first = createPoe1Asset({
      id: 'test',
      variants: ['a', 'A', 'z', 'Z'].map((id) => ({ id, representation: validRepresentation })),
    });
    const second = { ...first, variants: [...first.variants!].reverse() };
    const makeRegistry = (asset: Asset): AssetRegistry => ({
      assets: new Map([[poe1, new Map([['test', asset]])]]),
      meta: { version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' },
      aliasMap: new Map(),
    });
    expect(cR(makeRegistry(first)).registry.assets.get(poe1)?.get('test')?.variants?.map((v) => v.id))
      .toEqual(cR(makeRegistry(second)).registry.assets.get(poe1)?.get('test')?.variants?.map((v) => v.id));
    expect(cR(makeRegistry(first)).registry.assets.get(poe1)?.get('test')?.variants?.map((v) => v.id))
      .toEqual(['A', 'Z', 'a', 'z']);
  });

  it('rebuilds aliases and drops stale alias map entries', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.aliasMap.set('stale-alias', [poe1, 'missing']);
    registry.aliasMap.set('not-an-alias', [poe1, 'asset']);
    registry.assets.get(poe1)!.set('asset', createPoe1Asset({ id: 'asset', aliases: ['current-alias'] }));
    const compiled = cR(registry).registry;
    expect(compiled.aliasMap).toEqual(new Map([['current-alias', [poe1, 'asset']]]));

    const empty = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    empty.aliasMap.set('stale-alias', [poe1, 'missing']);
    expect(cR(empty).registry.aliasMap.size).toBe(0);
  });

  it('computes deterministic asset checksum', () => {
    const asset: Asset = {
      game: poe1,
      id: 'test-asset',
      name: 'Test',
      representation: { kind: 'sprite', size: [64, 64], format: 'png' },
      aliases: ['alias1', 'alias2'],
      variants: [{ id: 'v1', representation: validRepresentation }],
      provenance: { source: 'synthetic', sourceVersion: '1.0', checksum: 'abc123', license: 'MIT' },
    };
    const aliasesBefore = [...asset.aliases!];
    const variantsBefore = [...asset.variants!];
    const c1 = assetChecksum(asset);
    const c2 = assetChecksum(asset);
    expect(c1).toEqual(c2);
    expect(asset.aliases).toEqual(aliasesBefore);
    expect(asset.variants).toEqual(variantsBefore);
    expect(
      assetChecksum({
        ...asset,
        representation: { kind: 'sprite', size: [32, 64], format: 'png' },
      }),
    ).not.toEqual(c1);
  });
});

describe('asset registry: resolveAssetByQualifiedId', () => {
  it('resolves asset by game-qualified id', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.assets.get('poe1')!.set('test', createPoe1Asset({ id: 'test', name: 'Test' }));
    const result = resolveAssetByQualifiedId(registry, 'poe1:test');
    expect(result).not.toBeNull();
    expect(result?.id).toBe('test');
    expect(result?.game).toBe('poe1');
  });

  it('returns null for wrong game', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.assets.get('poe1')!.set('test', createPoe1Asset({ id: 'test', name: 'Test' }));
    const result = resolveAssetByQualifiedId(registry, 'poe2:test');
    expect(result).toBeNull();
  });

  it('returns null for unknown id', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const result = resolveAssetByQualifiedId(registry, 'poe1:unknown');
    expect(result).toBeNull();
  });

  it('returns null for invalid format', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const result1 = resolveAssetByQualifiedId(registry, 'invalid');
    const result2 = resolveAssetByQualifiedId(registry, 'poe3:test');
    expect(result1).toBeNull();
    expect(result2).toBeNull();
  });
});

describe('asset registry: resolveAlias', () => {
  it('resolves alias to (game, id)', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.assets.get('poe1')!.set(
      'test',
      createPoe1Asset({ id: 'test', name: 'Test', aliases: ['my-alias'] }),
    );
    registry.aliasMap.set('my-alias', [poe1, 'test']);
    const result = resolveAlias(registry, 'my-alias');
    expect(result).toEqual([poe1, 'test']);
  });

  it('rejects stale alias map entries that are not declared on their target', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    registry.assets.get('poe1')!.set('test', createPoe1Asset({ id: 'test', aliases: [] }));
    registry.aliasMap.set('stale-alias', [poe1, 'test']);
    expect(resolveAlias(registry, 'stale-alias')).toBeNull();
  });

  it('returns null for unknown alias', () => {
    const registry = crFn({ version: '1.0.0', generatedAt: '2024-01-01T00:00:00Z' });
    const result = resolveAlias(registry, 'unknown-alias');
    expect(result).toBeNull();
  });
});

describe('asset registry: buildRegistry', () => {
  it('rejects malformed raw runtime fields with structured errors', () => {
    const { registry, errors } = bR([{
      ...createPoe1Asset(),
      id: 17,
    }] as unknown as Parameters<typeof bR>[0]);
    expect(errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'id' }),
    ]));
    expect(registry.assets.get(poe1)?.size).toBe(0);
  });

  it('builds a registry from raw assets', () => {
    const rawAssets = [
      { game: poe1, id: 'gem', name: 'Gem', representation: validRepresentation, provenance: { source: 'synthetic' } },
    ];
    const { registry, errors: buildErrors } = bR(rawAssets);
    expect(buildErrors).toEqual([]);
    expect(registry.assets.get(poe1)?.has('gem')).toBe(true);
  });

  it('rejects build when asset has validation errors', () => {
    const rawAssets = [
      { game: poe1, id: 'invalid name', name: 'Gem', representation: validRepresentation, provenance: { source: 'synthetic' } },
    ];
    const { registry, errors: buildErrors } = bR(rawAssets);
    expect(buildErrors.length).toBeGreaterThan(0);
    expect(registry.assets.get(poe1)?.has('invalid name')).toBe(false);
  });

  it('recompiles for deterministic ordering', () => {
    const rawAssets = [
      { game: poe1, id: 'z-asset', name: 'Z', representation: validRepresentation, provenance: { source: 'synthetic' } },
      { game: poe1, id: 'a-asset', name: 'A', representation: validRepresentation, provenance: { source: 'synthetic' } },
    ];
    const { registry, errors: buildErrors } = bR(rawAssets);
    expect(buildErrors).toEqual([]);
    const result = cR(registry);
    expect(result.errors).toEqual([]);
    const poe1Ids = Array.from(result.registry.assets.get(poe1)!.keys());
    expect(poe1Ids).toEqual(['a-asset', 'z-asset']);
  });
});

describe('asset registry: synthetic fixtures only', () => {
  it('uses only synthetic test fixtures without real asset records', () => {
    const syntheticAsset: Asset = {
      game: poe1,
      id: 'synthetic-test',
      name: 'Synthetic Test',
      representation: validRepresentation,
      provenance: { source: 'synthetic' },
      aliases: [],
      variants: [],
      tags: [],
    };
    const errors = vA(syntheticAsset, buildExistingAssets());
    expect(errors).toEqual([]);
  });
});
