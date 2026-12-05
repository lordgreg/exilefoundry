/**
 * Editorial ratings and the catalogue medal (P7).
 *
 * The four legacy axes use 1–10 where 10 is best. `cost` is the inverse of
 * currency: 10 means cheap to self-fund. `leveling` is the campaign axis, kept
 * out of the medal exactly as docs/RATINGS.md requires.
 *
 * The numeric axes stay on `ratings`; the record that supports each number is
 * a sibling (`ratingEvidence` in the seed, resolved in the compiled build). A
 * number without a record is published as UNMEASURED and provisional, never
 * with an invented rationale: docs/RATINGS.md §5 names the gap, it does not
 * fill it.
 *
 * This module stays browser-safe: it holds the public types, the axis registry
 * and the pure presentation rules. Signing and fact resolution need SHA-256 and
 * live in `ratingEvidence.ts`, which only the compiler, the signing helper and
 * the tests import.
 */

export interface BuildRatings {
  tankiness: number;
  singleTarget: number;
  clear: number;
  /** 10 = cheapest to self-fund. */
  cost: number;
  /** Campaign leveling (Acts 1–10); null means explicitly unmeasured. */
  leveling?: number | null;
}

export type BuildMedal = 'C' | 'B' | 'A' | 'S' | 'S+';

/** The four endgame axes the site publishes and the medal uses. */
export const RATING_AXES = [
  { key: 'tankiness', label: 'Tankiness' },
  { key: 'singleTarget', label: 'Single target' },
  { key: 'clear', label: 'Map clear' },
  { key: 'cost', label: 'Cost (10 = cheap)' },
] as const;

/** Campaign leveling is published beside the four endgame axes, never inside the medal. */
export const RATING_LEVELING_AXIS = { key: 'leveling', label: 'Campaign leveling' } as const;

export const RATING_ALL_AXES = [...RATING_AXES, RATING_LEVELING_AXIS] as const;

export type RatingAxis = (typeof RATING_ALL_AXES)[number]['key'];
export type EndgameRatingAxis = (typeof RATING_AXES)[number]['key'];

export const RATING_STATUSES = ['VERIFIED', 'REVIEWED', 'ESTIMATED', 'UNMEASURED'] as const;
export type RatingStatus = (typeof RATING_STATUSES)[number];

export const RATING_CONFIDENCES = ['high', 'medium', 'low'] as const;
export type RatingConfidence = (typeof RATING_CONFIDENCES)[number];

/** A score at or above this value needs a comparator and a signed record. */
export const HIGH_RATING = 9;
/**
 * An estimate stays honest and provisional, but a mechanics-backed estimate of
 * 8 is still an estimate: the status caps at 8, while a signed REVIEWED record
 * may reach 10 when the evidence in §6 of the methodology actually supports it.
 */
export const ESTIMATED_MAX = 8;

/**
 * A same-stage comparison, not a requirement that some other build already
 * carries a lower published score. `build` is optional so the comparison can be
 * an archetype baseline or a documented reference.
 */
export interface RatingComparator {
  /** Gear stage, budget, content and conditions the comparison holds at. */
  stage: string;
  /** The dimension-specific difference, and why the comparator is relevant. */
  comparison: string;
  /** Optional published build id or named reference. */
  build?: string;
}

export interface RatingSignature {
  by: string;
  at: string;
  /** SHA-256 of the score, dimension, rationale, evidence, limitations, comparator and facts it signs. */
  claimHash: string;
  /** SHA-256 of the resolved values of the facts it signs. */
  factsHash: string;
}

/** What a seed may author for one axis. The number itself lives on `ratings`. */
export interface RatingEvidenceInput {
  status: RatingStatus;
  confidence?: RatingConfidence;
  rationale?: string;
  evidence?: string[];
  limitations?: string[];
  /** Scalar game fact paths this rationale was written against, e.g. measurements.maps-red.metrics.ehp. */
  facts?: string[];
  comparator?: RatingComparator;
  /** The recorded gap for an UNMEASURED axis. */
  gap?: string;
  signed?: RatingSignature;
}

export type RatingEvidenceSeed = Partial<Record<RatingAxis, RatingEvidenceInput>>;

export type RatingSignOff = 'signed' | 'stale' | 'missing';

/** One axis as the compiled site publishes it. */
export interface RatingRecord {
  axis: RatingAxis;
  value: number | null;
  status: RatingStatus;
  confidence: RatingConfidence | null;
  rationale: string | null;
  evidence: string[];
  limitations: string[];
  facts: string[];
  comparator: RatingComparator | null;
  /** Why an unmeasured score is unmeasured; null when the axis is supported. */
  gap: string | null;
  /** True when the score predates the evidence schema. */
  legacy: boolean;
  /** The score may not be presented as verified evidence. */
  provisional: boolean;
  signed: RatingSignature | null;
  signOff: RatingSignOff;
  claimHash: string;
  factsHash: string | null;
}

export type BuildRatingEvidence = Record<RatingAxis, RatingRecord>;

/** The compact index entry: status and provenance, never a second rationale. */
export interface RatingSummary {
  axis: RatingAxis;
  value: number | null;
  status: RatingStatus;
  confidence: RatingConfidence | null;
  provisional: boolean;
  legacy: boolean;
  signOff: RatingSignOff;
}

export type BuildRatingSummary = Record<RatingAxis, RatingSummary>;

export interface RatingValues {
  tankiness: number;
  singleTarget: number;
  clear: number;
  cost: number;
  leveling?: number | null;
}

/**
 * The compiled canonical numbers from a seed's ratings. The four endgame axes
 * are required; campaign is made explicit as `null` when absent so "not
 * assessed" cannot be confused with a missing field.
 */
export function canonicalRatings(ratings: {
  tankiness: number;
  singleTarget: number;
  clear: number;
  cost: number;
  leveling?: number | null;
}): RatingValues {
  return {
    tankiness: ratings.tankiness,
    singleTarget: ratings.singleTarget,
    clear: ratings.clear,
    cost: ratings.cost,
    leveling: ratings.leveling ?? null,
  };
}

export function ratingSummaryOf(records: BuildRatingEvidence): BuildRatingSummary {
  const summary = {} as BuildRatingSummary;
  for (const { key: axis } of RATING_ALL_AXES) {
    const record = records[axis];
    summary[axis] = {
      axis,
      value: record.value,
      status: record.status,
      confidence: record.confidence,
      provisional: record.provisional,
      legacy: record.legacy,
      signOff: record.signOff,
    };
  }
  return summary;
}

/**
 * Only a signed REVIEWED/VERIFIED single-target record may be presented as a
 * Boss killer. A legacy number is carried, not proven.
 */
export function supportsBossKiller(record: RatingRecord | undefined): boolean {
  return Boolean(
    record &&
      record.value !== null &&
      record.value >= HIGH_RATING &&
      !record.provisional &&
      record.signOff === 'signed' &&
      (record.status === 'REVIEWED' || record.status === 'VERIFIED'),
  );
}

/**
 * Axes that keep the build in draft: a REVIEWED/VERIFIED claim needs a valid
 * signature before the catalogue may publish it. Legacy UNMEASURED high scores
 * are not blockers; they are already provisional and not verified claims.
 */
export function ratingPublishBlockers(records: BuildRatingEvidence): RatingAxis[] {
  const blockers: RatingAxis[] = [];
  for (const { key: axis } of RATING_ALL_AXES) {
    const record = records[axis];
    if (
      (record.status === 'REVIEWED' || record.status === 'VERIFIED') &&
      record.signOff !== 'signed'
    ) {
      blockers.push(axis);
    }
  }
  return blockers;
}

export function medalFor(ratings: BuildRatings): BuildMedal {
  const values = [ratings.tankiness, ratings.singleTarget, ratings.clear, ratings.cost];
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const minimum = Math.min(...values);
  if (minimum >= 9 && average >= 9.5) return 'S+';
  if (average >= 8 && minimum >= 6) return 'S';
  if (average >= 6.5 && minimum >= 5) return 'A';
  if (average > 5.5) return 'B';
  return 'C';
}
