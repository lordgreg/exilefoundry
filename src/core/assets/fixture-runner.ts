import type { Asset } from './types';
import type { SyncProvider, SyncMode } from './sync';
import { planAssetSync } from './sync';
import { validateAssetCandidate } from './candidate-validation';

export interface FixtureRunnerInput {
  readonly providerType: string;
  readonly mode: SyncMode;
  readonly fixtureAssets: readonly Asset[];
  readonly expectedIds: readonly string[];
  readonly inventoryComplete: boolean;
  readonly currentSnapshot?: string;
}

/** Testable offline runner boundary. It accepts only explicitly registered fixture providers. */
export function runFixtureSyncInput(
  input: FixtureRunnerInput,
  fixtureProviders: Readonly<Record<string, SyncProvider>>,
): string {
  const provider = Object.hasOwn(fixtureProviders, input.providerType)
    ? fixtureProviders[input.providerType]
    : undefined;
  if (!provider || provider.fixtureOnly !== true) throw new Error(`Unknown fixture provider type: ${input.providerType}`);
  const current = input.currentSnapshot === undefined ? [] : parseSnapshot(input.currentSnapshot);
  const assets = input.fixtureAssets.map((asset) => ({ ...asset }));
  validateFixtureAssets(assets);
  const report = planAssetSync(current, {
    mode: input.mode,
    assets,
    expectedIds: input.expectedIds,
    inventoryComplete: input.inventoryComplete,
  }, provider);
  return `${JSON.stringify(report, null, 2)}\n`;
}

function parseSnapshot(snapshot: string): Asset[] {
  let parsed: unknown;
  try { parsed = JSON.parse(snapshot); } catch { throw new Error('Current registry snapshot is malformed JSON'); }
  if (!Array.isArray(parsed)) throw new Error('Current registry snapshot must be an asset array');
  validateFixtureAssets(parsed as Asset[], 'Current registry snapshot');
  return parsed as Asset[];
}

function validateFixtureAssets(assets: readonly Asset[], label = 'Fixture'): void {
  const games = new Set(assets.map((asset) => asset?.game));
  if (games.size > 1) throw new Error(`${label} contains cross-game assets`);
  const game = assets[0]?.game ?? 'poe1';
  try {
    validateAssetCandidate(assets, game);
  } catch (error) {
    throw new Error(`${label} failed full registry validation: ${error instanceof Error ? error.message : String(error)}`);
  }
}
