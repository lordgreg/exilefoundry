import type { BuildMedal, BuildRatings } from '../builds/ratings.ts';
import type { GameId } from '../games/types.ts';

/**
 * One shared tier list for both games.
 *
 * Game adapters supply the same normalized build shape; this module owns the
 * category definitions, eligibility tags, weights and tier boundaries. League
 * start and SSF only rank builds carrying their eligibility tag; Endgame ranks
 * every published build. Nothing here branches on the game, so a PoE 1 and a
 * PoE 2 build with the same ratings and eligibility always land in the same
 * tier.
 */

export const TIER_LIST_CATEGORY_IDS = ['league-start', 'endgame', 'ssf'] as const;
export type TierListCategoryId = (typeof TIER_LIST_CATEGORY_IDS)[number];

export const TIER_GRADES = ['S+', 'S', 'A', 'B', 'C'] as const;
export type TierGrade = (typeof TIER_GRADES)[number];

/** Editorial role tags. Category tags gate board eligibility; the others are reader hints. */
export const TIER_LIST_TAGS = [
  'league-start',
  'endgame',
  'ssf',
  'bosskiller',
  'hardcore',
] as const;
export type TierListTag = (typeof TIER_LIST_TAGS)[number];

export type UniqueRequirement = 'none' | 'common' | 'trade';
export type RatingAxis = 'tankiness' | 'singleTarget' | 'clear' | 'cost' | 'leveling';

export const RATING_AXIS_LABELS: Record<RatingAxis, string> = {
  tankiness: 'Tank',
  singleTarget: 'Boss',
  clear: 'Clear',
  cost: 'Cost',
  leveling: 'Leveling',
};

export const TAG_LABELS: Record<TierListTag, string> = {
  'league-start': 'League start',
  endgame: 'Endgame',
  ssf: 'SSF',
  bosskiller: 'Bosskiller',
  hardcore: 'Hardcore',
};

export interface TierListBuild {
  id: string;
  game: GameId;
  name: string;
  className: string;
  ascendancy: string;
  mainSkill: string;
  summary: string;
  href: string;
  image?: string;
  thumbnail?: string;
  ratings?: BuildRatings;
  medal?: BuildMedal;
  season?: string;
  /** Whether the guide requires a unique, and whether self-found can supply it. */
  uniqueRequirement: UniqueRequirement;
  /** Named required uniques when the game data exposes them. */
  requiredUniques: readonly string[];
  tags: readonly TierListTag[];
}

export interface CategoryWeight {
  axis: RatingAxis;
  /** Percent shown in the UI, e.g. 40 for 40%. */
  weight: number;
}

export interface TierListCategory {
  id: TierListCategoryId;
  label: string;
  shortLabel: string;
  kicker: string;
  description: string;
  /** Tag a build must carry to be ranked on this board; omitted means every build. */
  eligibilityTag?: TierListTag;
  weights: readonly CategoryWeight[];
  criteria: readonly string[];
}

export const TIER_LIST_CATEGORIES: readonly TierListCategory[] = [
  {
    id: 'league-start',
    label: 'League start',
    shortLabel: 'Start',
    kicker: 'Fresh league',
    description:
      'Only builds without a required unique are ranked; leveling and cost lead the score, so smooth campaigns and affordable starts rise to the top.',
    eligibilityTag: 'league-start',
    weights: [
      { axis: 'leveling', weight: 40 },
      { axis: 'cost', weight: 30 },
      { axis: 'clear', weight: 20 },
      { axis: 'tankiness', weight: 10 },
    ],
    criteria: [
      'No required unique',
      '40% leveling · 30% cost · 20% clear · 10% tank',
    ],
  },
  {
    id: 'endgame',
    label: 'Endgame bossing',
    shortLabel: 'Endgame',
    kicker: 'Bossing & pinnacle',
    description:
      'Boss damage leads the score, with enough defence and clear to reach and repeat top-end encounters.',
    weights: [
      { axis: 'singleTarget', weight: 45 },
      { axis: 'tankiness', weight: 25 },
      { axis: 'clear', weight: 20 },
      { axis: 'cost', weight: 10 },
    ],
    criteria: [
      'Every published build',
      '45% boss damage · 25% tank · 20% clear · 10% cost',
    ],
  },
  {
    id: 'ssf',
    label: 'SSF',
    shortLabel: 'SSF',
    kicker: 'Self-found & crafted',
    description:
      'Ranks self-found-ready builds on cost and survivability; trade-only builds and chase uniques are left out.',
    eligibilityTag: 'ssf',
    weights: [
      { axis: 'cost', weight: 35 },
      { axis: 'tankiness', weight: 25 },
      { axis: 'clear', weight: 20 },
      { axis: 'singleTarget', weight: 10 },
      { axis: 'leveling', weight: 10 },
    ],
    criteria: [
      'No trade-only requirement',
      '35% cost · 25% tank · 20% clear · 10% boss · 10% leveling',
    ],
  },
];

export interface TierThreshold {
  tier: TierGrade;
  minimum: number;
}

/** Published once, shared by both games. */
export const TIER_THRESHOLDS: readonly TierThreshold[] = [
  { tier: 'S+', minimum: 8 },
  { tier: 'S', minimum: 7.5 },
  { tier: 'A', minimum: 7 },
  { tier: 'B', minimum: 6.5 },
  { tier: 'C', minimum: Number.NEGATIVE_INFINITY },
];

export interface RankedTierBuild {
  build: TierListBuild;
  category: TierListCategoryId;
  score: number;
  tier: TierGrade;
}

export interface TierGroup {
  tier: TierGrade;
  builds: RankedTierBuild[];
}

export function categoryFor(id: TierListCategoryId): TierListCategory {
  return TIER_LIST_CATEGORIES.find((category) => category.id === id) ?? TIER_LIST_CATEGORIES[0]!;
}

export function tierForScore(score: number): TierGrade {
  return TIER_THRESHOLDS.find((threshold) => score >= threshold.minimum)?.tier ?? 'C';
}

function ratingFor(ratings: BuildRatings | undefined, axis: RatingAxis): number | undefined {
  if (!ratings) return undefined;
  const value = ratings[axis];
  return typeof value === 'number' ? value : undefined;
}

/**
 * Weighted 1–10 score for one category. Missing axes make the build unranked
 * instead of guessing a fill value.
 */
export function scoreForCategory(
  build: Pick<TierListBuild, 'ratings'>,
  categoryId: TierListCategoryId,
): number | undefined {
  const category = categoryFor(categoryId);
  let total = 0;
  for (const { axis, weight } of category.weights) {
    const value = ratingFor(build.ratings, axis);
    if (value === undefined) return undefined;
    total += value * weight;
  }
  return Math.round((total / 100) * 100) / 100;
}

/** Weighted category score and its letter grade, when the build is scorable. */
export function gradeForCategory(
  build: Pick<TierListBuild, 'ratings'>,
  categoryId: TierListCategoryId,
): { score: number; tier: TierGrade } | undefined {
  const score = scoreForCategory(build, categoryId);
  return score === undefined ? undefined : { score, tier: tierForScore(score) };
}

/** Whether a build may appear on a category board. */
export function isEligibleForCategory(
  build: Pick<TierListBuild, 'tags'>,
  categoryId: TierListCategoryId,
): boolean {
  const tag = categoryFor(categoryId).eligibilityTag;
  return tag === undefined || build.tags.includes(tag);
}

/** Rank every eligible, scorable build, highest score first with stable tie-breaks. */
export function rankTierList(
  builds: readonly TierListBuild[],
  categoryId: TierListCategoryId,
): RankedTierBuild[] {
  return builds
    .filter((build) => isEligibleForCategory(build, categoryId))
    .flatMap((build): RankedTierBuild[] => {
      const score = scoreForCategory(build, categoryId);
      if (score === undefined) return [];
      return [{ build, category: categoryId, score, tier: tierForScore(score) }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.build.ratings?.tankiness ?? 0) - (a.build.ratings?.tankiness ?? 0) ||
        a.build.name.localeCompare(b.build.name),
    );
}

/** All grade bands in display order, including empty ones. */
export function groupTierList(ranked: readonly RankedTierBuild[]): TierGroup[] {
  return TIER_GRADES.map((tier) => ({
    tier,
    builds: ranked.filter((entry) => entry.tier === tier),
  }));
}

export function formatScore(score: number): string {
  return score.toFixed(1);
}

export function uniqueRequirementLabel(build: Pick<TierListBuild, 'uniqueRequirement' | 'requiredUniques'>): string {
  if (build.uniqueRequirement === 'none') return 'No required unique';
  const names = build.requiredUniques.filter(Boolean);
  if (build.uniqueRequirement === 'trade') {
    return names.length > 0 ? `Requires unique: ${names.join(', ')}` : 'Requires unique';
  }
  return names.length > 0 ? `Common unique: ${names.join(', ')}` : 'Common unique only';
}
