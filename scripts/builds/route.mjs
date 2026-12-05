/**
 * Which direction each step spends its points in (`docs/STEPS.md`).
 *
 * Shared by the compiler and the verifier: both write a build's `tree`, and the
 * route has to describe the tree that ends up in the JSON. Deriving it in one
 * place is what stops `builds:verify` from publishing a tree whose route was
 * computed against the wrong measured snapshots, or dropping the route entirely.
 *
 * Keyed by step id because the page draws that step's measured tree. A
 * geometry whose version does not match the checkpoint tree version cannot
 * describe the tree the page draws, so the route is dropped rather than
 * invented.
 */
import { stepRoute, treeAllocationDelta } from '../../src/core/builds/tree-route.ts';

/**
 * @param {object} options
 * @param {object} options.tree      build tree (checkpoints, endgame, …)
 * @param {object} options.measurements measurement report keyed by step id
 * @param {object} options.seed      build seed (for `tree.targets`)
 * @param {object|null} options.geometry committed tree geometry
 * @param {string} [options.treeVersion] version the checkpoints were planned on
 */
export function withRoute({ tree, measurements, seed, geometry, treeVersion }) {
  // Migration is opt-in: existing guides retain their accepted tree payload
  // until their authored allocation sequences are reviewed.
  if (seed.treeAllocationDeltas !== true) return tree;
  if (!geometry || !measurements) return tree;
  if (treeVersion && geometry.version !== treeVersion) return tree;
  const targets = seed.tree?.targets ?? [];
  const route = {};
  const allocations = {};
  const ascendancyAllocations = {};
  let previous = [];
  for (const [stepId, measurement] of Object.entries(measurements)) {
    const current = (measurement.tree?.nodes ?? []).map((node) => node.id);
    if (current.length === 0) continue;
    ascendancyAllocations[stepId] = [...(measurement.ascendancyNodeIds ?? [])]
      .sort((a, b) => a - b);
    allocations[stepId] = treeAllocationDelta({
      nodes: geometry.nodes,
      edges: geometry.edges,
      previous,
      current,
      start: measurement.tree?.start,
    });
    const derived = stepRoute({
      nodes: geometry.nodes,
      edges: geometry.edges,
      previous,
      current,
      targets,
    });
    if (derived.limbs.length > 0) route[stepId] = derived;
    previous = current;
  }
  return Object.keys(route).length > 0 || Object.keys(allocations).length > 0
    ? { ...tree, ...(Object.keys(route).length ? { route } : {}), allocations, ascendancyAllocations }
    : tree;
}
