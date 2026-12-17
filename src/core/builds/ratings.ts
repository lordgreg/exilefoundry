import { gradeForCategory } from '../tier-list/tier-list.ts';

/**
 * Editorial ratings and the catalogue medal.
 *
 * The axes use 1–10 where 10 is best. `cost` is the inverse of currency: 10
 * means cheap to self-fund. The medal is the Endgame tier grade: the weighted
 * score of boss damage, tankiness, clear and cost from the Tier List. Campaign
 * leveling is rated separately and never moves the medal.
 */

export interface BuildRatings {
  tankiness: number;
  /** Boss / single-target rating; part of the Endgame tier grade. */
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

/** Returns the authored ratings unchanged; kept as the single seeding helper. */
export function canonicalRatings(ratings: BuildRatings): BuildRatings {
  return { ...ratings };
}

export interface EndgameRating {
  medal: BuildMedal;
  score: number;
}

/** The Endgame tier grade and weighted score, when all four axes are rated. */
export function endgameRatingFor(ratings: BuildRatings): EndgameRating | undefined {
  const grade = gradeForCategory({ ratings, tags: ['endgame'] }, 'endgame');
  return grade ? { medal: grade.tier, score: grade.score } : undefined;
}

/** The medal from the four endgame axes: boss, tank, clear and cost. */
export function medalFor(ratings: BuildRatings): BuildMedal | undefined {
  return endgameRatingFor(ratings)?.medal;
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
