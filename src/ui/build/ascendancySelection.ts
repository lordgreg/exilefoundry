import type { Build, BuildTree } from '../../core/builds/types.ts';
import poe1AscendancyNodeIds from '../assets/poe1-ascendancy-node-ids.json';

type BuildSelection = Pick<Build, 'ascendancyId' | 'ascendancyOrder'> & {
  tree?: Pick<BuildTree, 'ascendancyAllocations'>;
};

const nodeIdsByAscendancy =
  poe1AscendancyNodeIds.ascendancies as Record<string, Record<string, number>>;

/**
 * Resolve only the IDs recorded for this exact guide step. The compiled tree
 * allocation is the measurement evidence for path nodes; authored order maps
 * those exact IDs back to major nodes and their lab labels.
 */
export function ascendancySelectionForStep(build: BuildSelection, step: string) {
  const selectedNodeIds = build.tree?.ascendancyAllocations?.[step] ?? [];
  const selectedIds = new Set(selectedNodeIds);
  const authoredIds = nodeIdsByAscendancy[build.ascendancyId] ?? {};
  const selected = build.ascendancyOrder.filter(({ node }) => {
    const id = authoredIds[node];
    return id !== undefined && selectedIds.has(id);
  });

  return { selected, selectedNodeIds };
}
