import type {
  BuildMedal,
  BuildRatingEvidence,
  BuildRatingSummary,
  BuildRatings,
  RatingAxis,
  RatingComparator,
  RatingConfidence,
  RatingSignOff,
  RatingStatus,
} from '../core/builds/ratings.ts';
import {
  HIGH_RATING,
  RATING_AXES,
  RATING_LEVELING_AXIS,
} from '../core/builds/ratings.ts';

/**
 * The published rating methodology is a repository document, not a Vite page;
 * the site links to it on GitHub so the rules stay next to the data.
 */
export const RATING_METHODOLOGY_URL =
  'https://github.com/lordgreg/exilefoundry/blob/master/docs/RATINGS.md';

export interface RatingSource {
  ratings?: BuildRatings;
  ratingSummary?: BuildRatingSummary;
  ratingEvidence?: BuildRatingEvidence;
}

/**
 * Medal visibility is a presentation choice, not a publication gate. Campaign
 * ratings are intentionally excluded: the medal describes endgame only.
 */
export function presentableMedal(
  source: RatingSource,
  medal: BuildMedal | undefined,
): BuildMedal | undefined {
  if (!medal) return undefined;
  const view = ratingsView(source);
  if (!view) return undefined;
  return view.endgame.every(
    (axis) =>
      axis.value !== null &&
      !axis.provisional &&
      axis.signOff === 'signed' &&
      (axis.status === 'REVIEWED' || axis.status === 'VERIFIED'),
  )
    ? medal
    : undefined;
}

/** One axis as the UI needs it, resolved from whichever compiled shape exists. */
export interface RatingAxisView {
  axis: RatingAxis;
  label: string;
  shortLabel: string;
  /** Endgame or the Acts 1–10 campaign. */
  scope: string;
  value: number | null;
  status: RatingStatus;
  confidence: RatingConfidence | null;
  legacy: boolean;
  provisional: boolean;
  signOff: RatingSignOff;
  rationale: string | null;
  evidence: string[];
  limitations: string[];
  facts: string[];
  comparator: RatingComparator | null;
  gap: string | null;
  signedBy: string | null;
  signedAt: string | null;
  claimHash: string | null;
  /** A 9 or 10: the score the methodology asks the site to mark when unsupported. */
  high: boolean;
  /** No score at all, distinct from a legacy score whose evidence is unmeasured. */
  unmeasured: boolean;
}

export interface RatingsView {
  endgame: RatingAxisView[];
  leveling: RatingAxisView;
  legacyCount: number;
  provisionalCount: number;
  unmeasuredCount: number;
  allSigned: boolean;
}

const SHORT_LABEL: Record<RatingAxis, string> = {
  tankiness: 'Tank',
  singleTarget: 'ST',
  clear: 'Clear',
  cost: 'Cost',
  leveling: 'Acts',
};

const LABEL: Record<RatingAxis, string> = {
  tankiness: RATING_AXES[0].label,
  singleTarget: RATING_AXES[1].label,
  clear: RATING_AXES[2].label,
  cost: RATING_AXES[3].label,
  leveling: RATING_LEVELING_AXIS.label,
};

function rawValue(source: RatingSource, axis: RatingAxis): number | null {
  if (axis === 'leveling') {
    const value = source.ratings?.leveling;
    return typeof value === 'number' ? value : null;
  }
  const value = source.ratings?.[axis];
  return typeof value === 'number' ? value : null;
}

/**
 * A detail build carries the full record; the catalogue index carries only the
 * compact summary. Either may be absent while a migration is in flight, so a
 * number with no metadata is shown as the legacy, provisional score it is.
 */
function axisView(source: RatingSource, axis: RatingAxis): RatingAxisView {
  const evidence = source.ratingEvidence?.[axis];
  const summary = source.ratingSummary?.[axis];
  const fallback = rawValue(source, axis);
  const value = evidence ? evidence.value : summary ? summary.value : fallback;
  const hasMetadata = Boolean(evidence ?? summary);
  const legacy = evidence?.legacy ?? summary?.legacy ?? (!hasMetadata && value !== null);
  const status = evidence?.status ?? summary?.status ?? 'UNMEASURED';
  const provisional = evidence?.provisional ?? summary?.provisional ?? true;

  return {
    axis,
    label: LABEL[axis],
    shortLabel: SHORT_LABEL[axis],
    scope: axis === 'leveling' ? 'Acts 1–10 · campaign' : 'Endgame',
    value,
    status,
    confidence: evidence?.confidence ?? summary?.confidence ?? null,
    legacy,
    provisional,
    signOff: evidence?.signOff ?? summary?.signOff ?? 'missing',
    rationale: evidence?.rationale ?? null,
    evidence: evidence?.evidence ?? [],
    limitations: evidence?.limitations ?? [],
    facts: evidence?.facts ?? [],
    comparator: evidence?.comparator ?? null,
    gap: evidence?.gap ?? null,
    signedBy: evidence?.signed?.by ?? null,
    signedAt: evidence?.signed?.at ?? null,
    claimHash: evidence?.claimHash ?? null,
    high: value !== null && value >= HIGH_RATING,
    unmeasured: value === null,
  };
}

/** Null when a build has no ratings at all, so callers can omit the block. */
export function ratingsView(source: RatingSource): RatingsView | null {
  if (!source.ratings && !source.ratingSummary && !source.ratingEvidence) return null;
  const endgame = (['tankiness', 'singleTarget', 'clear', 'cost'] as const).map((axis) =>
    axisView(source, axis),
  );
  const leveling = axisView(source, 'leveling');
  const all = [...endgame, leveling];
  return {
    endgame,
    leveling,
    legacyCount: all.filter((axis) => axis.legacy).length,
    provisionalCount: all.filter((axis) => axis.provisional).length,
    unmeasuredCount: all.filter((axis) => axis.unmeasured).length,
    allSigned: all.every(
      (axis) => axis.value !== null && axis.signOff === 'signed' && !axis.provisional,
    ),
  };
}

export function ratingStatusLabel(status: RatingStatus): string {
  if (status === 'VERIFIED') return 'Verified';
  if (status === 'REVIEWED') return 'Reviewed';
  if (status === 'ESTIMATED') return 'Estimated';
  return 'Unmeasured';
}

export function ratingConfidenceLabel(confidence: RatingConfidence | null): string | null {
  return confidence ? `confidence: ${confidence}` : null;
}

export function signOffLabel(signOff: RatingSignOff): string {
  if (signOff === 'signed') return 'signed off';
  if (signOff === 'stale') return 'sign-off stale';
  return 'not signed off';
}

/** `10/10`, or the distinct unmeasured state, never a zero. */
export function ratingValueLabel(axis: RatingAxisView): string {
  return axis.unmeasured ? 'Unmeasured' : `${axis.value}/10`;
}

export type EvidenceTone = 'signed' | 'unproven-high' | 'legacy' | 'unmeasured' | 'provisional';

export interface EvidenceHeadline {
  label: string;
  tone: EvidenceTone;
  title: string;
}

/**
 * One compact phrase for the catalogue. High scores win the headline because an
 * unsupported 9 or 10 is the claim a reader must not mistake for a review.
 */
export function evidenceHeadline(view: RatingsView): EvidenceHeadline {
  const all = [...view.endgame, view.leveling];
  const highUnproven = all.filter((axis) => axis.high && axis.provisional).length;
  const unmeasured = all.filter((axis) => axis.unmeasured);

  if (view.allSigned) {
    return {
      label: 'signed',
      tone: 'signed',
      title: 'Every axis has a recorded rationale and a current reviewer sign-off.',
    };
  }
  if (highUnproven > 0) {
    return {
      label: `${highUnproven} high score${highUnproven === 1 ? '' : 's'} unproven`,
      tone: 'unproven-high',
      title:
        'At least one 9/10 has no structured evidence or sign-off. The number is carried, not proven.',
    };
  }
  if (view.legacyCount > 0) {
    return {
      label: `${view.legacyCount} legacy score${view.legacyCount === 1 ? '' : 's'}`,
      tone: 'legacy',
      title:
        'These scores predate the evidence schema: rationale, limitations and sign-off are missing.',
    };
  }
  if (unmeasured.length === 1 && unmeasured[0].axis === 'leveling') {
    return {
      label: 'campaign unmeasured',
      tone: 'unmeasured',
      title: 'The Acts 1–10 campaign route has not been assessed for this build.',
    };
  }
  if (unmeasured.length > 0) {
    return {
      label: `${unmeasured.length} axes unmeasured`,
      tone: 'unmeasured',
      title: 'Those axes have no score; the gap is recorded instead of guessed.',
    };
  }
  if (view.provisionalCount > 0) {
    return {
      label: `${view.provisionalCount} provisional`,
      tone: 'provisional',
      title: 'A score is estimated or its sign-off is stale; it is not a verified claim.',
    };
  }
  return {
    label: 'documented',
    tone: 'signed',
    title: 'Every axis carries a structured evidence record.',
  };
}
