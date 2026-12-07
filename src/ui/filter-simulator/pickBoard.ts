import type { MatchResult } from '../../core/preview/match.ts';

/**
 * A representative spread of drops laid out on the demo ground. Positions are
 * fixed, so switching the theme restyles the labels in place.
 */
export const BOARD_SPOTS: readonly { x: number; y: number }[] = [
  { x: 20, y: 18 },
  { x: 52, y: 16 },
  { x: 82, y: 20 },
  { x: 16, y: 50 },
  { x: 46, y: 48 },
  { x: 76, y: 52 },
  { x: 18, y: 82 },
  { x: 48, y: 84 },
  { x: 78, y: 82 },
];

/** Roughly four in five drops belong to the selection; the rest show the hide. */
const VISIBLE_SHARE = 0.8;

function shuffled<T>(values: readonly T[]): T[] {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [next[index], next[swap]] = [next[swap]!, next[index]!];
  }
  return next;
}

export interface BoardCandidate<T> {
  item: T;
  result: MatchResult;
  spot: { x: number; y: number };
}

/**
 * Picks a fresh board for every filter state: 80% of the spots are items the
 * filter shows, 20% are items it hides, and the pool is shuffled so the card
 * does not read as a static screenshot. Sample ids are deduplicated because the
 * catalogues keep historical fixtures with overlapping ids.
 */
export function pickBoard<T extends { id: string }>(
  items: readonly T[],
  evaluate: (item: T) => MatchResult,
  spots: readonly { x: number; y: number }[] = BOARD_SPOTS,
): BoardCandidate<T>[] {
  const seen = new Set<string>();
  const shown: { item: T; result: MatchResult }[] = [];
  const hidden: { item: T; result: MatchResult }[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const result = evaluate(item);
    (result.shown ? shown : hidden).push({ item, result });
  }

  const target = spots.length;
  const shownOrder = shuffled(shown);
  const hiddenOrder = shuffled(hidden);
  const visibleCount = Math.min(shownOrder.length, Math.round(target * VISIBLE_SHARE));
  const hiddenCount = Math.min(hiddenOrder.length, target - visibleCount);
  const picked = [
    ...shownOrder.slice(0, visibleCount),
    ...hiddenOrder.slice(0, hiddenCount),
  ];
  // A filter that shows (or hides) nearly everything must still fill the board.
  if (picked.length < target) {
    picked.push(
      ...shownOrder.slice(visibleCount, visibleCount + target - picked.length),
      ...hiddenOrder.slice(hiddenCount, hiddenCount + target - picked.length),
    );
  }

  return shuffled(picked)
    .slice(0, target)
    .map((entry, index) => ({ ...entry, spot: spots[index]! }));
}
