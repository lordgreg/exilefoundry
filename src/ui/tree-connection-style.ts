/** Screen-space connection widths shared by both games and ascendancy trees. */
export const TREE_CONNECTION = {
  inactive: {
    color: '#25303d',
    opacity: 1,
    width: 1,
  },
  active: {
    casingColor: '#111318',
    casingWidth: 4.25,
    coreWidth: 2.4,
    opacity: 1,
  },
  colors: {
    poe1Allocated: '#f0b94f',
    poe1New: '#65d997',
    poe2Allocated: '#d4a84f',
    poe2New: '#4ade80',
    ascendancyAllocated: '#e5be68',
    ascendancyNew: '#65d997',
    refunded: '#ff8b8b',
  },
} as const;

export interface ConnectionPoint {
  x: number;
  y: number;
}

/**
 * Stop a connection at the visible node boundary. The 35% cap keeps short,
 * dense edges present even when sprite frames are larger than their spacing.
 */
export function trimConnectionToNodes(
  from: ConnectionPoint,
  to: ConnectionPoint,
  fromRadius: number,
  toRadius: number,
): { from: ConnectionPoint; to: ConnectionPoint } | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length <= 0) return null;
  const fromTrim = Math.min(Math.max(0, fromRadius), length * 0.35);
  const toTrim = Math.min(Math.max(0, toRadius), length * 0.35);
  const ux = dx / length;
  const uy = dy / length;
  return {
    from: { x: from.x + ux * fromTrim, y: from.y + uy * fromTrim },
    to: { x: to.x - ux * toTrim, y: to.y - uy * toTrim },
  };
}
