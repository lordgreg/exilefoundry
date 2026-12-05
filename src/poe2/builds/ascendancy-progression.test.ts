import { describe, expect, it } from 'vitest';
import geometry from '../../generated/poe2/tree-geometry.json';
import seed from './seeds/spark-sorceress-chronomancer-guide-draft.json';

interface Node { id: string; name: string; notable: boolean; ascendancyName?: string | null }
const nodes = geometry.nodes as Node[];
const byId = new Map(nodes.map((node) => [node.id, node]));
const edges = new Set<string>((geometry.edges as [string, string][])
  .flatMap(([a, b]) => [`${a}:${b}`, `${b}:${a}`]));
const start = nodes.find((node) =>
  node.ascendancyName === seed.ascendancy && !node.notable && node.name === seed.ascendancy);
const paid = (nodeIds: readonly number[]) => nodeIds.map(String)
  .filter((id) => id !== start?.id && byId.get(id)?.ascendancyName === seed.ascendancy);

describe('Spark Chronomancer ascendancy progression policy', () => {
  it('reaches a major notable with every two-point award', () => {
    const order = seed.presentation.ascendancyOrder;
    expect(order).toHaveLength(8);
    const pairs = [order.slice(0, 2), order.slice(2, 4), order.slice(4, 6), order.slice(6, 8)];
    for (const [index, pair] of pairs.entries()) {
      const [minor, major] = pair.map((id) => byId.get(id));
      expect(minor, `pair ${index + 1} minor node`).toBeDefined();
      expect(major?.notable, `pair ${index + 1} must end on a major notable`).toBe(true);
      expect(edges.has(`${start?.id}:${minor!.id}`) || edges.has(`${minor!.id}:${start?.id}`),
        `pair ${index + 1} minor node must connect to the ascendancy start`).toBe(true);
      expect(edges.has(`${minor!.id}:${major!.id}`) || edges.has(`${major!.id}:${minor!.id}`),
        `pair ${index + 1} notable must connect to its minor node`).toBe(true);
    }
  });

  it('matches the authored point totals and allocation order in every checkpoint', () => {
    const order = seed.presentation.ascendancyOrder;
    for (const step of seed.progression) {
      const expected = paid(step.expectedNodeIds);
      const points = step.state.fields.chronomancerPoints;
      expect(expected, step.id).toHaveLength(points);
      expect(new Set(expected), step.id).toEqual(new Set(order.slice(0, points)));
    }
  });
});
