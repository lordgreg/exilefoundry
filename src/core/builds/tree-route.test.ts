import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { stepRoute } from './tree-route.ts';
import type { RouteTreeNode } from './tree-route.ts';
import type { Build } from './types.ts';

/**
 * A stopwatch: the reader has nodes 0 and 1, and the next step grows three
 * limbs off node 1 — north to a life notable, south to a damage notable, and a
 * single point east.
 *
 *              5 Life (notable)
 *              |
 *    0 -- 1 -- 4
 *         |
 *         2 -- 3 Damage (notable)
 *         |
 *         6
 */
const NODES: RouteTreeNode[] = [
  { id: 0, x: 0, y: 0 },
  { id: 1, x: 10, y: 0 },
  { id: 2, x: 10, y: 10 },
  { id: 3, x: 10, y: 20, notable: true, name: 'Damage', stats: ['20% increased damage'] },
  { id: 4, x: 20, y: 0 },
  { id: 5, x: 10, y: -10, notable: true, name: 'Life', stats: ['12% increased maximum life'] },
  { id: 6, x: 10, y: 20 },
];

const EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 4],
  [1, 5],
  [1, 2],
  [2, 3],
  [2, 6],
];

const ALL = [0, 1, 2, 3, 4, 5, 6];

const summary = (limbs: ReturnType<typeof stepRoute>['limbs']) =>
  limbs.map((limb) => [limb.rank, limb.payoff?.name ?? null, limb.points, limb.cost]);

describe('stepRoute', () => {
  it('gives no direction on the step that opens the character', () => {
    expect(stepRoute({ nodes: NODES, edges: EDGES, previous: [], current: ALL })).toEqual({
      limbs: [],
    });
  });

  it('gives no direction when the step adds nothing', () => {
    expect(
      stepRoute({ nodes: NODES, edges: EDGES, previous: [0, 1], current: [0, 1] }).limbs,
    ).toEqual([]);
  });

  it('names each limb and ranks the seed targets in their own order', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: ALL,
      targets: ['increased damage', 'increased maximum life'],
    });
    // Damage is the seed's first target, so it is the way to walk first even
    // though Life is the cheaper point.
    expect(summary(route.limbs)).toEqual([
      [1, 'Damage', 3, 2],
      [2, 'Life', 1, 1],
      [null, null, 1, 1],
    ]);
  });

  it('falls back to the cheapest notable when the seed lists one target', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: ALL,
      targets: ['increased maximum life'],
    });
    expect(summary(route.limbs)).toEqual([
      [1, 'Life', 1, 1],
      [2, 'Damage', 3, 2],
      [null, null, 1, 1],
    ]);
  });

  it('still ranks notables when the seed has no targets at all', () => {
    const route = stepRoute({ nodes: NODES, edges: EDGES, previous: [0, 1], current: ALL });
    expect(route.limbs.map((limb) => limb.payoff?.name ?? null)).toEqual([
      'Life',
      'Damage',
      null,
    ]);
  });

  it('puts a keystone ahead of every target', () => {
    const nodes: RouteTreeNode[] = [
      ...NODES,
      { id: 7, x: 0, y: -10, keystone: true, name: 'Blood Magic', stats: ['Blood Magic'] },
    ];
    const route = stepRoute({
      nodes,
      edges: [...EDGES, [0, 7]],
      previous: [1],
      current: [1, 0, 7, 2, 3],
      targets: ['increased damage'],
    });
    expect(route.limbs.map((limb) => [limb.rank, limb.payoff?.name])).toEqual([
      [1, 'Blood Magic'],
      [2, 'Damage'],
    ]);
  });

  it('reports the first node to click and the way the limb runs', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: ALL,
      targets: ['increased damage'],
    });
    const limb = route.limbs.find((entry) => entry.payoff)!;
    expect(limb.nodes).toEqual([2, 3, 6]);
    expect(limb.entry).toBe(2);
    expect(limb.direction).toBe('south');
  });

  it('cannot name a direction for a single loose point', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: [0, 1, 4],
      targets: ['increased damage'],
    });
    expect(route.limbs).toHaveLength(1);
    expect(route.limbs[0]!.direction).toBeNull();
    expect(route.limbs[0]!.rank).toBeNull();
    expect(route.limbs[0]!.payoff).toBeNull();
  });

  it('ignores points the geometry does not know', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: [0, 1, 3, 99],
    });
    expect(route.limbs.flatMap((limb) => limb.nodes)).not.toContain(99);
  });

  it('covers every point the step adds exactly once', () => {
    const route = stepRoute({
      nodes: NODES,
      edges: EDGES,
      previous: [0, 1],
      current: ALL,
      targets: ['increased damage'],
    });
    const covered = route.limbs.flatMap((limb) => limb.nodes).sort((a, b) => a - b);
    expect(covered).toEqual([2, 3, 4, 5, 6]);
  });
});

/**
 * The committed routes are the ones the page draws, so the invariant that
 * matters is the one a review would ask for: every point a step adds belongs to
 * exactly one direction, and the numbering has no holes.
 */
describe('committed routes', () => {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../generated/builds');
  const builds = readdirSync(dir)
    .filter((name) => name.endsWith('.json') && name !== 'calibration.json')
    .map((name) => JSON.parse(readFileSync(resolve(dir, name), 'utf8')) as Build)
    .filter((build) => build.tree?.route && build.measurements);

  it('has a route for every step that adds points', () => {
    expect(builds.length).toBeGreaterThan(20);
    let steps = 0;
    for (const build of builds) {
      const stepIds = Object.keys(build.measurements ?? {});
      const pointsOf = (stepId: string) =>
        ((build.measurements?.[stepId]?.tree?.nodes ?? []) as { id: number }[]).map((node) => node.id);
      stepIds.forEach((stepId, index) => {
        const added = pointsOf(stepId).filter(
          (id) => index > 0 && !pointsOf(stepIds[index - 1]!).includes(id),
        );
        const label = `${build.id} ${stepId}`;
        if (index === 0 || added.length === 0) {
          expect(build.tree?.route?.[stepId], label).toBeUndefined();
          return;
        }
        steps += 1;
        const route = build.tree?.route?.[stepId];
        expect(route, label).toBeDefined();
        const covered = route!.limbs
          .flatMap((limb) => limb.nodes)
          .sort((a, b) => a - b);
        expect(covered, label).toEqual([...added].sort((a, b) => a - b));
        // One rank per named limb, 1..n with no holes; the arrows are the order.
        const ranks = route!.limbs.filter((limb) => limb.payoff).map((limb) => limb.rank);
        expect(ranks, label).toEqual(ranks.map((_, position) => position + 1));
        for (const limb of route!.limbs) {
          expect(limb.nodes, `${label} entry`).toContain(limb.entry);
          expect(limb.points, label).toBe(limb.nodes.length);
          expect(limb.cost <= limb.points, label).toBe(true);
        }
      });
    }
    expect(steps).toBeGreaterThan(100);
  });
});
