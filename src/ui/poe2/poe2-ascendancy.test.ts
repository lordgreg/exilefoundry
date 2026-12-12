import { describe, expect, it } from 'vitest';
import geometry from '../../generated/poe2/tree-geometry.json';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { allocatedAscendancyAwards } from './poe2-ascendancy.ts';
import { ascendancySlug } from './poe2-tree-geometry.ts';

const order = [
  { node: 'the-unseen-path', award: 1 },
  { node: 'the-lesser-harm', award: 2 },
  { node: 'forced-outcome', award: 3 },
  { node: 'unnamed-heartwood', award: 4 },
];
const slugIds = {
  'the-unseen-path': '5571',
  'the-lesser-harm': '34313',
  'forced-outcome': '55135',
  'unnamed-heartwood': '52374',
};

describe('PoE 2 ascendancy awards', () => {
  it('shows only notables the step has already allocated', () => {
    // Four points are spent, but two of them are small passives, so only the
    // first two authored notables are enabled at this checkpoint.
    expect(allocatedAscendancyAwards(order, slugIds, [11335, 5571, 25092, 34313]))
      .toEqual([order[0], order[1]]);
    expect(allocatedAscendancyAwards(order, slugIds, [5571, 34313, 55135, 52374]))
      .toHaveLength(4);
    expect(allocatedAscendancyAwards(order, slugIds, [])).toEqual([]);
  });

  it('waits for the geometry slug map instead of guessing', () => {
    expect(allocatedAscendancyAwards(order, undefined, [5571])).toEqual([]);
  });

  it('resolves authored award slugs from tree node names', () => {
    expect(ascendancySlug('The Unseen Path')).toBe('the-unseen-path');
    expect(ascendancySlug('The Lesser Harm')).toBe('the-lesser-harm');
    expect(ascendancySlug('Unnamed Heartwood')).toBe('unnamed-heartwood');
    expect(ascendancySlug("The Mórrigan's Balance")).toBe('the-morrigans-balance');
  });

  it('keeps every guide award resolvable and every step connected', () => {
    for (const guide of POE2_GUIDES) {
      const nodes = geometry.nodes.filter(
        (node) => node.ascendancyName === guide.ascendancy,
      );
      const byId = new Map(nodes.map((node) => [node.id, node]));
      const start = nodes.find(
        (node) => node.ascendancyStart === true || node.name === guide.ascendancy,
      );
      expect(start, `${guide.id} ascendancy start`).toBeDefined();

      // The page maps a slug to the last matching node name, so mirror that.
      const ids: Record<string, string> = {};
      for (const node of nodes) ids[ascendancySlug(node.name)] = node.id;

      const allocations = Object.values(
        guide.tree.ascendancyAllocations ?? {},
      ).flat();
      for (const award of guide.ascendancyOrder) {
        const id = ids[award.node];
        expect(id, `${guide.id} award ${award.node}`).toBeDefined();
        expect(allocations, `${guide.id} allocates ${award.node}`).toContain(
          Number(id),
        );
      }

      const adjacency = new Map<string, Set<string>>();
      for (const node of nodes) {
        for (const connection of node.connections ?? []) {
          if (!byId.has(connection)) continue;
          if (!adjacency.has(node.id)) adjacency.set(node.id, new Set());
          if (!adjacency.has(connection)) adjacency.set(connection, new Set());
          adjacency.get(node.id)!.add(connection);
          adjacency.get(connection)!.add(node.id);
        }
      }
      for (const [step, allocated] of Object.entries(
        guide.tree.ascendancyAllocations ?? {},
      )) {
        const seen = new Set([start!.id]);
        const queue = [start!.id];
        for (let head = 0; head < queue.length; head += 1) {
          for (const next of adjacency.get(queue[head]) ?? []) {
            if (seen.has(next)) continue;
            seen.add(next);
            queue.push(next);
          }
        }
        for (const id of allocated) {
          expect(
            seen.has(String(id)),
            `${guide.id} ${step} ascendancy node ${id} is disconnected`,
          ).toBe(true);
        }
      }
    }
  });
});
