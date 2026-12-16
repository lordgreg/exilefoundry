/**
 * Editorial ratings and the catalogue medal.
 *
 * The axes use 1–10 where 10 is best. `cost` is the inverse of currency: 10
 * means cheap to self-fund. Only `tankiness` and `cost` are required; the other
 * axes are optional editorial context. The medal is a presentation summary and
 * never a verification gate.
 */

export interface BuildRatings {
  tankiness: number;
  /** Optional editorial context; not part of the medal. */
  singleTarget?: number;
  clear?: number;
  /** 10 = cheapest to self-fund. */
  cost: number;
  /** Optional campaign context; never part of the medal. */
  leveling?: number | null;
}

export type BuildMedal = 'C' | 'B' | 'A' | 'S' | 'S+';

/** A 9 or 10 is the score the UI marks when it has no supporting review. */
export const HIGH_RATING = 9;

/** The two axes the catalogue medal summarizes. */
export const MEDAL_AXES = ['tankiness', 'cost'] as const;

/** Returns the authored ratings unchanged; kept as the single seeding helper. */
export function canonicalRatings(ratings: BuildRatings): BuildRatings {
  return { ...ratings };
}

/** The medal from the two required axes. */
export function medalFor(ratings: BuildRatings): BuildMedal {
  const values = [ratings.tankiness, ratings.cost];
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const minimum = Math.min(...values);
  if (minimum >= 9 && average >= 9.5) return 'S+';
  if (average >= 8 && minimum >= 6) return 'S';
  if (average >= 6.5 && minimum >= 5) return 'A';
  if (average > 5.5) return 'B';
  return 'C';
}


/** Ten playstyle factors used by the Find my build wizard. */
export const FUN_FACTOR_IDS = [
  'smash',
  'boom',
  'survive',
  'combo',
  'active',
  'flow',
  'mastery',
  'spectacle',
  'progression',
  'variety',
] as const;
export type FunFactorId = (typeof FUN_FACTOR_IDS)[number];
export type FunRatings = Record<FunFactorId, number>;

export interface FunFactor {
  id: FunFactorId;
  label: string;
  description: string;
}

export const FUN_FACTORS: readonly FunFactor[] = [
  { id: 'smash', label: 'Smash', description: 'Heavy hits, screen wipes and power fantasy.' },
  { id: 'boom', label: 'Boom', description: 'Chain explosions, shatters and overkill payoff.' },
  { id: 'survive', label: 'Survive', description: 'Not dying: forgiving defence, recovery and panic buttons.' },
  { id: 'combo', label: 'Combo', description: 'Active setup → payoff combos you trigger yourself.' },
  { id: 'active', label: 'Active', description: 'Constant aiming, timing and decisions — not passive melt or run-around.' },
  { id: 'flow', label: 'Flow', description: 'Pack-to-pack pace, movement feel and low downtime.' },
  { id: 'mastery', label: 'Mastery', description: 'Easy to learn, rewarding to pilot; skill expression matters.' },
  { id: 'spectacle', label: 'Spectacle', description: 'Visual and audio payoff plus a satisfying build fantasy.' },
  { id: 'progression', label: 'Progression', description: 'Comes online smoothly and upgrades feel meaningful.' },
  { id: 'variety', label: 'Variety', description: 'Keeps encounters and skills fresh across a long league.' },
];
