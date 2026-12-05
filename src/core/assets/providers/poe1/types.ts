import type { Asset, AssetRepresentationMeta } from '../../types';

/**
 * A provider describes where asset metadata may come from. Providers must not
 * fetch or redistribute source bytes unless a separately reviewed adapter
 * explicitly grants that capability.
 */
export interface AssetProvider<TRecord> {
  readonly id: string;
  readonly game: 'poe1';
  readonly enabled: boolean;
  ingest(records: readonly TRecord[], mappings: Readonly<Record<string, string>>): ProviderIngestion;
}

export interface ProviderRecord {
  readonly sourceId: string;
  readonly name: string;
  readonly representation: AssetRepresentationMeta;
}

export interface ProviderCoverage {
  readonly total: number;
  readonly mapped: number;
  readonly unmappedSourceIds: readonly string[];
  readonly unusedMappingKeys: readonly string[];
}

export interface ProviderIngestion {
  readonly assets: readonly Asset[];
  readonly coverage: ProviderCoverage;
}
