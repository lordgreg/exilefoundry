import support from '../generated/poe1/build-support.json';
import gemLevels from '../generated/poe1/gem-levels.json';
import patchFacts from '../generated/poe1/patch-facts.json';
import { baseTypes } from '../core/data/base-types.ts';
import type { Build } from '../core/builds/types.ts';
import {
  enrichPoe1Guide,
  type Poe1BuildSupport,
  type Poe1GemData,
  type Poe1RawGuide,
} from '../core/builds/poe1-guide.ts';

export const POE1_GUIDE_DATA = {
  baseItems: baseTypes,
  gemLevels: gemLevels.gems as unknown as Record<string, Poe1GemData>,
  support: support as unknown as Poe1BuildSupport,
  patchFacts: patchFacts as any,
};

/** Enrich one committed PoE 1 source guide for the browser and tests. */
export function enrichPoe1(raw: unknown): Build {
  return enrichPoe1Guide(raw as Poe1RawGuide, POE1_GUIDE_DATA);
}
