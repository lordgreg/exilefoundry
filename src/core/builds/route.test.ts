import { describe, expect, it } from 'vitest';
import { withRoute } from '../../../scripts/builds-poe1/route.mjs';

describe('checkpoint allocation contract', () => {
  it('keeps allocated ascendancy nodes separate from the complete planned ascendancy', () => {
    const tree = { endgame: [1, 2, 3], checkpoints: {} };
    const measurements = {
      'before-lab': {
        tree: { start: 1, nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 0 }] },
        ascendancyNodeIds: [],
      },
      'after-lab': {
        tree: {
          start: 1,
          nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 0 }, { id: 3, x: 2, y: 0 }],
          jewels: [{ node: 3, label: 'Jewel 1', base: 'Viridian Jewel' }],
        },
        ascendancyNodeIds: [9001, 9002],
      },
    };
    const geometry = {
      version: 'test',
      nodes: [
        { id: 1, name: 'Start', x: 0, y: 0 },
        { id: 2, name: 'Path', x: 1, y: 0 },
        { id: 3, name: 'Socket', x: 2, y: 0 },
      ],
      edges: [[1, 2], [2, 3]] as [number, number][],
    };

    const result = withRoute({
      tree,
      measurements,
      seed: { treeAllocationDeltas: true },
      geometry,
      treeVersion: 'test',
    });

    expect(result.ascendancyAllocations).toEqual({
      'before-lab': [],
      'after-lab': [9001, 9002],
    });
    expect(result.allocations?.['before-lab']?.addedNodeIds).toEqual([1, 2]);
    expect(result.allocations?.['after-lab']?.allocationOrder).toEqual([3]);
    expect(measurements['after-lab'].tree.jewels).toEqual([
      { node: 3, label: 'Jewel 1', base: 'Viridian Jewel' },
    ]);
  });
});
