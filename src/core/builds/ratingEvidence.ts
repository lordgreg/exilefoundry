/**
 * Rating evidence resolution and sign-off hashing (compiler-only).
 *
 * This module imports `node:crypto` on purpose: sign-offs reuse the repository's
 * existing SHA-256 convention (see `scripts/builds/guide.mjs`). It is never part
 * of the browser bundle — `ratings.ts` holds the public types and pure rules —
 * but the compiler, `builds:sign-rating` and the tests import it directly.
 *
 * A fact bound to a rating must be a scalar game fact. Editorial fields, the
 * ratings themselves, the published PoB code and the guide prose are rejected:
 * a rating must not be signed against its own claim, a volatile paste, or prose
 * that changes without a game change.
 */
import { createHash } from 'node:crypto';
import { getGuidePath } from './guide.ts';
import {
  ESTIMATED_MAX,
  HIGH_RATING,
  RATING_ALL_AXES,
  RATING_CONFIDENCES,
  RATING_STATUSES,
  type BuildRatingEvidence,
  type RatingAxis,
  type RatingEvidenceInput,
  type RatingEvidenceSeed,
  type RatingRecord,
  type RatingValues,
} from './ratings.ts';

/** The repository's SHA-256 content-hash convention: 16 lowercase hex chars. */
export function sha256Hex16(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 16);
}

/** Fact roots that are editorial, self-referential or not a game fact. */
export const RATING_FACT_FORBIDDEN_ROOTS = [
  'ratings',
  'ratingEvidence',
  'ratingSummary',
  'medal',
  'guide',
  'pob',
  'chips',
  'editorialHash',
  'status',
  'stale',
] as const;

function normalizedList(values: string[] | undefined): string[] {
  return Array.isArray(values) ? values.map((value) => String(value)) : [];
}

/**
 * Every declared fact must resolve to a scalar game fact. `ratings.clear` or
 * `pob.code` would make a sign-off bind to itself or to a paste that changes
 * for editorial reasons; an array or object would bind a whole payload.
 */
export function validateRatingFacts(
  build: unknown,
  facts: string[],
  { allowUnresolved = false }: { allowUnresolved?: boolean } = {},
): string[] {
  const errors: string[] = [];
  for (const path of facts) {
    const root = path.split('.')[0];
    if ((RATING_FACT_FORBIDDEN_ROOTS as readonly string[]).includes(root)) {
      errors.push(`rating fact "${path}" is editorial or self-referential, not a game fact`);
      continue;
    }
    const value = getGuidePath(build, path);
    if (value === undefined) {
      // A first compile has no measurements yet; the draft exists so verify can
      // create them. Verify and signing always resolve facts strictly.
      if (!allowUnresolved) errors.push(`declared fact "${path}" does not resolve`);
      continue;
    }
    if (value === null) {
      errors.push(`rating fact "${path}" resolves to null, which cannot support a claim`);
      continue;
    }
    if (typeof value === 'object') {
      errors.push(`rating fact "${path}" must be a scalar, not an object or array`);
    }
  }
  return errors;
}

/**
 * The exact material a reviewer signs. It is built field by field so adding a
 * key to a record cannot silently change an old signature.
 */
export function ratingClaimMaterial(
  axis: RatingAxis,
  value: number | null,
  input: RatingEvidenceInput,
): string {
  return JSON.stringify({
    axis,
    value,
    status: input.status,
    confidence: input.confidence ?? null,
    rationale: input.rationale ?? null,
    evidence: normalizedList(input.evidence),
    limitations: normalizedList(input.limitations),
    facts: normalizedList(input.facts),
    comparator: input.comparator
      ? {
          stage: input.comparator.stage,
          comparison: input.comparator.comparison,
          build: input.comparator.build ?? null,
        }
      : null,
    gap: input.gap ?? null,
  });
}

export function ratingClaimHash(
  axis: RatingAxis,
  value: number | null,
  input: RatingEvidenceInput,
): string {
  return sha256Hex16(ratingClaimMaterial(axis, value, input));
}

/** SHA-256 of the resolved values of the facts a claim cites, sorted by path. */
export function ratingFactsHash(build: unknown, facts: string[]): string {
  const resolved = [...facts].sort().map((path) => [path, getGuidePath(build, path)]);
  return sha256Hex16(JSON.stringify(resolved));
}

interface ResolveOptions {
  /** The seed id, used in validation messages. */
  id: string;
  ratings: RatingValues;
  evidence?: RatingEvidenceSeed;
  /** The compiled build the declared facts resolve against. */
  build: unknown;
  /**
   * The first compile of a new seed has no measurements yet. Facts may be
   * unresolved in that unsigned draft; verify and signing always resolve them.
   */
  allowUnresolvedFacts?: boolean;
}

export interface ResolveRatingResult {
  records: BuildRatingEvidence;
  errors: string[];
}

function emptyRecord(axis: RatingAxis, value: number | null): RatingRecord {
  const gap =
    axis === 'leveling'
      ? 'Campaign leveling has not been assessed for this build.'
      : 'No evidence record supports this axis.';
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
    gap,
    legacy: false,
    provisional: true,
    signed: null,
    signOff: 'missing',
    claimHash: sha256Hex16(JSON.stringify({ axis, value })),
    factsHash: null,
  };
}

export interface ComparatorCatalogueEntry {
  id: string;
  records: BuildRatingEvidence;
}

/**
 * A comparator's optional `build` is a link target, so it must be a published
 * build. It deliberately does **not** require that build to carry a lower score:
 * that would make every 9 wait on another review. When the comparison is an
 * archetype baseline or an external benchmark, omit `build` and describe it in
 * `comparison`.
 */
export function validateRatingComparators(entries: ComparatorCatalogueEntry[]): string[] {
  const errors: string[] = [];
  const ids = new Set(entries.map((entry) => entry.id));
  for (const entry of entries) {
    for (const { key: axis } of RATING_ALL_AXES) {
      const build = entry.records[axis]?.comparator?.build;
      if (build && !ids.has(build)) {
        errors.push(
          `ratings.${axis}: comparator build "${build}" is not a published build; omit build for an archetype or external reference`,
        );
      }
    }
  }
  return errors;
}

/**
 * Turns the seed's numbers plus its optional evidence records into what the
 * compiler publishes. A record that claims review without a valid sign-off is
 * an error, not a warning.
 */
export function resolveRatingRecords({
  ratings,
  evidence,
  build,
  allowUnresolvedFacts = false,
}: ResolveOptions): ResolveRatingResult {
  const records = {} as BuildRatingEvidence;
  const errors: string[] = [];

  for (const { key: axis } of RATING_ALL_AXES) {
    const value = axis === 'leveling' ? ratings.leveling ?? null : ratings[axis];
    const input = evidence?.[axis];
    if (!input) {
      if (value !== null) {
        errors.push(
          `ratings.${axis}: ${value} has no ratingEvidence record; author a record`,
        );
      }
      records[axis] = emptyRecord(axis, value);
      continue;
    }

    const fail = (message: string) => errors.push(`ratings.${axis}: ${message}`);
    const status = input.status;
    if (!RATING_STATUSES.includes(status)) {
      fail(`unknown status "${String(status)}"`);
      records[axis] = emptyRecord(axis, value);
      continue;
    }
    const confidence = input.confidence ?? null;
    if (confidence !== null && !RATING_CONFIDENCES.includes(confidence)) {
      fail(`unknown confidence "${String(confidence)}"`);
    }
    if (status === 'UNMEASURED' && value !== null) {
      fail(`an UNMEASURED axis cannot carry a score; ${value} needs an evidence record`);
    }

    const facts = normalizedList(input.facts);
    for (const failure of validateRatingFacts(build, facts, {
      allowUnresolved: allowUnresolvedFacts,
    })) fail(failure);

    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 10)) {
      fail(`value ${value} is not an integer 1–10`);
    }
    if (value === null && status !== 'UNMEASURED') {
      fail(`${status} needs a score on ratings.${axis}`);
    }

    if (status === 'UNMEASURED') {
      if (confidence !== null) fail('an UNMEASURED axis never carries a confidence');
      if (input.signed) fail('an UNMEASURED axis cannot carry a sign-off');
      if (!input.gap && normalizedList(input.limitations).length === 0) {
        fail('an UNMEASURED axis must record the evidence gap');
      }
    } else {
      if (!input.rationale) fail(`${status} needs a rationale`);
      if (normalizedList(input.evidence).length === 0) fail(`${status} needs evidence`);
      if (normalizedList(input.limitations).length === 0) fail(`${status} needs limitations`);
      if (confidence === null) fail(`${status} needs a confidence`);
    }

    if (status === 'ESTIMATED' && value !== null && value > ESTIMATED_MAX) {
      fail(`an ESTIMATED score cannot exceed ${ESTIMATED_MAX}`);
    }

    if (value !== null && value >= HIGH_RATING) {
      if (status !== 'VERIFIED' && status !== 'REVIEWED') {
        fail(`a ${value}/10 must be REVIEWED or VERIFIED`);
      }
      if (!input.comparator?.stage || !input.comparator?.comparison) {
        fail(`a ${value}/10 needs a same-stage comparator and an explicit comparison`);
      } else if (
        input.comparator.stage.length < 8 ||
        input.comparator.comparison.length < 20
      ) {
        fail(`a ${value}/10 comparator must state the stage and a substantive comparison`);
      }
      if (confidence === 'low') fail(`a ${value}/10 with low confidence is a contradiction`);
      if (normalizedList(input.evidence).length === 0) fail(`a ${value}/10 needs dimension-specific evidence`);
      if (normalizedList(input.limitations).length === 0) fail(`a ${value}/10 needs its limitations stated`);
    }

    const claimHash = ratingClaimHash(axis, value, input);
    const factsHash = facts.length > 0 ? ratingFactsHash(build, facts) : null;
    if (input.signed) {
      if (facts.length === 0) fail('a sign-off must bind at least one game fact');
      // A changed claim or fact leaves the signature stale. That is published
      // as provisional and keeps the build in draft until a human re-signs; it
      // is not a deadlock and it is not a verified claim.
    }

    const reviewerValid = Boolean(
      input.signed &&
        input.signed.claimHash === claimHash &&
        input.signed.factsHash === factsHash,
    );
    records[axis] = {
      axis,
      value,
      status,
      confidence,
      rationale: input.rationale ?? null,
      evidence: normalizedList(input.evidence),
      limitations: normalizedList(input.limitations),
      facts,
      comparator: input.comparator ?? null,
      gap: input.gap ?? null,
      legacy: false,
      provisional: status === 'UNMEASURED' || status === 'ESTIMATED' || !reviewerValid,
      // An UNMEASURED axis is never signed, even if a stale seed claimed it was.
      signed: status === 'UNMEASURED' ? null : input.signed ?? null,
      signOff:
        status === 'UNMEASURED'
          ? 'missing'
          : input.signed
            ? reviewerValid
              ? 'signed'
              : 'stale'
            : 'missing',
      claimHash,
      factsHash,
    };
  }

  return { records, errors };
}