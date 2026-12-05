import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { buildPublishStatus, type PublishInput } from './publish.ts';
import {
  ratingClaimHash,
  ratingFactsHash,
  resolveRatingRecords,
} from './ratingEvidence.ts';
import type {
  BuildRatingEvidence,
  RatingAxis,
  RatingEvidenceInput,
  RatingValues,
} from './ratings.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const buildsDir = resolve(root, 'src/generated/builds');
const BUILD = { gates: { 'maps-red': { metrics: { ehp: 1 } } } };
const VALUES: RatingValues = {
  tankiness: 8,
  singleTarget: 9,
  clear: 8,
  cost: 8,
  leveling: null,
};

function signed(axis: RatingAxis, input: RatingEvidenceInput): RatingEvidenceInput {
  const value = axis === 'leveling' ? VALUES.leveling ?? null : VALUES[axis];
  return {
    ...input,
    signed: {
      by: 'Reviewer',
      at: '2026-11-30T00:00:00.000Z',
      claimHash: ratingClaimHash(axis, value, input),
      factsHash: ratingFactsHash(BUILD, input.facts ?? []),
    },
  };
}

const high: RatingEvidenceInput = {
  status: 'REVIEWED',
  confidence: 'medium',
  rationale: 'A complete high-score review that needs a signature to publish.',
  evidence: ['Scoped gameplay and mechanic analysis at the advertised stage.'],
  limitations: ['No recorded benchmark.'],
  facts: ['gates.maps-red.metrics.ehp'],
  comparator: {
    stage: 'red maps at the advertised budget.',
    comparison: 'the reference re-engages every pack; this build does not.',
  },
};

const estimate: RatingEvidenceInput = {
  status: 'ESTIMATED',
  confidence: 'medium',
  rationale: 'A mechanics-backed estimate on a numeric axis that has enough support.',
  evidence: ['Scoped mechanic and checkpoint analysis at the advertised stage.'],
  limitations: ['No representative gameplay observation.'],
  facts: ['gates.maps-red.metrics.ehp'],
};

function records(overrides: Record<string, RatingEvidenceInput>) {
  const result = resolveRatingRecords({
    id: 'fixture',
    ratings: VALUES,
    evidence: {
      tankiness: estimate,
      singleTarget: high,
      clear: high,
      cost: estimate,
      ...overrides,
    },
    legacyRatings: undefined,
    build: BUILD,
  });
  expect(result.errors).toEqual([]);
  return result.records;
}

const allSigned = records({
  singleTarget: signed('singleTarget', high),
  clear: signed('clear', high),
});

interface BuildSnapshot {
  measurements?: Record<string, { metrics: Record<string, number> }>;
  guide?: { summary?: { status?: string } };
  ratingEvidence?: BuildRatingEvidence;
}

/** Mirrors the callers: guide status and signed claims decide, measurements do not. */
function publishInput(build: BuildSnapshot): PublishInput {
  return {
    guideStatus: build.guide?.summary?.status,
    records: build.ratingEvidence,
  };
}

describe('publish status', () => {
  it('keeps a fresh unsigned REVIEWED high score in draft', () => {
    expect(
      buildPublishStatus({
        guideStatus: 'signed',
        records: records({}),
      }),
    ).toBe('draft');
  });

  it('publishes only after every reviewed high axis is signed', () => {
    const partially = records({
      singleTarget: signed('singleTarget', high),
    });
    expect(
      buildPublishStatus({
        guideStatus: 'signed',
        records: partially,
      }),
    ).toBe('draft');

    expect(
      buildPublishStatus({
        guideStatus: 'signed',
        records: allSigned,
      }),
    ).toBe('verified');
  });

  it('publishes a signed guide whose build has no measurements yet', () => {
    expect(
      buildPublishStatus(
        publishInput({
          guide: { summary: { status: 'signed' } },
          ratingEvidence: allSigned,
        }),
      ),
    ).toBe('verified');
  });

  it('publishes a signed guide independently of low measured performance', () => {
    expect(
      buildPublishStatus(
        publishInput({
          measurements: { 'maps-red': { metrics: { dps: 1 } } },
          guide: { summary: { status: 'signed' } },
          ratingEvidence: allSigned,
        }),
      ),
    ).toBe('verified');
  });

  it('does not accept measurements as publication input', () => {
    const input: PublishInput = {
      guideStatus: 'signed',
      records: allSigned,
      // @ts-expect-error performance measurements are evidence, not publication input
      measurements: { 'maps-red': { metrics: { dps: 1 } } },
    };
    expect(buildPublishStatus(input)).toBe('verified');
  });

  it('does not publish an unpublishable guide with signed claims', () => {
    expect(
      buildPublishStatus({
        guideStatus: 'auto-retry',
        records: allSigned,
      }),
    ).toBe('draft');
    expect(
      buildPublishStatus({
        guideStatus: undefined,
        records: allSigned,
      }),
    ).toBe('draft');
  });

  it('keeps the existing legacy catalogue published', () => {
    const baselineIds = new Set(
      Object.keys(
        (parse(
          readFileSync(resolve(root, 'src/builds/config/rating-legacy.yaml'), 'utf8'),
        ) as { builds: Record<string, unknown> }).builds,
      ),
    );
    const builds = readdirSync(buildsDir)
      .filter(
        (name) =>
          name.endsWith('.json') &&
          !['index.json', 'calibration.json', 'pob-links.json'].includes(name),
      )
      .map((name) => JSON.parse(readFileSync(resolve(buildsDir, name), 'utf8')))
      .filter((build) => baselineIds.has(build.id));
    expect(builds).toHaveLength(baselineIds.size);
    for (const build of builds) {
      expect(build.status, build.id).toBe('verified');
      const status = buildPublishStatus(publishInput(build));
      expect(status, build.id).toBe('verified');
    }
  });
});
