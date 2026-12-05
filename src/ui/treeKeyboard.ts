/**
 * Keyboard navigation for the passive-tree thumbnail.
 *
 * Pure functions, so the choice of a neighbouring node can be tested without a
 * DOM. The caller only reads generated geometry through these helpers; nothing
 * here changes the allocation, the route, the view or the URL.
 */

export type TreeDirection = 'up' | 'right' | 'down' | 'left';

/** The node facts a directional choice needs: an id and a tree-space position. */
export interface PositionedNode {
  id: number;
  x: number;
  y: number;
}

const AXES: Record<TreeDirection, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** Maps an arrow key to a direction; any other key returns null. */
export function directionForKey(key: string): TreeDirection | null {
  switch (key) {
    case 'ArrowUp':
      return 'up';
    case 'ArrowRight':
      return 'right';
    case 'ArrowDown':
      return 'down';
    case 'ArrowLeft':
      return 'left';
    default:
      return null;
  }
}

interface Candidate<T> {
  node: T;
  /** Inside the 45° cone around the arrow's axis. */
  insideCone: boolean;
  /** Tangents of the angle away from the axis; 0 is straight ahead. */
  angle: number;
  distance: number;
}

/**
 * Picks the nearest node in the arrow's cone, then the most aligned node when
 * the cone is empty, then the lower id.
 */
function isBetter<T extends PositionedNode>(a: Candidate<T>, b: Candidate<T>): boolean {
  // A node in the cone beats a closer node off to the side: pressing right
  // should not jump upwards just because that node is nearer.
  if (a.insideCone !== b.insideCone) return a.insideCone;
  const [primary, secondary] = a.insideCone
    ? (['distance', 'angle'] as const)
    : (['angle', 'distance'] as const);
  if (a[primary] !== b[primary]) return a[primary] < b[primary];
  if (a[secondary] !== b[secondary]) return a[secondary] < b[secondary];
  return a.node.id < b.node.id;
}

/**
 * Chooses the node an arrow key moves to.
 *
 * Only nodes with a positive component along the arrow's axis are candidates,
 * so an arrow never moves backwards. Inside the cone the nearest candidate
 * wins; outside it the most aligned candidate wins. `id` breaks every exact
 * tie, which makes the same geometry always produce the same node order.
 *
 * With no current node — the first keypress, or an id from another geometry —
 * the first node in the caller's stable geometry order is the entry point.
 */
export function nextNodeInDirection<T extends PositionedNode>(
  nodes: readonly T[],
  activeId: number | null,
  direction: TreeDirection,
): T | null {
  if (nodes.length === 0) return null;
  const active =
    activeId === null ? undefined : nodes.find((node) => node.id === activeId);
  if (!active) return nodes[0]!;

  const axis = AXES[direction];
  let best: Candidate<T> | null = null;
  for (const node of nodes) {
    if (node.id === active.id) continue;
    const dx = node.x - active.x;
    const dy = node.y - active.y;
    const forward = dx * axis.x + dy * axis.y;
    // The half-plane behind the arrow, and nodes level with the current one,
    // are not neighbours in that direction.
    if (!(forward > 0)) continue;
    const lateral = Math.abs(dx * axis.y - dy * axis.x);
    const candidate: Candidate<T> = {
      node,
      insideCone: lateral <= forward,
      angle: lateral / forward,
      distance: Math.hypot(dx, dy),
    };
    if (best === null || isBetter(candidate, best)) best = candidate;
  }
  return best?.node ?? null;
}
