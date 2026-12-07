/**
 * The ascendancy tree is rooted at the start node and branches to every
 * notable. When a step only authors the major picks (or the measurement has no
 * path for that checkpoint), the panel still has to light the whole path from
 * the start to each pick; otherwise the chosen notables float unconnected.
 */
export function ascendancyPathIds(
  edges: readonly (readonly [number, number])[],
  startId: number,
  targets: readonly number[],
): Set<number> {
  const adjacency = new Map<number, number[]>();
  for (const [from, to] of edges) {
    const fromLinks = adjacency.get(from) ?? [];
    fromLinks.push(to);
    adjacency.set(from, fromLinks);
    const toLinks = adjacency.get(to) ?? [];
    toLinks.push(from);
    adjacency.set(to, toLinks);
  }

  const selected = new Set<number>([startId]);
  for (const target of targets) {
    const previous = new Map<number, number | null>([[startId, null]]);
    const queue = [startId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === target) break;
      for (const next of adjacency.get(current) ?? []) {
        if (previous.has(next)) continue;
        previous.set(next, current);
        queue.push(next);
      }
    }
    if (!previous.has(target)) continue;
    for (let cursor: number | null = target; cursor !== null; cursor = previous.get(cursor) ?? null) {
      selected.add(cursor);
    }
  }
  return selected;
}
