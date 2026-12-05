import { describe, expect, it } from 'vitest';
import { poe1FixtureProvider } from './providers/poe1/fixture-provider';
import { createPoe2FixtureProvider } from './providers/poe2/fixture';
import type { Asset } from './types';
import type { Poe2Fixture } from './providers/poe2/types';
import type { SyncMode, SyncProvider } from './sync';
import { planAssetSync, runFixtureSync } from './sync';
import { runFixtureSyncInput } from './fixture-runner';
import fixtureData from './providers/poe2/__fixtures__/synthetic-assets.json' with { type: 'json' };
import poe2CanonicalInventory from './providers/poe2/__fixtures__/synthetic-inventory.json' with { type: 'json' };
import poe1FixtureData from './providers/poe1/fixtures/synthetic-assets.json' with { type: 'json' };
import poe1CanonicalInventory from './providers/poe1/fixtures/canonical-inventory.json' with { type: 'json' };

const poe2Fixture = fixtureData as Poe2Fixture;
const poe2Import = createPoe2FixtureProvider(poe2Fixture).load();
const poe1Inventory = poe1CanonicalInventory as { expectedIds: string[]; mappings: Record<string, string> };
const poe1Records = (poe1FixtureData as { records: Parameters<typeof poe1FixtureProvider.ingest>[0] }).records;
const poe1Import = poe1FixtureProvider.ingest(poe1Records, poe1Inventory.mappings);

function syncProvider(
  game: 'poe1' | 'poe2',
  providerId: string,
  assets: readonly Asset[],
  expectedIds: readonly string[],
): SyncProvider {
  return {
    game,
    providerId,
    source: 'synthetic-fixture',
    sourceVersion: '1',
    fixtureOnly: true,
    loadSync(mode: SyncMode) {
      return { mode, assets, expectedIds, inventoryComplete: true };
    },
  };
}

const fixtureProvider = syncProvider('poe2', 'synthetic-poe2-fixture', poe2Import.assets, poe2Import.coverage.expected);
const poe1SyncProvider = syncProvider(
  'poe1',
  'synthetic-poe1-fixture',
  poe1Import.assets,
  poe1Inventory.expectedIds,
);
const prior: Asset = {
  ...fixtureProvider.loadSync('full').assets[0],
  provenance: { source: 'old-fixture', sourceVersion: '0', license: 'unset' },
};

describe('offline asset synchronization planning', () => {
  it('uses the committed PoE 2 inventory as the independent expected-ID source', () => {
    const inventory = poe2CanonicalInventory as { expectedIds: readonly string[] };
    expect(poe2Import.coverage.expected).toEqual([...inventory.expectedIds].sort());
  });

  it('runs only registered fixture providers and validates optional snapshots without mutation', () => {
    const snapshot = JSON.stringify([prior]);
    const stateBefore = snapshot;
    const output = runFixtureSyncInput({
      providerType: fixtureProvider.providerId,
      mode: 'full',
      fixtureAssets: fixtureProvider.loadSync('full').assets,
      expectedIds: fixtureProvider.loadSync('full').expectedIds,
      inventoryComplete: true,
      currentSnapshot: snapshot,
    }, { [fixtureProvider.providerId]: fixtureProvider });
    expect(JSON.parse(output).dryRun).toBe(true);
    expect(snapshot).toBe(stateBefore);
    expect(() => runFixtureSyncInput({
      providerType: 'untrusted', mode: 'full', fixtureAssets: [], expectedIds: [],
      inventoryComplete: true,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('Unknown fixture provider type');
    const inheritedProviders = Object.create({
      [fixtureProvider.providerId]: fixtureProvider,
    }) as Readonly<Record<string, SyncProvider>>;
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId,
      mode: 'full',
      fixtureAssets: [],
      expectedIds: [],
      inventoryComplete: true,
    }, inheritedProviders)).toThrow('Unknown fixture provider type');
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: [], expectedIds: [],
      inventoryComplete: true, currentSnapshot: '{',
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('malformed JSON');
  });

  it('proposes removals only for complete validated independent full snapshots', () => {
    const independent = { ...fixtureProvider, fixtureOnly: false };
    const fullInput = fixtureProvider.loadSync('full');
    const missingAsset = fullInput.assets[0];
    const remaining = fullInput.assets.slice(1);
    const completeFull = { ...fullInput, assets: remaining, expectedIds: remaining.map(({ id }) => id), inventoryComplete: true };
    expect(planAssetSync(fullInput.assets, completeFull, independent).changes.remove).toContain(missingAsset.id);
    expect(planAssetSync(fullInput.assets, { ...completeFull, mode: 'incremental' }, independent).changes.remove).toEqual([]);
    expect(planAssetSync(fullInput.assets, { ...completeFull, inventoryComplete: false }, independent).changes.remove).toEqual([]);
    expect(planAssetSync(fullInput.assets, completeFull, fixtureProvider).changes.remove).toEqual([]);
  });
  it('is deterministic, dry-run only, and leaves the caller registry untouched', () => {
    const provider = fixtureProvider;
    const state = [prior];
    const before = JSON.stringify(state);
    const first = runFixtureSync(provider, state);
    expect(runFixtureSync(provider, state)).toBe(first);
    expect(JSON.stringify(state)).toBe(before);
    const report = JSON.parse(first);
    expect(report.dryRun).toBe(true);
    expect(report.promotion).toBe('unavailable');
    expect(report.changes).toMatchObject({
      add: ['fixture-map-texture'],
      provenanceOnly: ['fixture-gem-glyph'],
    });
  });

  it('does not depend on locale-sensitive object-key comparison', () => {
    const original = String.prototype.localeCompare;
    String.prototype.localeCompare = () => { throw new Error('locale-sensitive comparison used'); };
    try {
      const input = fixtureProvider.loadSync('full');
      expect(() => planAssetSync(input.assets, input, fixtureProvider)).not.toThrow();
    } finally {
      String.prototype.localeCompare = original;
    }
  });

  it('never removes on incremental sync or incomplete full coverage', () => {
    const incompleteAssets = createPoe2FixtureProvider(
      { ...poe2Fixture, records: poe2Fixture.records.filter(({ id }) => id !== 'synthetic-map') },
    ).load().assets;
    const incomplete = {
      ...fixtureProvider.loadSync('full'),
      assets: incompleteAssets,
      inventoryComplete: false,
    };
    const incremental = planAssetSync([prior], { ...incomplete, mode: 'incremental', inventoryComplete: false }, {
      game: 'poe2', providerId: 'fixture', source: 'synthetic', sourceVersion: '1', fixtureOnly: true,
    });
    expect(incremental.changes.remove).toEqual([]);
    const full = planAssetSync([prior], { ...incomplete, mode: 'full', inventoryComplete: false }, {
      game: 'poe2', providerId: 'fixture', source: 'synthetic', sourceVersion: '1', fixtureOnly: true,
    });
    expect(full.changes.remove).toEqual([]);
    expect(full.coverage.valid).toBe(false);
  });

  it.each([
    ['poe1', poe1SyncProvider],
    ['poe2', fixtureProvider],
  ] as const)('keeps %s provider sync deterministic, dry-run only, and game-scoped', (game, provider) => {
    const input = provider.loadSync('full');
    const current = [...input.assets];
    const before = JSON.stringify(current);
    const first = runFixtureSync(provider, current);
    expect(runFixtureSync(provider, current)).toBe(first);
    const reordered = planAssetSync([...current].reverse(), {
      ...input,
      assets: [...input.assets].reverse(),
      expectedIds: [...input.expectedIds].reverse(),
    }, provider);
    expect(`${JSON.stringify(reordered, null, 2)}\n`).toBe(first);
    expect(JSON.stringify(current)).toBe(before);
    const report = JSON.parse(first);
    expect(report.game).toBe(game);
    expect(report.dryRun).toBe(true);
    expect(report.promotion).toBe('unavailable');
    expect(report.changes.unchanged).toHaveLength(input.assets.length);
  });

  it('rejects duplicate IDs in the current registry snapshot', () => {
    expect(() => planAssetSync([prior, { ...prior }], fixtureProvider.loadSync('full'), fixtureProvider))
      .toThrow('Current registry contains duplicate IDs');
  });

  it('rejects invalid IDs before diffing', () => {
    const input = fixtureProvider.loadSync('full');
    const assets = input.assets.map((asset, index) => index === 0 ? { ...asset, id: 'invalid id' } : asset);
    expect(() => planAssetSync([], { ...input, assets }, fixtureProvider))
      .toThrow('asset id contains invalid characters');
  });

  it('rejects malformed required fields before diffing', () => {
    const input = fixtureProvider.loadSync('full');
    const assets = input.assets.map((asset, index) => index === 0 ? { ...asset, name: '' } : asset);
    expect(() => planAssetSync([], { ...input, assets }, fixtureProvider))
      .toThrow('asset.name is required');
  });

  it('rejects malformed primary and variant representations before reporting', () => {
    const input = fixtureProvider.loadSync('full');
    const primary = input.assets.map((asset, index) => index === 0
      ? { ...asset, representation: { kind: 'sprite' as const } }
      : asset);
    expect(() => planAssetSync([], { ...input, assets: primary }, fixtureProvider))
      .toThrow('requires a non-empty format');

    const variants = input.assets.map((asset, index) => index === 0
      ? { ...asset, variants: [{ id: 'alternate', representation: { kind: 'texture' as const } }] }
      : asset);
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: variants,
      expectedIds: input.expectedIds, inventoryComplete: true,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('requires a non-empty format');

    const badSnapshot = JSON.stringify([{ ...prior, variants: [{ id: 'alternate', representation: { kind: 'texture' } }] }]);
    expect(() => runFixtureSyncInput({
      providerType: fixtureProvider.providerId, mode: 'full', fixtureAssets: input.assets,
      expectedIds: input.expectedIds, inventoryComplete: true, currentSnapshot: badSnapshot,
    }, { [fixtureProvider.providerId]: fixtureProvider })).toThrow('requires a non-empty format');
  });
});
