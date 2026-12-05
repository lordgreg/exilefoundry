import type { Asset, GameId } from './types';
import { validateAssetCandidate } from './candidate-validation';

export type SyncMode = 'full' | 'incremental';

export interface SyncInput {
  readonly mode: SyncMode;
  readonly assets: readonly Asset[];
  /** Independent inventory, not inferred from the provider's returned assets. */
  readonly expectedIds: readonly string[];
  readonly inventoryComplete: boolean;
}

export interface SyncProvider {
  readonly game: GameId;
  readonly providerId: string;
  readonly source: string;
  readonly sourceVersion: string;
  /** True means synthetic fixture data; it can only exercise offline diff mechanics. */
  readonly fixtureOnly: boolean;
  loadSync(mode: SyncMode): SyncInput;
}

export interface SyncReport {
  readonly schemaVersion: 1;
  readonly game: GameId;
  readonly provider: { readonly id: string; readonly source: string; readonly version: string };
  readonly mode: SyncMode;
  readonly dryRun: true;
  readonly promotion: 'unavailable';
  readonly coverage: {
    readonly expected: number;
    readonly present: number;
    readonly missing: readonly string[];
    readonly valid: boolean;
  };
  readonly changes: {
    readonly add: readonly string[];
    readonly update: readonly string[];
    readonly provenanceOnly: readonly string[];
    readonly remove: readonly string[];
    readonly unchanged: readonly string[];
  };
  readonly skipped: readonly string[];
}

function stableAsset(asset: Asset): string {
  const normalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
        .map(([key, child]) => [key, normalize(child)]));
    }
    return value;
  };
  return JSON.stringify(normalize(asset));
}

function assertUnique(ids: readonly string[], label: string): void {
  if (new Set(ids).size !== ids.length) throw new Error(`${label} contains duplicate IDs`);
}

/**
 * Pure diff over caller-supplied snapshots. This is fixture-only planning
 * mechanics, not a provider acquisition pipeline: no pagination, networking,
 * waiting, or retry execution occurs here.
 */
export function planAssetSync(
  current: readonly Asset[],
  input: SyncInput,
  provider: Pick<SyncProvider, 'game' | 'providerId' | 'source' | 'sourceVersion' | 'fixtureOnly'>,
): SyncReport {
  if (typeof provider.fixtureOnly !== 'boolean') throw new Error('Provider fixtureOnly classification is required');
  if (input.assets.some((asset) => asset.game !== provider.game) || current.some((asset) => asset.game !== provider.game)) {
    throw new Error(`Cross-game asset in ${provider.game} sync`);
  }
  assertUnique(current.map(({ id }) => id), 'Current registry');
  const expected = [...input.expectedIds].sort();
  const present = input.assets.map(({ id }) => id).sort();
  assertUnique(expected, 'Expected inventory');
  assertUnique(present, 'Provider output');
  for (const [label, assets] of [['Current registry', current], ['Provider output', input.assets]] as const) {
    try {
      validateAssetCandidate(assets, provider.game);
    } catch (error) {
      throw new Error(`${label} failed full registry validation: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const expectedSet = new Set(expected);
  if (present.some((id) => !expectedSet.has(id))) throw new Error('Provider output contains IDs outside expected inventory');
  const missing = expected.filter((id) => !present.includes(id));
  const valid = missing.length === 0;
  const before = new Map(current.map((asset) => [asset.id, asset]));
  const after = new Map(input.assets.map((asset) => [asset.id, asset]));
  const add: string[] = [];
  const update: string[] = [];
  const provenanceOnly: string[] = [];
  const unchanged: string[] = [];
  for (const [id, next] of after) {
    const previous = before.get(id);
    if (!previous) add.push(id);
    else if (stableAsset(previous) === stableAsset(next)) unchanged.push(id);
    else {
      const { provenance: _oldProvenance, ...oldRest } = previous;
      const { provenance: _newProvenance, ...newRest } = next;
      if (stableAsset(oldRest as Asset) === stableAsset(newRest as Asset)) provenanceOnly.push(id);
      else update.push(id);
    }
  }
  // Only an independent complete snapshot may infer removals; fixtures never can.
  const remove = !provider.fixtureOnly && input.mode === 'full' && input.inventoryComplete && valid
    ? [...before.keys()].filter((id) => !after.has(id)).sort()
    : [];
  return {
    schemaVersion: 1,
    game: provider.game,
    provider: { id: provider.providerId, source: provider.source, version: provider.sourceVersion },
    mode: input.mode,
    dryRun: true,
    promotion: 'unavailable',
    coverage: { expected: expected.length, present: present.length, missing, valid: valid && (input.mode !== 'full' || input.inventoryComplete) },
    changes: {
      add: add.sort(), update: update.sort(), provenanceOnly: provenanceOnly.sort(),
      remove, unchanged: unchanged.sort(),
    },
    skipped: [...new Set([...missing, ...(!input.inventoryComplete && input.mode === 'full' ? ['incomplete-independent-inventory'] : [])])].sort(),
  };
}

export function runFixtureSync(provider: SyncProvider, current: readonly Asset[] = [], mode: SyncMode = 'full'): string {
  const report = planAssetSync(current, provider.loadSync(mode), provider);
  return `${JSON.stringify(report, null, 2)}\n`;
}
