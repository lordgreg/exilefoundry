import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { loadCatalogue, validateReview } from '../scripts/validate-review.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..');
const fixtures = resolve(here, 'fixtures');
const individualPath = resolve(fixtures, 'valid-individual.json');
const cataloguePath = resolve(fixtures, 'valid-catalogue.json');
const catalogueIndexPath = resolve(fixtures, 'catalogue-index.json');
const validatorPath = resolve(root, 'agents/skills/poe-guide-reviewer/scripts/validate-review.mjs');

const DIMENSIONS = [
  'tankiness',
  'singleTarget',
  'mapClear',
  'cost',
  'campaignLeveling',
] as const;

type Review = Record<string, any>;

function readJson(path: string): Review {
  return JSON.parse(readFileSync(path, 'utf8')) as Review;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function catalogue() {
  return loadCatalogue(catalogueIndexPath);
}

function errorsFor(review: Review, options: Record<string, unknown> = {}) {
  return validateReview(review, { catalogue: catalogue(), ...options });
}

function expectInvalid(review: Review, pattern: RegExp, options: Record<string, unknown> = {}) {
  const result = errorsFor(review, options);
  expect(result.ok, result.errors.join('\n')).toBe(false);
  expect(result.errors.join('\n')).toMatch(pattern);
}

describe('review schema', () => {
  it('accepts the individual fixture', () => {
    const result = errorsFor(readJson(individualPath));
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('accepts the catalogue fixture with exact snapshot coverage', () => {
    const result = errorsFor(readJson(cataloguePath));
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    // This fixture predates the editorial vocabulary split and still validates.
    expect(result.warnings.join('\n')).toMatch(/legacy rating status UNCALIBRATED migrated to ESTIMATED/);
  });

  it('requires all five rating dimensions', () => {
    for (const dimension of DIMENSIONS) {
      const review = clone(readJson(individualPath));
      delete review.build.ratings[dimension];
      expectInvalid(review, /must have required property/);
    }
  });

  it('accepts integer scores from 1 to 10 and null, and rejects everything else', () => {
    for (const dimension of DIMENSIONS) {
      for (const bad of [0, 11, 2.5, '8', true] as unknown[]) {
        const review = clone(readJson(individualPath));
        review.build.ratings[dimension].current = bad;
        // campaignLeveling.current is a normal nullable rating too.
        expectInvalid(
          review,
          /must be integer|must be <= 10|must be >= 1/,
        );
      }
    }
  });

  it('supports campaignLeveling.current as an integer or null', () => {
    const withScore = clone(readJson(individualPath));
    withScore.build.ratings.campaignLeveling.current = 6;
    expect(errorsFor(withScore).ok).toBe(true);

    const withNull = clone(readJson(individualPath));
    withNull.build.ratings.campaignLeveling.current = null;
    withNull.build.ratings.campaignLeveling.status = 'UNMEASURED';
    withNull.build.ratings.campaignLeveling.recommended = null;
    expect(errorsFor(withNull).ok).toBe(true);

    for (const bad of [0, 11, 2.5, '6', true] as unknown[]) {
      const review = clone(readJson(individualPath));
      review.build.ratings.campaignLeveling.current = bad;
      expectInvalid(review, /must be integer|must be <= 10|must be >= 1/);
    }
  });

  it('accepts the distinct editorial status vocabulary and migrates plan statuses', () => {
    for (const status of ['VERIFIED', 'REVIEWED', 'ESTIMATED', 'UNMEASURED']) {
      const review = clone(readJson(individualPath));
      review.build.ratings.tankiness.status = status;
      expect(errorsFor(review).ok).toBe(true);
    }
    for (const status of ['PROPOSED', 'UNCALIBRATED', 'FAILED']) {
      const review = clone(readJson(individualPath));
      review.build.ratings.tankiness.status = status;
      const result = errorsFor(review);
      expect(result.ok, result.errors.join('\n')).toBe(true);
      expect(result.warnings.join('\n')).toMatch(/legacy rating status/);
    }
  });

  it('migrates legacy rating statuses on a copy and preserves the input', () => {
    const review = clone(readJson(individualPath));
    review.build.ratings.mapClear.status = 'UNCALIBRATED';
    review.build.ratings.cost.status = 'PROPOSED';
    review.build.ratings.tankiness.status = 'FAILED';
    const result = errorsFor(review);
    expect(result.ok, result.errors.join('\n')).toBe(true);
    expect(result.warnings.join('\n')).toMatch(/legacy rating status UNCALIBRATED migrated to ESTIMATED/);
    expect(result.warnings.join('\n')).toMatch(/legacy rating status PROPOSED migrated to ESTIMATED/);
    expect(result.warnings.join('\n')).toMatch(/legacy rating status FAILED migrated to UNMEASURED/);
    // The validator changed a copy, not the caller's review.
    expect(review.build.ratings.mapClear.status).toBe('UNCALIBRATED');
    expect(review.build.ratings.cost.status).toBe('PROPOSED');
    expect(review.build.ratings.tankiness.status).toBe('FAILED');
  });

  it('requires evidence, a comparator, limitations and sign-off for a newly asserted 9 or 10', () => {
    const review = clone(readJson(individualPath));
    review.build.ratings.mapClear.current = 7;
    review.build.ratings.mapClear.recommended = 9;
    review.build.ratings.mapClear.status = 'ESTIMATED';
    review.build.ratings.mapClear.confidence = 'low';
    expectInvalid(review, /must be REVIEWED or VERIFIED/);

    review.build.ratings.mapClear.status = 'REVIEWED';
    expectInvalid(review, /cannot carry low confidence/);

    review.build.ratings.mapClear.confidence = 'medium';
    delete review.build.ratings.mapClear.comparator;
    expectInvalid(review, /needs a named comparator/);

    review.build.ratings.mapClear.comparator = 'Flicker Strike clears the same pack with fewer actions.';
    review.build.ratings.mapClear.limitations = [];
    expectInvalid(review, /needs its limitations stated/);

    review.build.ratings.mapClear.limitations = ['No measured clear-speed run at the advertised budget.'];
    expectInvalid(review, /needs a named human sign-off/);

    review.build.ratings.mapClear.signOff = { by: 'reviewer name', at: '2026-11-30' };
    expect(errorsFor(review).ok).toBe(true);
  });

  it('warns about a retained high score without reviewed support', () => {
    const review = clone(readJson(individualPath));
    review.build.ratings.tankiness.current = 10;
    review.build.ratings.tankiness.recommended = 10;
    review.build.ratings.tankiness.status = 'UNMEASURED';
    const result = errorsFor(review);
    expect(result.ok, result.errors.join('\n')).toBe(true);
    expect(result.warnings.join('\n')).toMatch(/published 10\/10 is carried with status UNMEASURED/);

    // Lowering a legacy 10 to 9 is a correction, not a newly asserted high score.
    review.build.ratings.tankiness.recommended = 9;
    expect(errorsFor(review).ok).toBe(true);
  });

  it('requires status, confidence, evidence and rationale on every rating', () => {
    const missingStatus = clone(readJson(individualPath));
    delete missingStatus.build.ratings.tankiness.status;
    expectInvalid(missingStatus, /must have required property 'status'/);

    const missingConfidence = clone(readJson(individualPath));
    delete missingConfidence.build.ratings.singleTarget.confidence;
    expectInvalid(missingConfidence, /must have required property 'confidence'/);

    const missingEvidence = clone(readJson(individualPath));
    missingEvidence.build.ratings.mapClear.evidence = [];
    expectInvalid(missingEvidence, /must NOT have fewer than 1 items/);

    const missingRationale = clone(readJson(individualPath));
    delete missingRationale.build.ratings.cost.rationale;
    expectInvalid(missingRationale, /must have required property 'rationale'/);
  });

  it('requires provenance, findings, limitations and reviewer notes', () => {
    for (const field of ['provenance', 'findings', 'limitations', 'reviewerNotes']) {
      const review = clone(readJson(individualPath));
      delete review[field];
      expectInvalid(review, new RegExp(`must have required property '${field}'`));
    }
  });

  it('rejects status and confidence values outside the allowed vocabularies', () => {
    const badStatus = clone(readJson(individualPath));
    badStatus.build.ratings.tankiness.status = 'MAYBE';
    expectInvalid(badStatus, /must be equal to one of the allowed values/);

    const badConfidence = clone(readJson(individualPath));
    badConfidence.build.ratings.tankiness.confidence = 'certain';
    expectInvalid(badConfidence, /must be equal to one of the allowed values/);

    const badSeverity = clone(readJson(individualPath));
    badSeverity.findings[0].severity = 'BLOCKER';
    expectInvalid(badSeverity, /must be equal to one of the allowed values/);
  });

  it('requires each finding to carry evidence and actionable review fields', () => {
    const duplicate = clone(readJson(individualPath));
    duplicate.findings.push(clone(duplicate.findings[0]));
    expectInvalid(duplicate, /duplicate finding id/);

    for (const field of [
      'evidence',
      'playerImpact',
      'recommendation',
      'confidence',
      'severity',
      'category',
    ]) {
      const review = clone(readJson(individualPath));
      delete review.findings[0][field];
      expectInvalid(review, new RegExp(`must have required property '${field}'`));
    }
  });
});

describe('malformed input safety', () => {
  it('returns schema errors instead of throwing for non-object reviews', () => {
    for (const value of [null, [], 'not a review', 42]) {
      const result = validateReview(value as unknown as Review, { catalogue: catalogue() });
      expect(result.ok, String(value)).toBe(false);
      expect(result.errors.length, String(value)).toBeGreaterThan(0);
      expect(result.summary).toContain('malformed');
    }
  });

  it('does not traverse a missing catalogue, non-array findings or null build', () => {
    const missingCatalogue = validateReview(
      { reviewMode: 'catalogue', catalogue: null, findings: [] } as unknown as Review,
      { catalogue: catalogue() },
    );
    expect(missingCatalogue.ok).toBe(false);
    expect(missingCatalogue.errors.join('\n')).toMatch(/catalogue/);

    const badFindings = validateReview(
      { ...clone(readJson(individualPath)), findings: {} } as unknown as Review,
      { catalogue: catalogue() },
    );
    expect(badFindings.ok).toBe(false);
    expect(badFindings.errors.join('\n')).toMatch(/findings/);

    const nullBuild = validateReview(
      { ...clone(readJson(individualPath)), build: null } as unknown as Review,
      { catalogue: catalogue() },
    );
    expect(nullBuild.ok).toBe(false);
    expect(nullBuild.errors.join('\n')).toMatch(/build/);
  });
});

describe('review modes', () => {
  it('keeps single-build modes and catalogue mode mutually exclusive', () => {
    const wrongMode = clone(readJson(individualPath));
    wrongMode.catalogue = clone(readJson(cataloguePath).catalogue);
    expectInvalid(wrongMode, /catalogue: null/);

    const catalogueWithBuild = clone(readJson(cataloguePath));
    catalogueWithBuild.build = clone(readJson(individualPath).build);
    expectInvalid(catalogueWithBuild, /build: null/);
  });

  it('requires regression metadata and two different revisions', () => {
    const review = clone(readJson(individualPath));
    review.reviewMode = 'regression';
    expectInvalid(review, /requires regression/);

    review.regression = {
      fromRevision: 'c319d47',
      toRevision: 'c319d47',
      buildId: 'arc-elementalist',
      verdict: 'NO_MATERIAL_CHANGE',
      changes: [
        {
          area: 'damage',
          description: 'Same revision comparison for the test fixture.',
          before: 1,
          after: 1,
          direction: 'NEUTRAL',
          evidence: [
            {
              type: 'Repository-derived',
              status: 'VERIFIED',
              confidence: 'high',
              source: 'src/generated/builds/arc-elementalist.json',
            },
          ],
        },
      ],
    };
    expectInvalid(review, /must differ/);

    review.regression.toRevision = '559f032';
    review.regression.buildId = 'crushing-fist-gladiator';
    expectInvalid(review, /does not match build.id/);

    review.regression.buildId = 'arc-elementalist';
    expect(errorsFor(review).ok).toBe(true);
  });

  it('requires a build for individual and ratings modes', () => {
    for (const mode of ['individual', 'ratings']) {
      const review = clone(readJson(individualPath));
      review.reviewMode = mode;
      review.build = null;
      expectInvalid(review, /requires build/);
    }
  });
});

describe('catalogue coverage', () => {
  it('supports campaignLeveling.current integers on catalogue entries too', () => {
    const review = clone(readJson(cataloguePath));
    review.catalogue.builds[0].ratings.campaignLeveling.current = 6;
    expect(errorsFor(review).ok).toBe(true);
  });

  it('rejects a duplicate build id', () => {
    const review = clone(readJson(cataloguePath));
    review.catalogue.builds.push(clone(review.catalogue.builds[0]));
    expectInvalid(review, /duplicate build id arc-elementalist/);
  });

  it('rejects a missing verified build', () => {
    const review = clone(readJson(cataloguePath));
    review.catalogue.builds = review.catalogue.builds.filter(
      (build: { id: string }) => build.id !== 'crushing-fist-gladiator',
    );
    review.catalogue.publishedCount = 1;
    expectInvalid(review, /missing verified build\(s\): crushing-fist-gladiator/);
  });

  it('rejects an unknown build id', () => {
    const review = clone(readJson(cataloguePath));
    review.catalogue.builds[1].id = 'not-a-catalogue-build';
    expectInvalid(review, /unknown build id\(s\): not-a-catalogue-build/);
  });

  it('rejects a publishedCount that disagrees with the snapshot', () => {
    const review = clone(readJson(cataloguePath));
    review.catalogue.publishedCount = 3;
    expectInvalid(review, /publishedCount 3 does not match 2/);
  });

  it('covers every verified build in the live catalogue snapshot', () => {
    const live = loadCatalogue(resolve(root, 'src/generated/builds/index.json'));
    const base = readJson(individualPath);
    const review: Review = {
      ...clone(base),
      reviewMode: 'catalogue',
      catalogueRevision: live.version,
      build: null,
      catalogue: {
        snapshotRevision: live.version,
        publishedCount: live.verifiedIds.size,
        builds: [...live.verifiedIds].sort().map((id) => ({
          id,
          name: id,
          sourceRevision: 'c319d47',
          status: 'verified',
          ratings: clone(base.build.ratings),
        })),
      },
      findings: [],
    };
    const result = validateReview(review, { catalogue: live });
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(live.verifiedIds.size).toBeGreaterThan(0);
  });

  it('requires a single-build review to be published only when asked', () => {
    const review = clone(readJson(individualPath));
    review.build.id = 'not-in-the-catalogue';
    review.findings = [];
    expect(errorsFor(review).ok).toBe(true);
    expectInvalid(review, /is not a verified catalogue entry/, { requirePublished: true });
  });
});

describe('incomplete evidence', () => {
  it('accepts an explicitly unmeasured review', () => {
    const review = clone(readJson(individualPath));
    for (const dimension of DIMENSIONS) {
      const rating = review.build.ratings[dimension];
      rating.current = null;
      rating.recommended = null;
      rating.status = 'UNMEASURED';
      rating.confidence = 'low';
      rating.rationale = 'No relevant evidence exists for this dimension at the reviewed revision.';
      rating.evidence = [
        {
          type: 'Unknown',
          status: 'UNMEASURED',
          confidence: 'low',
          source: 'no measurement available',
        },
      ];
    }
    review.findings = [];
    review.limitations = [
      'No PoB measurement, economy snapshot or gameplay observation was available.',
    ];
    const result = errorsFor(review);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });
});

describe('read-only behaviour', () => {
  it('does not modify the inspected build files', () => {
    const files = [
      resolve(root, 'src/builds-poe1/arc-elementalist.yaml'),
      resolve(root, 'src/generated/builds/arc-elementalist.json'),
      resolve(root, 'src/generated/builds/index.json'),
    ];
    const hash = () =>
      files.map((file) =>
        createHash('sha256').update(readFileSync(file)).digest('hex'),
      );
    const before = hash();
    errorsFor(readJson(individualPath));
    expect(hash()).toEqual(before);
  });
});

describe('validator CLI', () => {
  it('exits 0 for a valid file, 2 for an invalid file and 1 for a missing file', () => {
    const valid = spawnSync(
      process.execPath,
      [validatorPath, individualPath, '--catalogue', catalogueIndexPath],
      { encoding: 'utf8' },
    );
    expect(valid.status, valid.stderr).toBe(0);
    expect(valid.stdout).toContain('review: OK');

    const dir = mkdtempSync(join(tmpdir(), 'bp-review-'));
    const invalidPath = join(dir, 'invalid.json');
    const invalid = clone(readJson(individualPath));
    invalid.build.ratings.tankiness.current = 11;
    writeFileSync(invalidPath, JSON.stringify(invalid));
    const rejected = spawnSync(
      process.execPath,
      [validatorPath, invalidPath, '--catalogue', catalogueIndexPath],
      { encoding: 'utf8' },
    );
    expect(rejected.status).toBe(2);
    expect(rejected.stderr).toContain('review: INVALID');

    const missing = spawnSync(
      process.execPath,
      [validatorPath, join(dir, 'missing.json'), '--catalogue', catalogueIndexPath],
      { encoding: 'utf8' },
    );
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('file was not found');
  });

  it('reports malformed report JSON as invalid without a stack', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-review-'));
    const malformedPath = join(dir, 'malformed.json');
    writeFileSync(malformedPath, '{ not valid json');
    const malformed = spawnSync(
      process.execPath,
      [validatorPath, malformedPath, '--catalogue', catalogueIndexPath],
      { encoding: 'utf8' },
    );
    expect(malformed.status).toBe(2);
    expect(malformed.stderr).toContain(`review: INVALID ${malformedPath}`);
    expect(malformed.stderr).toContain('invalid JSON');
    expect(malformed.stderr).not.toMatch(/^\s+at /m);
  });

  it('continues past a malformed report and still reports the valid files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-review-'));
    const malformedPath = join(dir, 'malformed.json');
    writeFileSync(malformedPath, '[broken');
    const mixed = spawnSync(
      process.execPath,
      [
        validatorPath,
        malformedPath,
        individualPath,
        '--catalogue',
        catalogueIndexPath,
      ],
      { encoding: 'utf8' },
    );
    expect(mixed.status).toBe(2);
    expect(mixed.stderr).toContain(`review: INVALID ${malformedPath}`);
    expect(mixed.stdout).toContain(`review: OK ${individualPath}`);
    expect(mixed.stderr).not.toMatch(/^\s+at /m);
  });

  it('keeps an unreadable or invalid catalogue as missing input', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-review-'));
    const missingCatalogue = spawnSync(
      process.execPath,
      [validatorPath, individualPath, '--catalogue', join(dir, 'missing-index.json')],
      { encoding: 'utf8' },
    );
    expect(missingCatalogue.status).toBe(1);
    expect(missingCatalogue.stderr).toContain('catalogue was not found');

    const malformedIndex = join(dir, 'malformed-index.json');
    writeFileSync(malformedIndex, '{ nope');
    const invalidCatalogue = spawnSync(
      process.execPath,
      [validatorPath, individualPath, '--catalogue', malformedIndex],
      { encoding: 'utf8' },
    );
    expect(invalidCatalogue.status).toBe(1);
    expect(invalidCatalogue.stderr).toContain('catalogue is not valid JSON');
    expect(invalidCatalogue.stderr).not.toMatch(/^\s+at /m);
  });
});

describe('skill documents', () => {
  const skillRoot = resolve(root, 'agents/skills/poe-guide-reviewer');

  it('declares a distinct skill with a PoE 1 review scope', () => {
    const skill = readFileSync(resolve(skillRoot, 'SKILL.md'), 'utf8');
    expect(skill).toMatch(/^---\nname: poe-guide-reviewer\n/m);
    expect(skill).toContain('Path of Exile 1 only');
    expect(skill).toContain('Read-only by default');
    expect(skill).toContain('poe-build-generator');
  });

  it('ships every referenced document', () => {
    for (const path of [
      'README.md',
      'references/rating-methodology.md',
      'references/review-checklist.md',
      'references/evidence-standards.md',
      'references/comparison-methodology.md',
      'references/report-template.md',
      'references/review-schema.json',
      'scripts/validate-review.mjs',
    ]) {
      expect(existsSync(resolve(skillRoot, path)), path).toBe(true);
    }
  });

  it('keeps the four review modes documented', () => {
    const readme = readFileSync(resolve(skillRoot, 'README.md'), 'utf8');
    for (const mode of ['individual', 'catalogue', 'ratings', 'regression']) {
      expect(readme.toLowerCase()).toContain(mode);
    }
  });

  it('points at the canonical rating policy and separates the status vocabularies', () => {
    const skill = readFileSync(resolve(skillRoot, 'SKILL.md'), 'utf8');
    expect(skill).toContain('docs/RATINGS.md');
    for (const status of ['VERIFIED', 'REVIEWED', 'ESTIMATED', 'UNMEASURED']) {
      expect(skill).toContain(status);
    }
    expect(skill).toContain('PROPOSED');
    expect(skill).toContain('ratings.leveling');
    const methodology = readFileSync(
      resolve(skillRoot, 'references/rating-methodology.md'),
      'utf8',
    );
    expect(methodology).toContain('ratingEvidence');
    expect(methodology).toContain('human sign-off');
    expect(methodology).toContain('never establishes a score');
  });
});
