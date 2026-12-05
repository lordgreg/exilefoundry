import { describe, expect, it } from 'vitest';
import type {
  BuildRatingSummary,
  RatingAxis,
  RatingRecord,
  RatingSummary,
} from '../core/builds/ratings.ts';
import {
  evidenceHeadline,
  presentableMedal,
  ratingConfidenceLabel,
  ratingsView,
  ratingStatusLabel,
  ratingValueLabel,
  signOffLabel,
} from './ratingView.ts';

const ENDGAME = ['tankiness', 'singleTarget', 'clear', 'cost'] as const;

function record(
  axis: RatingAxis,
  value: number | null,
  extra: Partial<RatingRecord> = {},
): RatingRecord {
  return {
    axis,
    value,
    status: 'UNMEASURED',
    confidence: null,
    rationale: null,
    evidence: [],
    limitations: [],
    facts: [],
    comparator: null,
    gap: null,
    legacy: false,
    provisional: true,
    signed: null,
    signOff: 'missing',
    claimHash: '0000000000000000',
    factsHash: null,
    ...extra,
  };
}

function summary(
  axis: RatingAxis,
  value: number | null,
  extra: Partial<RatingSummary> = {},
): RatingSummary {
  return {
    axis,
    value,
    status: 'UNMEASURED',
    confidence: null,
    provisional: true,
    legacy: false,
    signOff: 'missing',
    ...extra,
  };
}

describe('ratingsView', () => {
  it('treats a pre-migration numeric rating as legacy and provisional', () => {
    const view = ratingsView({
      ratings: { tankiness: 10, singleTarget: 10, clear: 9, cost: 9 },
    });
    expect(view).not.toBeNull();
    expect(view!.endgame.map((axis) => axis.value)).toEqual([10, 10, 9, 9]);
    expect(view!.endgame.every((axis) => axis.legacy && axis.provisional)).toBe(true);
    expect(view!.endgame.every((axis) => axis.high)).toBe(true);
    expect(evidenceHeadline(view!)).toMatchObject({
      tone: 'unproven-high',
      label: '4 high scores unproven',
    });
  });

  it('shows campaign leveling as a distinct unmeasured axis, not a zero', () => {
    const view = ratingsView({
      ratings: { tankiness: 7, singleTarget: 8, clear: 6, cost: 8, leveling: null },
    });
    expect(view!.leveling).toMatchObject({
      axis: 'leveling',
      value: null,
      unmeasured: true,
      legacy: false,
      scope: 'Acts 1–10 · campaign',
    });
    expect(ratingValueLabel(view!.leveling)).toBe('Unmeasured');
    expect(view!.unmeasuredCount).toBe(1);
  });

  it('prefers the detail evidence record over the numbers and the summary', () => {
    const evidence = Object.fromEntries(
      [...ENDGAME, 'leveling' as const].map((axis) => [
        axis,
        record(axis, axis === 'leveling' ? null : 8, { status: 'UNMEASURED', legacy: false }),
      ]),
    );
    const view = ratingsView({
      ratings: { tankiness: 4, singleTarget: 8, clear: 6, cost: 8, leveling: null },
      ratingEvidence: {
        ...(evidence as Record<RatingAxis, RatingRecord>),
        tankiness: record('tankiness', 7, {
          status: 'REVIEWED',
          confidence: 'high',
          rationale: 'Layered armour and block hold against realistic hits.',
          evidence: ['maps-red max hit: 12k physical'],
          limitations: ['Conditional on a granite flask'],
          facts: ['gates.maps-red.metrics.ehp'],
          comparator: {
            build: 'ice-shot-deadeye',
            stage: 'red maps, five-link, no flasks',
            comparison: 'less recovery',
          },
          legacy: false,
          provisional: false,
          signOff: 'signed',
          signed: { by: 'reviewer', at: '2026-11-01T00:00:00.000Z', claimHash: 'a', factsHash: 'b' },
        }),
      },
    });
    const tankiness = view!.endgame[0];
    expect(tankiness.value).toBe(7);
    expect(tankiness.status).toBe('REVIEWED');
    expect(tankiness.confidence).toBe('high');
    expect(tankiness.rationale).toContain('Layered armour');
    expect(tankiness.evidence).toEqual(['maps-red max hit: 12k physical']);
    expect(tankiness.limitations).toEqual(['Conditional on a granite flask']);
    expect(tankiness.comparator).toEqual({
      build: 'ice-shot-deadeye',
      stage: 'red maps, five-link, no flasks',
      comparison: 'less recovery',
    });
    expect(tankiness.signedBy).toBe('reviewer');
    expect(tankiness.provisional).toBe(false);
  });

  it('uses the catalogue summary when the full record is not loaded', () => {
    const ratingSummary = Object.fromEntries(
      [...ENDGAME, 'leveling' as const].map((axis) => [
        axis,
        axis === 'leveling'
          ? summary(axis, null)
          : summary(axis, 8, {
              status: 'REVIEWED',
              confidence: 'medium',
              legacy: false,
              provisional: false,
              signOff: 'signed',
            }),
      ]),
    ) as BuildRatingSummary;
    const view = ratingsView({
      ratings: { tankiness: 8, singleTarget: 8, clear: 8, cost: 8 },
      ratingSummary,
    });
    expect(view!.endgame.every((axis) => axis.status === 'REVIEWED')).toBe(true);
    expect(view!.endgame.every((axis) => !axis.legacy)).toBe(true);
    expect(evidenceHeadline(view!)).toMatchObject({
      tone: 'unmeasured',
      label: 'campaign unmeasured',
    });
  });

  it('returns null for a build with no ratings at all', () => {
    expect(ratingsView({})).toBeNull();
  });

  it('presents a medal only when every endgame score has current evidence and sign-off', () => {
    const records = Object.fromEntries(
      [...ENDGAME, 'leveling' as const].map((axis) => [
        axis,
        axis === 'leveling'
          ? summary(axis, 3)
          : summary(axis, 8, {
              status: 'REVIEWED',
              provisional: false,
              signOff: 'signed',
            }),
      ]),
    ) as BuildRatingSummary;
    const source = {
      ratings: { tankiness: 8, singleTarget: 8, clear: 8, cost: 8, leveling: 3 },
      ratingSummary: records,
    };

    expect(presentableMedal(source, 'S')).toBe('S');
    expect(
      presentableMedal(
        { ...source, ratingSummary: { ...records, clear: summary('clear', 8) } },
        'S',
      ),
    ).toBeUndefined();
    expect(
      presentableMedal(
        { ...source, ratings: { ...source.ratings, leveling: 10 } },
        'S',
      ),
    ).toBe('S');
    expect(presentableMedal(source, undefined)).toBeUndefined();
  });
});

describe('rating labels', () => {
  it('names every status and confidence without inventing vocabulary', () => {
    expect(ratingStatusLabel('VERIFIED')).toBe('Verified');
    expect(ratingStatusLabel('REVIEWED')).toBe('Reviewed');
    expect(ratingStatusLabel('ESTIMATED')).toBe('Estimated');
    expect(ratingStatusLabel('UNMEASURED')).toBe('Unmeasured');
    expect(ratingConfidenceLabel('medium')).toBe('confidence: medium');
    expect(ratingConfidenceLabel(null)).toBeNull();
  });

  it('describes sign-off states', () => {
    expect(signOffLabel('signed')).toBe('signed off');
    expect(signOffLabel('stale')).toBe('sign-off stale');
    expect(signOffLabel('missing')).toBe('not signed off');
  });
});
