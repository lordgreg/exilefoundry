/**
 * The page's view of a build's steps.
 *
 * A seed that declares `steps` is read as authored. A seed that has not migrated
 * is *projected*: its six checkpoints become three roots, so the page can name
 * Leveling, Maps and Endgame for every guide today, and migrating a seed in PR 4
 * swaps the source of this view without moving anything on screen.
 *
 * Pure, so the grouping and the old-link resolution can be tested without a DOM.
 */
import { STEP_ROOTS } from './steps.ts';
import type { BuildStepRoot, StepRootId } from './steps.ts';

export const STEP_ROOT_LABELS: Record<StepRootId, string> = {
  leveling: 'Leveling',
  maps: 'Maps',
  endgame: 'Endgame',
};

/**
 * Which root each pre-`steps` checkpoint belongs to. The order of the measurement
 * report is the reading order, so the projection keeps it.
 */
const LEGACY_ROOTS: Record<string, StepRootId> = {
  'until-12': 'leveling',
  'until-28': 'leveling',
  'until-68': 'leveling',
  'maps-early': 'maps',
  'maps-red': 'maps',
  pinnacle: 'endgame',
};

export interface StepViewStep {
  id: string;
  root: StepRootId;
  /** Level the step is read and measured at. */
  level: number;
  /** Campaign act of the checkpoint; absent on pre-`steps` projections. */
  act?: number;
  /** Short milestone from the authored `main` skill, shown after the level. */
  milestone?: string;
  /** First level it covers; equals `level` outside Leveling. */
  from: number;
  /** False for an editorial step: no measurement or numbers of its own. */
  measured: boolean;
  /** Key into the build's measurements, when measured. */
  measurementKey?: string;
  /** What changes at this step. Authored on a migrated seed. */
  watch?: string;
  /** Why an editorial step has no snapshot. */
  reason?: string;
}

export interface StepViewRoot {
  id: StepRootId;
  label: string;
  steps: StepViewStep[];
}

/** The minimum a build needs to expose for the page to group its steps. */
export interface StepViewSource {
  steps?: BuildStepRoot[];
  measurements?: Record<string, { level: number }>;
}

/** Group a build's steps by root, in Leveling, Maps, Endgame order. */
export function stepView(build: StepViewSource): StepViewRoot[] {
  if (build.steps && build.steps.length > 0) {
    return build.steps.map((root) => ({
      id: root.id,
      label: STEP_ROOT_LABELS[root.id],
      steps: root.sub.map((step) => ({
        id: step.id,
        root: root.id,
        level: step.level,
        act: step.act,
        milestone: step.main,
        from: step.from,
        measured: step.measure,
        ...(step.measure ? { measurementKey: step.id } : {}),
        ...(step.watch ? { watch: step.watch } : {}),
        ...(step.reason ? { reason: step.reason } : {}),
      })),
    }));
  }

  // A seed that has not migrated: its measurement report is its step list.
  const byRoot = new Map<StepRootId, StepViewStep[]>();
  let previous: number | undefined;
  for (const [id, measurement] of Object.entries(build.measurements ?? {})) {
    const root = LEGACY_ROOTS[id] ?? 'endgame';
    const entry: StepViewStep = {
      id,
      root,
      level: measurement.level,
      from: (previous ?? 0) + 1,
      measured: true,
      measurementKey: id,
    };
    byRoot.set(root, [...(byRoot.get(root) ?? []), entry]);
    previous = measurement.level;
  }
  return STEP_ROOTS.filter((id) => byRoot.has(id)).map((id) => ({
    id,
    label: STEP_ROOT_LABELS[id],
    steps: byRoot.get(id)!,
  }));
}

/**
 * Which step to open: the requested one when it exists, otherwise the first
 * measured step, so a stale link still lands on a step that has numbers.
 */
export function resolveStepId(
  roots: StepViewRoot[],
  requested: string | null | undefined,
): string {
  const steps = roots.flatMap((root) => root.steps);
  const ids = new Set(steps.map((step) => step.id));
  if (requested && ids.has(requested)) return requested;
  return steps.find((step) => step.measured)?.id ?? steps[0]?.id ?? '';
}

/** The step being read, or undefined when the build has none. */
export function currentStep(roots: readonly StepViewRoot[], id: string): StepViewStep | undefined {
  return roots.flatMap((root) => root.steps).find((step) => step.id === id);
}

/**
 * The nearest measured step, for an editorial one that has no report of its own.
 * Earlier is preferred: the reader is between two measured steps, and the one
 * behind them is the set they are still wearing. Falls forward only when nothing
 * earlier was measured.
 */
export function measuredFallback(
  roots: StepViewRoot[],
  id: string,
): StepViewStep | undefined {
  const steps = roots.flatMap((root) => root.steps);
  const index = steps.findIndex((step) => step.id === id);
  if (index === -1) return undefined;
  for (let i = index; i >= 0; i -= 1) {
    if (steps[i]!.measured) return steps[i];
  }
  return steps.slice(index + 1).find((step) => step.measured);
}

/**
 * "Lv 12 — Rolling Magma" when the step has an authored milestone: the level
 * first is the contract from #306. Without one it keeps the older wording,
 * "Lv 13–28" for a leveling window and "Lv 90" elsewhere, because a projected
 * legacy build has no `main` to name.
 */
export function stepRangeLabel(step: StepViewStep): string {
  if (step.milestone) return `Lv ${step.level} — ${step.milestone}`;
  return step.root === 'leveling' && step.from < step.level
    ? `Lv ${step.from}–${step.level}`
    : `Lv ${step.level}`;
}
