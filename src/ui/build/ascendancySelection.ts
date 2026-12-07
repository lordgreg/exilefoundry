import type { Build, BuildTree } from '../../core/builds/types.ts';
import poe1AscendancyNodeIds from '../assets/poe1-ascendancy-node-ids.json';

type BuildSelection = Pick<Build, 'ascendancyId' | 'ascendancyOrder'> & {
  tree?: Pick<BuildTree, 'ascendancyAllocations'>;
  steps?: Build['steps'];
};

const nodeIdsByAscendancy =
  poe1AscendancyNodeIds.ascendancies as Record<string, Record<string, number>>;

/**
 * How many labs the authored step has completed. The step is the guide's own
 * statement of which major ascendancy points are taken, so it works even when
 * the build has no measured ascendancy path for that checkpoint.
 */
function labsForStep(steps: Build['steps'], step: string): number | undefined {
  for (const root of steps ?? []) {
    const sub = root.sub.find((entry) => entry.id === step);
    if (sub) return sub.labs ?? 0;
  }
  return undefined;
}

/**
 * Resolve the major ascendancy points for this exact guide step. The authored
 * lab count decides which of `ascendancyOrder` are taken; a measured
 * `ascendancyAllocations` entry, when present, adds the exact path nodes.
 */
export function ascendancySelectionForStep(build: BuildSelection, step: string) {
  const selectedNodeIds = build.tree?.ascendancyAllocations?.[step] ?? [];
  const selectedIds = new Set(selectedNodeIds);
  const labs = labsForStep(build.steps, step);
  const selected = labs === undefined
    ? build.ascendancyOrder.filter(({ node }) => {
      const id = nodeIdsByAscendancy[build.ascendancyId]?.[node];
      return id !== undefined && selectedIds.has(id);
    })
    : build.ascendancyOrder.filter(({ lab }) => lab <= labs);

  return { selected, selectedNodeIds };
}
