import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ESTIMATED_MAX,
  medalFor,
  ratingPublishBlockers,
  ratingSummaryOf,
  supportsBossKiller,
  type RatingAxis,
  type RatingEvidenceInput,
  type RatingEvidenceSeed,
  type RatingValues,
} from './ratings.ts';
import {
  ratingClaimHash,
  ratingFactsHash,
  resolveRatingRecords,
  sha256Hex16,
  validateRatingComparators,
  validateRatingFacts,
} from './ratingEvidence.ts';
import { catalogueVersionFor, editorialDigestFor } from './catalogueDigest.ts';

const REVIEWER = { by: 'Reviewer', at: '2026-11-30T00:00:00.000Z' };

/** A minimal compiled build whose facts resolve. */
const BUILD = {
  gates: {
    'maps-red': { metrics: { ehp: 38000, dps: 410000 } },
    pinnacle: { metrics: { ehp: 41000, dps: 660000 } },
  },
};

const baseRatings = (): RatingValues => ({
  tankiness: 7,
  singleTarget: 8,
  clear: 6,
  cost: 8,
  leveling: null,
});

function resolve(
  options: Omit<Parameters<typeof resolveRatingRecords>[0], 'id'> & { id?: string },
) {
  const defaults = Object.fromEntries(
    Object.entries(options.ratings).map(([axis, value]) =>
      value === null
        ? [axis, { status: 'UNMEASURED', gap: 'fixture gap' }]
        : [
            axis,
            {
              status: 'ESTIMATED',
              confidence: 'low',
              rationale: 'fixture',
              evidence: ['fixture'],
              limitations: ['fixture'],
            },
          ],
    ),
  ) as RatingEvidenceSeed;
  return resolveRatingRecords({
    id: 'fixture-build',
    ...options,
    evidence: { ...defaults, ...(options.evidence ?? {}) },
  });
}

function signed(
  axis: RatingAxis,
  value: number | null,
  input: RatingEvidenceInput,
  build: unknown = BUILD,
): RatingEvidenceInput {
  const facts = input.facts ?? [];
  return {
    ...input,
    signed: {
      ...REVIEWER,
      claimHash: ratingClaimHash(axis, value, input),
      factsHash: ratingFactsHash(build, facts),
    },
  };
}

function reviewed(value: number, overrides: Partial<RatingEvidenceInput> = {}): RatingEvidenceInput {
  return signed('clear', value, {
    status: 'REVIEWED',
    confidence: 'medium',
    rationale: 'Pack coverage and actions per pack measured on the advertised red-map gear.',
    evidence: ['Red-map mapping at the advertised budget; pack coverage and re-engagement noted.'],
    limitations: ['No recorded benchmark; the score is a scoped review of the advertised setup.'],
    facts: ['gates.maps-red.metrics.ehp'],
    comparator:
      value >= 9
        ? {
            build: 'published-reference',
            stage: 'red maps at the advertised budget, same content and configuration.',
            comparison: 'that build must walk to each pack and re-engage, this one does not.',
          }
        : undefined,
    ...overrides,
  });
}

describe('build medal', () => {
  it('reserves S+ for near-perfect across every axis', () => {
    expect(medalFor({ tankiness: 10, singleTarget: 10, clear: 10, cost: 9 })).toBe('S+');
    expect(medalFor({ tankiness: 9, singleTarget: 9, clear: 9, cost: 9 })).toBe('S');
    expect(medalFor({ tankiness: 10, singleTarget: 10, clear: 10, cost: 4 })).toBe('B');
  });

  it('uses the weakest axis, not only the average', () => {
    expect(medalFor({ tankiness: 10, singleTarget: 10, clear: 10, cost: 1 })).toBe('B');
    expect(medalFor({ tankiness: 4, singleTarget: 5, clear: 6, cost: 7 })).toBe('C');
  });

  it('never lets campaign leveling move the four-axis medal', () => {
    const ratings = { tankiness: 8, singleTarget: 8, clear: 8, cost: 8 };
    expect(medalFor({ ...ratings, leveling: 1 })).toBe(medalFor(ratings));
    expect(medalFor({ ...ratings, leveling: 10 })).toBe(medalFor(ratings));
    expect(medalFor({ ...ratings, leveling: null })).toBe(medalFor(ratings));
  });
});

describe('rating records', () => {
  const base: RatingValues = { tankiness: 7, singleTarget: 8, clear: 6, cost: 8, leveling: null };

  it('rejects an UNMEASURED record that invents or changes a score', () => {
    const { errors } = resolve({
      ratings: { ...base, clear: 9 },
      evidence: {
        clear: { status: 'UNMEASURED', gap: 'A gap must not carry a new score.' },
      },
      build: BUILD,
    });
    expect(errors.join('\n')).toContain('an UNMEASURED axis cannot carry a score');
  });

  it('never publishes a signed UNMEASURED record', () => {
    const signedUnmeasured = signed('clear', 6, {
      status: 'UNMEASURED',
      gap: 'A gap with a stale signature must not become a signed claim.',
      limitations: ['No evidence.'],
      facts: ['gates.maps-red.metrics.ehp'],
    });
    const { records, errors } = resolve({
      ratings: base,
      evidence: { clear: signedUnmeasured },
      build: BUILD,
    });
    expect(errors.join('\n')).toContain('an UNMEASURED axis cannot carry a sign-off');
    expect(records.clear.signed).toBeNull();
    expect(records.clear.signOff).toBe('missing');
  });

  it('allows an explicit unmeasured campaign score', () => {
    const { records, errors } = resolve({
      ratings: base,
      evidence: {
        leveling: {
          status: 'UNMEASURED',
          gap: 'No campaign route has been played or recorded for this guide yet.',
        },
      },
      build: BUILD,
    });
    expect(errors).toEqual([]);
    expect(records.leveling.value).toBeNull();
    expect(records.leveling.legacy).toBe(false);
    expect(records.leveling.gap).toContain('No campaign route');
    expect(records.leveling.provisional).toBe(true);

    const claimed = resolve({
      ratings: base,
      evidence: {
        leveling: signed('leveling', null, {
          status: 'REVIEWED',
          confidence: 'medium',
          rationale: 'Claims a campaign review without publishing a campaign score.',
          evidence: ['Scoped campaign observation of Acts 1–10.'],
          limitations: ['One observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
        }),
      },
      build: BUILD,
    });
    expect(claimed.errors.join('\n')).toContain('needs a score on ratings.leveling');
  });

  it('compiles a REVIEWED claim without a sign-off as a draft blocker', () => {
    const { errors, records } = resolve({
      ratings: base,
      evidence: {
        clear: {
          status: 'REVIEWED',
          confidence: 'medium',
          rationale: 'A review with no reviewer named anywhere in the record.',
          evidence: ['Scoped observation of red-map mapping at the advertised budget.'],
          limitations: ['One observation, not a benchmark.'],
          facts: ['gates.maps-red.metrics.ehp'],
        },
      },
      build: BUILD,
    });
    expect(errors).toEqual([]);
    expect(records.clear.signOff).toBe('missing');
    expect(records.clear.provisional).toBe(true);
    expect(ratingPublishBlockers(records)).toContain('clear');
  });

  it('requires rationale, evidence, limitations and a comparator at 9', () => {
    const { errors } = resolve({
      ratings: { ...base, clear: 9 },
      evidence: {
        clear: {
          status: 'REVIEWED',
          confidence: 'medium',
          facts: ['gates.maps-red.metrics.ehp'],
        },
      },
      build: BUILD,
    });
    const text = errors.join('\n');
    expect(text).toContain('needs a rationale');
    expect(text).toContain('needs evidence');
    expect(text).toContain('needs limitations');
    expect(text).toContain('needs a same-stage comparator and an explicit comparison');
  });

  it('allows a signed REVIEWED 10 and an ESTIMATED 8, but not an ESTIMATED 9', () => {
    const ten = resolve({
      ratings: { ...base, clear: 10 },
      evidence: { clear: reviewed(10) },
      build: BUILD,
    });
    expect(ten.errors).toEqual([]);
    expect(ten.records.clear.status).toBe('REVIEWED');
    expect(ten.records.clear.provisional).toBe(false);

    const estimateEight = resolve({
      ratings: { ...base, clear: 8 },
      evidence: {
        clear: signed('clear', 8, {
          status: 'ESTIMATED',
          confidence: 'medium',
          rationale: 'Reasoned from mechanics with no representative gameplay evidence.',
          evidence: ['Mechanic-level analysis of the advertised setup.'],
          limitations: ['No gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
        }),
      },
      build: BUILD,
    });
    expect(estimateEight.errors).toEqual([]);
    expect(estimateEight.records.clear.provisional).toBe(true);

    const estimateNine = resolve({
      ratings: { ...base, clear: 9 },
      evidence: {
        clear: signed('clear', 9, {
          status: 'ESTIMATED',
          confidence: 'high',
          rationale: 'Reasoned from mechanics with no representative gameplay evidence.',
          evidence: ['Mechanic-level analysis of the advertised setup.'],
          limitations: ['No gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
          comparator: {
            stage: 'red maps at the advertised budget.',
            comparison: 'same content and configuration as the reference build.',
          },
        }),
      },
      build: BUILD,
    });
    expect(estimateNine.errors.join('\n')).toContain(`ESTIMATED score cannot exceed ${ESTIMATED_MAX}`);
  });

  it('rejects a high score with low confidence and a 9 from an ESTIMATED record', () => {
    const low = resolve({
      ratings: { ...base, clear: 9 },
      evidence: { clear: reviewed(9, { confidence: 'low' }) },
      build: BUILD,
    });
    expect(low.errors.join('\n')).toContain('low confidence is a contradiction');

    const estimated = resolve({
      ratings: { ...base, clear: 9 },
      evidence: {
        clear: signed('clear', 9, {
          status: 'ESTIMATED',
          confidence: 'high',
          rationale: 'Reasoned from mechanics with no representative gameplay evidence.',
          evidence: ['Mechanic-level analysis of the advertised setup.'],
          limitations: ['No gameplay observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
          comparator: {
            stage: 'red maps at the advertised budget.',
            comparison: 'same content and configuration as the reference build.',
          },
        }),
      },
      build: BUILD,
    });
    expect(estimated.errors.join('\n')).toContain('must be REVIEWED or VERIFIED');
  });

  it('invalidates a sign-off when the claim changes', () => {
    const record = reviewed(8);
    const stale = resolve({
      ratings: { ...base, clear: 8 },
      evidence: {
        clear: { ...record, limitations: ['Added after the review was signed.'] },
      },
      build: BUILD,
    });
    expect(stale.errors).toEqual([]);
    expect(stale.records.clear.signOff).toBe('stale');
    expect(stale.records.clear.provisional).toBe(true);
    expect(ratingPublishBlockers(stale.records)).toContain('clear');
  });

  it('invalidates a sign-off when a declared fact changes, but not when an undeclared one does', () => {
    const record = reviewed(8);
    const changed = { gates: { 'maps-red': { metrics: { ehp: 25000, dps: 999999 } } } };
    const stale = resolve({
      ratings: { ...base, clear: 8 },
      evidence: { clear: record },
      build: changed,
    });
    expect(stale.errors).toEqual([]);
    expect(stale.records.clear.signOff).toBe('stale');
    expect(ratingPublishBlockers(stale.records)).toContain('clear');

    const unrelated = {
      gates: { 'maps-red': { metrics: { ehp: 38000, dps: 123 } }, pinnacle: { metrics: { ehp: 1 } } },
    };
    const valid = resolve({
      ratings: { ...base, clear: 8 },
      evidence: { clear: record },
      build: unrelated,
    });
    expect(valid.errors).toEqual([]);
    expect(valid.records.clear.signOff).toBe('signed');
    expect(valid.records.clear.provisional).toBe(false);
  });

  it('publishes a stale signature as provisional and keeps the build in draft', () => {
    const record = reviewed(9);
    const moved = { gates: { 'maps-red': { metrics: { ehp: 25000, dps: 999999 } } } };
    const result = resolve({
      ratings: { ...base, clear: 9 },
      evidence: { clear: record },
      build: moved,
    });
    expect(result.errors).toEqual([]);
    expect(result.records.clear.signOff).toBe('stale');
    expect(result.records.clear.provisional).toBe(true);
    expect(ratingPublishBlockers(result.records)).toEqual(['clear']);

    // An unsigned review drafts too; it does not block compilation.
    const unsigned = resolve({
      ratings: { ...base, clear: 9 },
      evidence: {
        clear: {
          status: 'REVIEWED',
          confidence: 'medium',
          rationale: 'A review with no signature at all.',
          evidence: ['Scoped observation.'],
          limitations: ['One observation.'],
          facts: ['gates.maps-red.metrics.ehp'],
          comparator: {
            stage: 'red maps at the advertised budget.',
            comparison: 'the same content and configuration as the reference.',
          },
        },
      },
      build: BUILD,
    });
    expect(unsigned.errors).toEqual([]);
    expect(ratingPublishBlockers(unsigned.records)).toContain('clear');
  });

  it('keeps the build in draft until every reviewed high axis is signed', () => {
    const clear = reviewed(9, {
      comparator: {
        stage: 'red maps at the advertised budget.',
        comparison: 'the reference build re-engages every pack; this one does not.',
      },
    });
    const singleTarget: RatingEvidenceInput = {
      status: 'REVIEWED',
      confidence: 'medium',
      rationale: 'Boss damage landed while moving on the advertised pinnacle setup.',
      evidence: ['Scoped pinnacle observation at the advertised gear and configuration.'],
      limitations: ['No recorded runs; the claim is a scoped review.'],
      facts: ['gates.pinnacle.metrics.dps'],
      comparator: {
        stage: 'pinnacle at the advertised gear and configuration.',
        comparison: 'the reference loses most damage while repositioning; this one does not.',
      },
    };
    const partial = resolve({
      ratings: { ...base, clear: 9, singleTarget: 9 },
      evidence: { clear, singleTarget },
      build: BUILD,
    });
    expect(partial.errors).toEqual([]);
    expect(partial.records.clear.signOff).toBe('signed');
    expect(partial.records.singleTarget.signOff).toBe('missing');
    expect(ratingPublishBlockers(partial.records)).toEqual(['singleTarget']);
  });

  it('allows unresolved measurement facts only for a first draft', () => {
    const evidence = { clear: reviewed(9) };
    const draft = resolve({
      ratings: { ...base, clear: 9 },
      evidence,
      build: {},
      allowUnresolvedFacts: true,
    });
    expect(draft.errors).toEqual([]);
    expect(draft.records.clear.signOff).toBe('stale');
    expect(ratingPublishBlockers(draft.records)).toContain('clear');

    const strict = resolve({
      ratings: { ...base, clear: 9 },
      evidence,
      build: {},
    });
    expect(strict.errors.join('\n')).toContain('does not resolve');
  });

  it('summarises an axis without duplicating its rationale', () => {
    const { records } = resolve({ ratings: base, build: BUILD });
    const summary = ratingSummaryOf(records);
    expect(summary.clear).toEqual({
      axis: 'clear',
      value: 6,
      status: 'ESTIMATED',
      confidence: 'low',
      provisional: true,
      legacy: false,
      signOff: 'missing',
    });
    expect('rationale' in summary.clear).toBe(false);
    expect('evidence' in summary.clear).toBe(false);
  });

  it('only presents a signed reviewed single target as a Boss killer', () => {
    const unmeasured = resolve({ ratings: base, build: BUILD }).records.singleTarget;
    expect(supportsBossKiller(unmeasured)).toBe(false);

    const signedHigh = resolve({
      ratings: { ...base, singleTarget: 9 },
      evidence: {
        singleTarget: signed('singleTarget', 9, {
          status: 'REVIEWED',
          confidence: 'medium',
          rationale: 'Boss damage landed while moving, on the advertised pinnacle setup.',
          evidence: ['Scoped pinnacle observation at the advertised gear and configuration.'],
          limitations: ['No recorded runs; the claim is a scoped review.'],
          facts: ['gates.pinnacle.metrics.dps'],
          comparator: {
            stage: 'pinnacle at the advertised gear and configuration.',
            comparison: 'that build loses most damage while repositioning; this one does not.',
          },
        }),
      },
      build: {
        gates: { pinnacle: { metrics: { dps: 660000 } } },
      },
    });
    expect(signedHigh.errors).toEqual([]);
    expect(supportsBossKiller(signedHigh.records.singleTarget)).toBe(true);
  });
});

describe('rating comparators', () => {
  it('accepts a same-stage comparison even when the named build also scores 9', () => {
    const { errors, records } = resolve({
      ratings: { tankiness: 5, singleTarget: 5, clear: 9, cost: 5 },
      evidence: {
        clear: reviewed(9, {
          comparator: {
            build: 'rival',
            stage: 'red maps at the advertised budget, same content and configuration.',
            comparison: 'the rival needs a second pass on stragglers; this build does not.',
          },
        }),
      },
      build: BUILD,
    });
    expect(errors).toEqual([]);
    expect(records.clear.comparator?.build).toBe('rival');
  });

  it('accepts an archetype baseline without naming a published build', () => {
    const { errors } = resolve({
      ratings: { tankiness: 5, singleTarget: 5, clear: 10, cost: 5 },
      evidence: {
        clear: reviewed(10, {
          comparator: {
            stage: 'red maps at the advertised budget, same content and configuration.',
            comparison: 'typical melee strike builds re-engage each pack; this build does not.',
          },
        }),
      },
      build: BUILD,
    });
    expect(errors).toEqual([]);
  });

  it('rejects a high score with an incomplete same-stage comparison', () => {
    const { errors } = resolve({
      ratings: { tankiness: 5, singleTarget: 5, clear: 9, cost: 5 },
      evidence: {
        clear: reviewed(9, {
          comparator: { stage: '', comparison: '' },
        }),
      },
      build: BUILD,
    });
    expect(errors.join('\n')).toContain(
      'needs a same-stage comparator and an explicit comparison',
    );
  });

  it('checks only the optional link target, never a lower score', () => {
    const evidence = {
      clear: reviewed(9, {
        comparator: {
          build: 'rival',
          stage: 'red maps at the advertised budget, same content and configuration.',
          comparison: 'the rival needs a second pass on stragglers; this build does not.',
        },
      }),
    };
    const first = resolve({
      ratings: { tankiness: 5, singleTarget: 5, clear: 9, cost: 5 },
      evidence,
      build: BUILD,
    }).records;
    const rival = resolve({
      ratings: { tankiness: 5, singleTarget: 5, clear: 9, cost: 5 },
      build: BUILD,
    }).records;
    expect(
      validateRatingComparators([
        { id: 'fast-clear', records: first },
        { id: 'rival', records: rival },
      ]),
    ).toEqual([]);
    expect(
      validateRatingComparators([{ id: 'fast-clear', records: first }]).join('\n'),
    ).toContain('is not a published build');
  });
});

describe('editorial catalogue snapshot', () => {
  it('moves the version when editorial content changes but not when gates do', () => {
    const base = {
      ratings: { tankiness: 7, singleTarget: 8, clear: 6, cost: 8, leveling: null },
      ratingEvidence: { clear: { status: 'UNMEASURED' } },
      guide: { summary: { text: 'a' } },
      gates: { 'maps-red': { metrics: { dps: 1 } } },
    };
    const ratingsMoved = { ...base, ratings: { ...base.ratings, clear: 7 } };
    const gatesMoved = { ...base, gates: { 'maps-red': { metrics: { dps: 2 } } } };
    expect(editorialDigestFor(ratingsMoved)).not.toBe(editorialDigestFor(base));
    expect(editorialDigestFor(gatesMoved)).toBe(editorialDigestFor(base));
  });

  it('builds a deterministic version from id, mechanics and editorial hashes', () => {
    const entries = [
      { id: 'a', seedHash: 'm1', editorialHash: 'e1' },
      { id: 'b', seedHash: 'm2', editorialHash: 'e2' },
    ];
    const moved = [{ ...entries[0], editorialHash: 'e9' }, entries[1]];
    expect(catalogueVersionFor(entries)).toMatch(/^[0-9a-f]{16}$/);
    expect(catalogueVersionFor(entries)).toBe(catalogueVersionFor([...entries]));
    expect(catalogueVersionFor(moved)).not.toBe(catalogueVersionFor(entries));
  });

  it('uses the repository SHA-256 convention for signed content', () => {
    expect(sha256Hex16('abc')).toMatch(/^[0-9a-f]{16}$/);
    expect(sha256Hex16('abc')).toBe(sha256Hex16('abc'));
    expect(sha256Hex16('abc')).not.toBe(sha256Hex16('abd'));
  });

  it('keeps the browser-facing ratings module free of Node built-ins', () => {
    const source = readFileSync(new URL('./ratings.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from ['"]node:/);
  });
});

describe('rating fact safety', () => {
  const BUILD_WITH_TREE = {
    gates: {
      'maps-red': {
        metrics: { ehp: 38000 },
        gear: [{ slot: 'Weapon 1', base: 'Rare Axe' }],
      },
    },
    ratings: { clear: 6 },
    guide: { summary: { text: 'prose' } },
    pob: { code: 'abc' },
    patch: '3.26.0',
  };

  it('accepts a scoped scalar game fact', () => {
    expect(validateRatingFacts(BUILD_WITH_TREE, ['gates.maps-red.metrics.ehp'])).toEqual([]);
    expect(validateRatingFacts(BUILD_WITH_TREE, ['patch'])).toEqual([]);
  });

  it('rejects self-referential, editorial, object and missing facts', () => {
    const text = validateRatingFacts(BUILD_WITH_TREE, [
      'ratings.clear',
      'guide.summary.text',
      'pob.code',
      'gates.maps-red.metrics',
      'gates.maps-red.metrics.missing',
    ]).join('\n');
    expect(text).toContain('is editorial or self-referential');
    expect(text).toContain('must be a scalar');
    expect(text).toContain('does not resolve');
  });

  it('keeps a sign-off valid when only an undeclared game fact moves', () => {
    const record = reviewed(8);
    const moved = { gates: { 'maps-red': { metrics: { ehp: 38000, dps: 999 } } } };
    const valid = resolve({
      ratings: { ...baseRatings(), clear: 8 },
      evidence: { clear: record },
      build: moved,
    });
    expect(valid.errors).toEqual([]);
    expect(valid.records.clear.signOff).toBe('signed');
  });
});