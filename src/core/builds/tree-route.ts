/**
 * Which way a step's points go, and in what order to spend them.
 *
 * A step almost never adds one connected path: it grows two to a dozen separate
 * limbs off the tree the reader already has. Saying nothing about the order
 * leaves them to guess, and the guess is usually the cheapest node next to them
 * rather than the one the guide cares about. This module names each limb, the
 * notable it reaches and the order to take them in.
 *
 * It runs once per step in `scripts/builds-poe1/compile-builds.mjs` and the result is
 * committed inside the build JSON. The browser therefore never needs the tree's
 * stats or full geometry to answer "which way first": it draws what was decided
 * here. Keeping the rule here and not in the UI is also what makes the order
 * reviewable in a diff and testable without a DOM.
 *
 * The order is *derived*, not authored: a limb that reaches a keystone comes
 * first, then limbs reach the seed's `tree.targets` in the order the seed lists
 * them (the same patterns the planner weights), then the fewest points to the
 * notable, then the smallest limb. Points that reach nothing are not a
 * direction and are ranked last.
 *
 * Pure: positions, stats and edges arrive as arguments.
 */

/** The eight sectors a limb can run in, spelled the way a player would say it. */
export type CompassWord =
  | 'north'
  | 'north-east'
  | 'east'
  | 'south-east'
  | 'south'
  | 'south-west'
  | 'west'
  | 'north-west';

/** The tree facts the route needs, copied from `src/generated/poe1/tree-geometry.json`. */
export interface RouteTreeNode {
  id: number;
  x: number;
  y: number;
  notable?: boolean;
  keystone?: boolean;
  name?: string;
  stats?: readonly string[];
}

export interface RouteLimb {
  /**
   * Spending order among the limbs that reach something, 1-based; `null` for a
   * limb of loose points that ends on nothing. Rank 1 is "go this way first".
   */
  rank: number | null;
  /** Every point this step adds in this direction, ascending id. */
  nodes: number[];
  /** The first node to click, because it touches the tree the reader has. */
  entry: number;
  /** The notable or keystone the limb ends on, if it ends on one. */
  payoff: { id: number; name: string } | null;
  /** Points in this limb. */
  points: number;
  /** Points to reach the payoff; equal to `points` when there is none. */
  cost: number;
  /** Which way the limb runs from the attach point; `null` for a single point. */
  direction: CompassWord | null;
}

export interface StepRoute {
  limbs: RouteLimb[];
}

/** Exact checkpoint-to-checkpoint node changes in legal spend/refund order. */
export interface TreeAllocationDelta {
  retainedNodeIds: number[];
  addedNodeIds: number[];
  allocationOrder: number[];
  refundedNodeIds: number[];
  refundOrder: number[];
}

export interface StepRouteInput {
  nodes: readonly RouteTreeNode[];
  edges: readonly (readonly [number, number])[];
  /** Points the reader already has: the step before this one. */
  previous: readonly number[];
  /** Points this step ends with. */
  current: readonly number[];
  /** The seed's notable patterns, in priority order (`tree.targets`). */
  targets?: readonly string[];
}

/**
 * Derive a deterministic legal delta from two complete allocations.
 *
 * Refunds peel removable leaves until only retained nodes remain. New nodes are
 * then allocated from the retained tree's frontier. A first checkpoint starts
 * from its measured class-start node. Missing topology or an impossible order
 * is an error; node ids are never used as a substitute for legality.
 */
export function treeAllocationDelta(input: StepRouteInput & { start?: number }): TreeAllocationDelta {
  const previous = new Set(input.previous);
  const current = new Set(input.current);
  const retained = new Set([...current].filter((id) => previous.has(id)));
  const removed = new Set([...previous].filter((id) => !current.has(id)));
  const added = new Set([...current].filter((id) => !previous.has(id)));
  const adjacency = new Map<number, number[]>();
  for (const [a, b] of input.edges) {
    push(adjacency, a, b);
    push(adjacency, b, a);
  }
  const connected = (ids: ReadonlySet<number>): boolean => {
    if (ids.size < 2) return true;
    const first = ids.values().next().value as number;
    const seen = new Set([first]);
    const queue = [first];
    for (let head = 0; head < queue.length; head += 1) {
      for (const next of adjacency.get(queue[head]!) ?? []) {
        if (!ids.has(next) || seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return seen.size === ids.size;
  };
  if (!connected(previous) || !connected(current)) {
    throw new Error('allocation delta requires connected previous and current trees');
  }
  if (previous.size === 0 && current.size > 0 &&
      (input.start === undefined || !current.has(input.start))) {
    throw new Error('first allocation delta requires its measured class-start node');
  }

  const refundOrder: number[] = [];
  const remaining = new Set(previous);
  while (removed.size) {
    const candidate = [...removed]
      .filter((id) => {
        const after = new Set(remaining);
        after.delete(id);
        return connected(after);
      })
      .sort((a, b) => a - b)[0];
    if (candidate === undefined) {
      throw new Error('allocation delta cannot refund removed nodes without disconnecting the tree');
    }
    removed.delete(candidate);
    remaining.delete(candidate);
    refundOrder.push(candidate);
  }

  const available = new Set(retained);
  const allocationOrder: number[] = [];
  if (previous.size === 0 && input.start !== undefined && added.has(input.start)) {
    available.add(input.start);
    added.delete(input.start);
    allocationOrder.push(input.start);
  }
  while (added.size) {
    const candidate = [...added]
      .filter((id) => (adjacency.get(id) ?? []).some((neighbor) => available.has(neighbor)))
      .sort((a, b) => a - b)[0];
    if (candidate === undefined) {
      throw new Error('allocation delta cannot allocate remaining nodes from the connected tree');
    }
    added.delete(candidate);
    available.add(candidate);
    allocationOrder.push(candidate);
  }

  return {
    retainedNodeIds: [...retained].sort((a, b) => a - b),
    addedNodeIds: [...current].filter((id) => !previous.has(id)).sort((a, b) => a - b),
    allocationOrder,
    refundedNodeIds: [...previous].filter((id) => !current.has(id)).sort((a, b) => a - b),
    refundOrder,
  };
}

const COMPASS: readonly CompassWord[] = [
  'east',
  'north-east',
  'north',
  'north-west',
  'west',
  'south-west',
  'south',
  'south-east',
];

/** A notable that matches no target is still a payoff; it just ranks after one that does. */
const NO_MATCH = 99;

/** A keystone outranks every target: it changes the character, not a number. */
const KEYSTONE_PRIORITY = -1;

function push(map: Map<number, number[]>, key: number, value: number): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** The first target pattern a node's stat lines contain, or `NO_MATCH`. */
function targetPriority(node: RouteTreeNode, targets: readonly string[]): number {
  if (node.keystone) return KEYSTONE_PRIORITY;
  const lines = (node.stats ?? []).map((line) => line.toLowerCase());
  for (let index = 0; index < targets.length; index += 1) {
    const pattern = targets[index]!.toLowerCase();
    if (lines.some((line) => line.includes(pattern))) return index;
  }
  return NO_MATCH;
}

/** Screen-north, so the word matches the picture (the tree's y grows downward). */
function compass(from: RouteTreeNode, to: RouteTreeNode): CompassWord {
  const angle = (Math.atan2(-(to.y - from.y), to.x - from.x) * 180) / Math.PI;
  const sector = Math.round(((angle + 360) % 360) / 45) % 8;
  return COMPASS[sector]!;
}

/**
 * Names every limb this step grows and ranks them.
 *
 * The first step of a guide opens the character, so it has no "before" and no
 * direction to give; a step that adds nothing (two steps sharing one tree)
 * returns no limbs rather than pretending.
 */
export function stepRoute(input: StepRouteInput): StepRoute {
  const targets = input.targets ?? [];
  const byId = new Map(input.nodes.map((node) => [node.id, node]));
  const previous = new Set(input.previous);
  const current = new Set(input.current);
  if (previous.size === 0) return { limbs: [] };

  // An id the geometry does not know (an ascendancy node, say) cannot be placed
  // or weighed, so it is not part of any direction.
  const fresh = [...current]
    .filter((id) => !previous.has(id) && byId.has(id))
    .sort((a, b) => a - b);
  if (fresh.length === 0) return { limbs: [] };
  const freshSet = new Set(fresh);

  // Edges only count inside this step's tree: a limb must not run through a
  // node the reader has not allocated.
  const links = new Map<number, number[]>();
  for (const [a, b] of input.edges) {
    if (!current.has(a) || !current.has(b)) continue;
    push(links, a, b);
    push(links, b, a);
  }

  // How far each new point is from the tree the reader already has.
  const depth = new Map<number, number>();
  const queue: number[] = [];
  for (const id of fresh) {
    if ((links.get(id) ?? []).some((other) => previous.has(other))) {
      depth.set(id, 1);
      queue.push(id);
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head]!;
    for (const next of links.get(at) ?? []) {
      if (!freshSet.has(next) || depth.has(next)) continue;
      depth.set(next, depth.get(at)! + 1);
      queue.push(next);
    }
  }

  const seen = new Set<number>();
  const limbs: (RouteLimb & { priority: number; sortKey: number })[] = [];
  for (const start of fresh) {
    if (seen.has(start)) continue;
    const component: number[] = [];
    const pending = [start];
    seen.add(start);
    for (let head = 0; head < pending.length; head += 1) {
      const at = pending[head]!;
      component.push(at);
      for (const next of links.get(at) ?? []) {
        if (!freshSet.has(next) || seen.has(next)) continue;
        seen.add(next);
        pending.push(next);
      }
    }
    component.sort((a, b) => a - b);

    const attach = [
      ...new Set(component.flatMap((id) => (links.get(id) ?? []).filter((other) => previous.has(other)))),
    ].sort((a, b) => a - b);
    const entryCandidates = component.filter((id) => depth.get(id) === 1);

    // The payoff is the notable worth the walk: a keystone first, then the
    // earliest target, then the one reached soonest.
    let payoffNode: RouteTreeNode | undefined;
    let payoffPriority = NO_MATCH;
    for (const id of component) {
      const node = byId.get(id)!;
      if (!node.notable && !node.keystone) continue;
      const priority = targetPriority(node, targets);
      const cost = depth.get(id) ?? component.length;
      const better =
        !payoffNode ||
        priority < payoffPriority ||
        (priority === payoffPriority && cost < (depth.get(payoffNode.id) ?? component.length));
      if (better) {
        payoffNode = node;
        payoffPriority = priority;
      }
    }

    // The first click is the entry closest to wherever the limb is going.
    const destination = payoffNode?.id ?? component[0]!;
    const entry = entryCandidates.length
      ? entryCandidates.reduce((best, id) =>
          distanceWithin(links, freshSet, id, destination) <
          distanceWithin(links, freshSet, best, destination)
            ? id
            : best,
        )
      : component[0]!;

    const points = component.length;
    const cost = payoffNode ? (depth.get(payoffNode.id) ?? points) : points;
    const attachNodes = attach
      .map((id) => byId.get(id))
      .filter((node): node is RouteTreeNode => Boolean(node));
    const attachNode = attachNodes.length
      ? attachNodes.reduce((best, node) =>
          distance(best, byId.get(destination)!) <= distance(node, byId.get(destination)!)
            ? best
            : node,
        )
      : undefined;
    const endNode = byId.get(destination)!;
    limbs.push({
      rank: null,
      nodes: component,
      entry,
      payoff: payoffNode
        ? { id: payoffNode.id, name: payoffNode.name || `Node ${payoffNode.id}` }
        : null,
      points,
      cost,
      direction:
        points > 1 && attachNode && distance(attachNode, endNode) > 0
          ? compass(attachNode, endNode)
          : null,
      priority: payoffNode ? payoffPriority : NO_MATCH,
      sortKey: component[0]!,
    });
  }

  limbs.sort((a, b) => {
    // A limb that reaches nothing is not a direction: it always ranks last.
    const named = Number(a.payoff === null) - Number(b.payoff === null);
    if (named !== 0) return named;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (a.points !== b.points) return a.points - b.points;
    return a.sortKey - b.sortKey;
  });

  let rank = 0;
  return {
    limbs: limbs.map(({ priority: _priority, sortKey: _sortKey, ...limb }) => ({
      ...limb,
      rank: limb.payoff ? (rank += 1) : null,
    })),
  };
}

function distance(a: RouteTreeNode, b: RouteTreeNode): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Shortest hop count between two nodes of one limb; `Infinity` when unconnected. */
function distanceWithin(
  links: Map<number, number[]>,
  allowed: ReadonlySet<number>,
  from: number,
  to: number,
): number {
  if (from === to) return 0;
  const seen = new Set([from]);
  let frontier = [from];
  for (let distance = 1; frontier.length > 0; distance += 1) {
    const next: number[] = [];
    for (const at of frontier) {
      for (const other of links.get(at) ?? []) {
        if (!allowed.has(other) || seen.has(other)) continue;
        if (other === to) return distance;
        seen.add(other);
        next.push(other);
      }
    }
    frontier = next;
  }
  return Infinity;
}
