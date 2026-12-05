import type { Asset, AssetRepresentationMeta } from '../../types';

/** A provider emits metadata only; it does not fetch or carry asset bytes. */
export interface Poe2AssetProvider {
  readonly id: string;
  load(): Poe2ProviderResult;
}

export interface Poe2ProviderResult {
  readonly assets: readonly Asset[];
  readonly coverage: {
    readonly inventoryVersion: number;
    readonly fixtureVersion: number;
    readonly expected: readonly string[];
    readonly present: readonly string[];
    readonly missing: readonly string[];
  };
}

/** Independent, explicitly synthetic catalog used to anchor fixture coverage. */
export interface Poe2SyntheticInventory {
  readonly inventoryType: 'synthetic';
  readonly version: number;
  readonly expectedIds: readonly string[];
  readonly mappings: readonly {
    readonly id: string;
    readonly fixtureId: string;
    readonly name: string;
    readonly representation: AssetRepresentationMeta;
    readonly tags?: readonly string[];
  }[];
}

export interface Poe2Fixture {
  readonly fixtureType: 'synthetic';
  readonly version: 1;
  readonly records: readonly {
    readonly id: string;
    readonly name: string;
    readonly kind: Asset['representation']['kind'];
    readonly tags?: readonly string[];
  }[];
}
