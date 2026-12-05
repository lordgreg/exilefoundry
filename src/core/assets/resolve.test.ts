import { describe, expect, it } from 'vitest';
import { createEmptyRegistry } from './compile';
import { locatorKey, type AssetLocator, type AssetPolicy } from './permissions';
import { localAssetUrl, resolveAsset } from './resolve';
import {
  constructResolvedDescriptor,
  locatorCandidates,
  selectValidatedRepresentation,
} from './resolve-internals';

const request = {
  game: 'poe1' as const,
  entityType: 'item',
  canonicalId: 'iron-sword',
  alt: 'Iron sword',
  operations: ['access', 'display'] as const,
};

function setup(representation: unknown = { kind: 'sprite', format: 'png' }) {
  const registry = createEmptyRegistry({ version: '1', generatedAt: 'test' });
  registry.assets.get('poe1')!.set('iron-sword', {
    game: 'poe1',
    id: 'iron-sword',
    name: 'Iron sword',
    representation: representation as { kind: 'sprite' },
    provenance: { source: 'ggg' },
  });
  const locator: AssetLocator = {
    game: 'poe1',
    entityType: 'item',
    canonicalId: 'iron-sword',
    registryAssetId: 'iron-sword',
    local: { path: 'assets/sword.png', source: 'ggg' },
    remote: { url: 'https://untrusted.invalid/sword.png', source: 'ggg' },
  };
  return { registry, locators: new Map([[locatorKey('poe1', 'item', 'iron-sword'), locator]]) };
}

describe('asset resolver', () => {
  it('constructs successful descriptors with canonical IDs and the selected representation', () => {
    const representation = selectValidatedRepresentation(
      { kind: 'sprite', format: 'png' },
      [{ id: 'large', representation: { kind: 'texture', format: 'webp', size: [128, 128] } }],
      'large',
    );
    expect(representation).toEqual({ kind: 'texture', format: 'webp', size: [128, 128] });
    const descriptor = constructResolvedDescriptor(
      { kind: 'local', path: 'assets/sword-large.webp' },
      'poe1',
      'item',
      'iron-sword',
      'Iron sword',
      representation!,
    );
    expect(descriptor).toMatchObject({
      kind: 'local',
      canonicalId: 'iron-sword',
      representation,
      localPath: 'assets/sword-large.webp',
    });
  });

  it('does not fall back for missing or invalid variant representations', () => {
    const primary = { kind: 'sprite', format: 'png' };
    const variants = [
      { id: 'broken', representation: { kind: 'texture' } },
    ];
    expect(selectValidatedRepresentation(primary, variants, 'missing')).toBeUndefined();
    expect(selectValidatedRepresentation(primary, variants, 'broken')).toBeUndefined();
    expect(selectValidatedRepresentation(primary, variants, undefined)).toEqual(primary);
  });

  it('uses a placeholder with an empty real-source policy', () => {
    const { registry, locators } = setup();
    const result = resolveAsset(registry, locators, request);
    expect(result.descriptor.kind).toBe('placeholder');
    expect(result.decisions.every((decision) => decision.state === 'unresolved')).toBe(true);
  });

  it('fails closed for empty or invalid operation requests', () => {
    const { registry, locators } = setup();
    expect(resolveAsset(registry, locators, { ...request, operations: [] }).descriptor.kind)
      .toBe('placeholder');
    expect(resolveAsset(registry, locators, {
      ...request,
      operations: ['execute'] as never,
    }).descriptor.kind).toBe('placeholder');
  });

  it('does not resolve a local asset for a sparse operation request with the empty trusted policy', () => {
    const { registry, locators } = setup();
    const result = resolveAsset(registry, locators, {
      ...request,
      operations: new Array(1) as never,
    });

    expect(result.descriptor.kind).toBe('placeholder');
    expect(result.descriptor).not.toHaveProperty('localPath');
    expect(result.descriptor).not.toHaveProperty('remoteUrl');
  });

  it('keeps candidate kinds internal when locator data includes a kind property', () => {
    const candidates = locatorCandidates({
      local: { path: 'assets/sword.png', source: 'ggg', kind: 'remote' } as never,
      remote: { url: 'https://art.example/sword.png', source: 'ggg', kind: 'local' } as never,
    });

    expect(candidates.map(({ kind }) => kind)).toEqual(['local', 'remote']);
  });

  it.each([null, undefined, 'display', { operation: 'display' }])(
    'fails closed for malformed operation payload %#',
    (operations) => {
      const { registry, locators } = setup();
      expect(() => resolveAsset(registry, locators, {
        ...request,
        operations: operations as never,
      })).not.toThrow();
      const result = resolveAsset(registry, locators, {
        ...request,
        operations: operations as never,
      });
      expect(result.descriptor.kind).toBe('placeholder');
      expect(result.decisions).toEqual([]);
    },
  );

  it('requires an exact game/entity/canonical-ID locator', () => {
    const { registry } = setup();
    const result = resolveAsset(registry, new Map(), request);
    expect(result.descriptor.kind).toBe('placeholder');
  });

  it('rejects malformed registry representations at the resolver boundary', () => {
    const { registry, locators } = setup({ kind: 'surprise' });
    const result = resolveAsset(registry, locators, request);
    expect(result.descriptor.kind).toBe('placeholder');
    expect(result.descriptor.reason).toContain('invalid representation');
  });

  it('selects and validates named representations without falling back', () => {
    const { registry, locators } = setup();
    const asset = registry.assets.get('poe1')!.get('iron-sword')!;
    asset.variants = [
      { id: 'large', representation: { kind: 'texture', format: 'webp' } },
      { id: 'broken', representation: { kind: 'sprite' } },
    ];

    // The empty trusted policy still blocks all real candidates, proving valid selection
    // passes representation validation before the licensing gate.
    const valid = resolveAsset(registry, locators, { ...request, variantId: 'large' });
    expect(valid.descriptor.reason).toContain('permission');

    const missing = resolveAsset(registry, locators, { ...request, variantId: 'missing' });
    expect(missing.descriptor.kind).toBe('placeholder');
    expect(missing.descriptor.reason).toContain('variant is missing');

    const malformed = resolveAsset(registry, locators, { ...request, variantId: 'broken' });
    expect(malformed.descriptor.kind).toBe('placeholder');
    expect(malformed.descriptor.reason).toContain('variant is missing');

    // No selector retains the primary representation as the compatibility default.
    expect(resolveAsset(registry, locators, request).descriptor.reason).toContain('permission');
  });

  it('resolves aliases within the requested game, without relying on the global alias map', () => {
    const { registry, locators } = setup();
    const poe1Asset = registry.assets.get('poe1')!.get('iron-sword')!;
    poe1Asset.aliases = ['old-iron-sword'];
    const result = resolveAsset(registry, locators, { ...request, canonicalId: 'old-iron-sword' });
    expect(result.descriptor.canonicalId).toBe('iron-sword');

    registry.assets.get('poe2')!.set('poe2-sword', {
      ...poe1Asset,
      game: 'poe2',
      id: 'poe2-sword',
      aliases: ['old-iron-sword'],
    });
    const wrongGame = resolveAsset(registry, locators, {
      ...request,
      game: 'poe2',
      canonicalId: 'old-iron-sword',
    });
    expect(wrongGame.descriptor.kind).toBe('placeholder');
    expect(wrongGame.descriptor.canonicalId).toBe('poe2-sword');
  });

  it('ignores fabricated caller policy and evidence for a real-source candidate', () => {
    const { registry, locators } = setup();
    const policy: AssetPolicy = new Map([['ggg', {
      source: 'ggg',
      decisions: {
        access: { state: 'allowed', evidenceRef: 'review-1' },
        display: { state: 'allowed', evidenceRef: 'review-1' },
      },
    }]]);
    const invokeWithUntrustedExtraArgument = resolveAsset as (...args: unknown[]) => ReturnType<typeof resolveAsset>;
    const result = invokeWithUntrustedExtraArgument(registry, locators, request, policy);
    expect(result.descriptor.kind).toBe('placeholder');
    expect(result.decisions.every((decision) => decision.state === 'unresolved')).toBe(true);
  });

  it('does not expose local or remote artwork for unknown sources or unauthorized operations', () => {
    const { registry, locators } = setup();
    const locator = locators.get(locatorKey('poe1', 'item', 'iron-sword'))!;
    locator.local = { path: 'private/sword.png', source: 'unknown-source' };
    locator.remote = { url: 'https://art.example/sword.png', source: 'unknown-source' };

    const result = resolveAsset(registry, locators, request);
    expect(result.descriptor).toMatchObject({
      kind: 'placeholder',
      canonicalId: 'iron-sword',
      reason: expect.stringContaining('permission'),
    });
    expect(result.descriptor).not.toHaveProperty('localPath');
    expect(result.descriptor).not.toHaveProperty('localUrl');
    expect(result.descriptor).not.toHaveProperty('remoteUrl');
    expect(result.descriptor).not.toHaveProperty('representation');
    expect(result.decisions.every((decision) => decision.state !== 'allowed')).toBe(true);
  });

  it('keeps unauthorized placeholders deterministic and independent of artwork URLs', () => {
    const first = setup();
    const firstResult = resolveAsset(first.registry, first.locators, request);
    const second = setup();
    const locator = second.locators.get(locatorKey('poe1', 'item', 'iron-sword'))!;
    locator.local = { path: 'other/sword.png', source: 'ggg' };
    locator.remote = { url: 'https://different.example/sword.png', source: 'ggg' };
    const secondResult = resolveAsset(second.registry, second.locators, request);

    expect(firstResult.descriptor).toEqual(secondResult.descriptor);
    expect(resolveAsset(first.registry, first.locators, request).descriptor)
      .toEqual(firstResult.descriptor);
    expect(firstResult.descriptor).not.toHaveProperty('remoteUrl');
    expect(firstResult.descriptor).not.toHaveProperty('localPath');
  });

  it('constructs local URLs under root and non-root Vite bases', () => {
    expect(localAssetUrl('/', 'assets/sword.png')).toBe('/assets/sword.png');
    expect(localAssetUrl('/exilefoundry/', 'assets/sword.png'))
      .toBe('/exilefoundry/assets/sword.png');
  });

  it.each(['/etc/passwd', '../secret.png', 'assets/../secret.png', './asset.png', 'assets//x.png', 'assets\\x.png'])(
    'rejects unsafe local path %s',
    (path) => {
      expect(() => localAssetUrl('/exilefoundry/', path)).toThrow();
    },
  );

  it.each([
    { kind: 'sprite' },
    { kind: 'texture', format: '' },
    { kind: 'sprite', format: 'png', size: [32] },
    { kind: 'sprite', format: 'png', size: [32, -1] },
    { kind: 'sprite', format: 'png', size: [32.5, 64] },
    { kind: 'glyph', format: 'svg', unexpected: true },
  ])('rejects malformed representation %#', (representation) => {
    const { registry, locators } = setup(representation);
    expect(resolveAsset(registry, locators, request).descriptor.kind).toBe('placeholder');
  });

  it('does not resolve an asset from another game', () => {
    const { registry } = setup();
    registry.assets.get('poe2')!.set('iron-sword', {
      ...registry.assets.get('poe1')!.get('iron-sword')!,
      game: 'poe2',
    });
    const wrongGame = { ...request, game: 'poe2' as const };
    const result = resolveAsset(registry, new Map(), wrongGame);
    expect(result.descriptor.game).toBe('poe2');
    expect(result.descriptor.kind).toBe('placeholder');
  });
});
