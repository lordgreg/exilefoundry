import { STEP_ROOT_LABELS, stepRangeLabel } from '../../core/builds/step-view.ts';
import type { StepViewStep } from '../../core/builds/step-view.ts';
import type { CheckpointMeasurement, TreeView } from '../../core/builds/types.ts';

export type TreeNodeChange = 'new' | 'retained' | 'refunded';

/** Compare only authored allocations; tree artwork is never a data source. */
export function treeProgression(
  current: TreeView,
  previous?: TreeView,
): Map<number, TreeNodeChange> {
  if (!previous) return new Map();
  const currentIds = new Set(current.nodes.map((node) => node.id));
  const previousIds = new Set(previous.nodes.map((node) => node.id));
  const changes = new Map<number, TreeNodeChange>();

  for (const id of currentIds) {
    changes.set(id, previousIds.has(id) ? 'retained' : 'new');
  }
  for (const id of previousIds) {
    if (!currentIds.has(id)) changes.set(id, 'refunded');
  }
  return changes;
}

/** One earlier checkpoint a reader can compare the displayed tree against. */
export interface TreeComparisonOption {
  /** Measurement key, stable inside the build and unique per measured step. */
  measurementKey: string;
  tree: TreeView;
  /** Readable step label at the level the setup was measured at. */
  label: string;
}

/**
 * "Leveling · Lv 13–28" or "Maps · Lv 90": the authored root and range, with
 * the measurement's own level rather than a level inferred from the step.
 */
export function checkpointTreeLabel(
  step: StepViewStep,
  level: number,
): string {
  return `${STEP_ROOT_LABELS[step.root]} · ${stepRangeLabel({ ...step, level })}`;
}

/**
 * Earlier measured steps whose recorded tree can be the comparison base,
 * nearest first. Eligibility is anchored on the displayed measured checkpoint,
 * not the rail step: an editorial step that falls back to a measurement must not offer
 * that same measurement as its own comparison. Steps that share a measurement key collapse to
 * one option, and a step without a recorded tree is skipped rather than shown empty.
 */
export function checkpointTreeOptions(
  steps: readonly StepViewStep[],
  displayedMeasurementKey: string | undefined,
  measurements: Readonly<Record<string, CheckpointMeasurement>> | undefined,
): TreeComparisonOption[] {
  if (!displayedMeasurementKey || !measurements) return [];
  const displayed = measurements[displayedMeasurementKey];
  if (!displayed?.tree) return [];

  const displayedIndex = steps.findIndex(
    (step) => (step.measurementKey ?? step.id) === displayedMeasurementKey,
  );
  if (displayedIndex <= 0) return [];

  const seen = new Set<string>();
  const options: TreeComparisonOption[] = [];
  for (let index = displayedIndex - 1; index >= 0; index -= 1) {
    const step = steps[index]!;
    if (!step.measured) continue;
    const measurementKey = step.measurementKey ?? step.id;
    if (seen.has(measurementKey)) continue;
    seen.add(measurementKey);
    const measurement = measurements[measurementKey];
    if (!measurement?.tree) continue;
    options.push({
      measurementKey,
      tree: measurement.tree,
      label: checkpointTreeLabel(step, measurement.level),
    });
  }
  return options;
}

/**
 * The chosen comparison when it is still eligible, otherwise the nearest
 * earlier measured step. A stale choice from another build or measurement is
 * ignored instead of silently comparing against a tree that is no longer listed.
 */
export function resolveCheckpointTree(
  options: readonly TreeComparisonOption[],
  selectedMeasurementKey: string | null | undefined,
): TreeComparisonOption | undefined {
  return (
    options.find((option) => option.measurementKey === selectedMeasurementKey) ?? options[0]
  );
}
