import type { Poe2Guide, Poe2GuideStep } from '../../compiled-data/poe2-guides.ts';
import type { FlaskChoice } from '../builds/types.ts';

export const POE2_ROOT_IDS = ['leveling', 'maps', 'endgame'] as const;

/** Every authored sub-step, in root order. */
export function poe2OrderedSteps(guide: Poe2Guide): Poe2GuideStep[] {
  return POE2_ROOT_IDS.flatMap((rootId) => guide.steps[rootId]?.sub ?? []);
}

/** Actual allocations and inventories, excluding the opening-route visual preview. */
export function poe2CanonicalCheckpoint(guide: Poe2Guide, step: string) {
  const ordered = poe2OrderedSteps(guide);
  const index = ordered.findIndex((entry) => entry.id === step);
  const window = ordered.slice(0, Math.max(index + 1, 0)).reverse();
  const latest = <T>(value: Record<string, T[]> | undefined): T[] =>
    window.map((entry) => value?.[entry.id]).find(Boolean) ?? [];
  const root = POE2_ROOT_IDS.find((rootId) =>
    (guide.steps[rootId]?.sub ?? []).some((entry) => entry.id === step));
  const stepFlasks = window
    .map((entry) => entry.flasks)
    .find((flasks): flasks is FlaskChoice[] => Array.isArray(flasks));
  return {
    tree: latest(guide.tree.checkpoints),
    ascendancy: guide.tree.ascendancyAllocations?.[step] ?? [],
    gear: latest(guide.gear),
    charms: latest(guide.charms),
    flasks: stepFlasks ?? (root ? guide.flasks?.[root] : undefined) ?? [],
  };
}
