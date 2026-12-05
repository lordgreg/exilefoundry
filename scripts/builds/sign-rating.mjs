#!/usr/bin/env node
/**
 * Stamps one rating axis with a human sign-off.
 *
 *   npm run builds:sign-rating -- --build boneshatter-juggernaut --axis clear --by "your name"
 *
 * The signature binds two digests: the claim (score, dimension, rationale,
 * evidence, limitations, fact paths) and the resolved values of the facts the
 * claim declares. Editing any of them invalidates the stamp, so the next
 * `builds:build` fails until the axis is reviewed and signed again.
 *
 * Facts resolve against the committed build JSON, because measurements and metrics
 * only exist there. Run `npm run builds:build` first when the seed changed.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { budgets, outDir, profileDefs, root, seedsDir } from './pipeline.mjs';
import { holdPipelineLock } from './lock.mjs';
import {
  RATING_ALL_AXES,
  canonicalRatings,
} from '../../src/core/builds/ratings.ts';
import {
  ratingClaimHash,
  ratingFactsHash,
  resolveRatingRecords,
  validateRatingFacts,
} from '../../src/core/builds/ratingEvidence.ts';
import { seedHashFor } from '../../src/core/builds/seedIdentity.ts';

holdPipelineLock('builds:sign-rating');

const args = process.argv.slice(2);
const value = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const build = value('build');
const axis = value('axis');
const by = value('by');
const at = value('at') ?? new Date().toISOString();
const axes = RATING_ALL_AXES.map((entry) => entry.key);

if (!build || !axis || !by) {
  console.error(
    'usage: npm run builds:sign-rating -- --build <seed-id> --axis <tankiness|singleTarget|clear|cost|leveling> --by "your name"',
  );
  process.exit(1);
}
if (!axes.includes(axis)) {
  console.error(`unknown axis "${axis}"; use ${axes.join(', ')}`);
  process.exit(1);
}
const atMs = Date.parse(at);
if (
  !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(at) ||
  !Number.isFinite(atMs)
) {
  console.error(`--at "${at}" is not an ISO date-time with a timezone`);
  process.exit(1);
}
if (atMs > Date.now() + 5 * 60 * 1000) {
  console.error(`--at "${at}" is in the future; a sign-off must be dated when it is made`);
  process.exit(1);
}

const seedPath = resolve(seedsDir, `${build}.yaml`);
if (!existsSync(seedPath)) {
  console.error(`${build}: no seed at ${seedPath}`);
  process.exit(1);
}
const buildPath = resolve(outDir, `${build}.json`);
if (!existsSync(buildPath)) {
  console.error(
    `${build}: no compiled draft to sign. Run \`npm run builds:build\` (writes an unsigned draft) and then \`npm run builds:verify\` (measures it) before signing.`,
  );
  process.exit(1);
}
const compiled = JSON.parse(readFileSync(buildPath, 'utf8'));
const source = readFileSync(seedPath, 'utf8');

// Parse through the YAML parser for the values; edit the text line by line so
// the seed's comments and formatting survive.
const { parse } = await import('yaml');
const seed = parse(source);
const ratingLegacy =
  parse(readFileSync(resolve(seedsDir, 'config/rating-legacy.yaml'), 'utf8')).builds ?? {};

// Sign only against the build the compiler currently describes. A seed edit
// that moves mechanics, or a patch-fact refresh, makes the committed measurements
// obsolete; signing an old fact would bind the new claim to the wrong numbers.
const currentSeedHash = seedHashFor(seed, profileDefs.profiles ?? {}, budgets);
if (compiled.seedHash !== currentSeedHash) {
  console.error(
    `${build}: the compiled build is stale for this seed (compiled ${compiled.seedHash}, seed ${currentSeedHash}); run \`npm run builds:build\` before signing`,
  );
  process.exit(1);
}
const patchFacts = JSON.parse(
  readFileSync(resolve(root, 'src/generated/patch-facts.json'), 'utf8'),
);
if (!compiled.measurements) {
  console.error(
    `${build}: the draft has no current measurements yet. Run \`npm run builds:verify\` before signing, so the claim binds to the current setup.`,
  );
  process.exit(1);
}
if (!compiled.pipeline?.patchHash || compiled.pipeline.patchHash !== patchFacts.patchHash) {
  console.error(
    `${build}: the compiled build was not measured against the current patch facts. Run \`npm run builds:build\` and \`npm run builds:verify\` before signing.`,
  );
  process.exit(1);
}

const ratings = canonicalRatings(seed.ratings);
const score = axis === 'leveling' ? ratings.leveling ?? null : ratings[axis];
const record = seed?.ratingEvidence?.[axis];
if (!record) {
  console.error(
    `${build}: no ratingEvidence.${axis}; author the status, rationale, evidence and limitations first`,
  );
  process.exit(1);
}
if (record.status === 'UNMEASURED') {
  console.error(`${build}: ratingEvidence.${axis} is UNMEASURED; only a scored axis can be signed`);
  process.exit(1);
}
if (score === null) {
  console.error(`${build}: ratings.${axis} has no score; set the number before signing`);
  process.exit(1);
}
if (score !== null && (!Number.isInteger(score) || score < 1 || score > 10)) {
  console.error(`${build}: ratings.${axis} must be an integer 1–10 before it can be signed`);
  process.exit(1);
}
const facts = Array.isArray(record.facts) ? record.facts : [];
if (facts.length === 0) {
  console.error(
    `${build}: ratingEvidence.${axis}.facts is empty; a sign-off must bind at least one game fact`,
  );
  process.exit(1);
}
const factFailures = validateRatingFacts(compiled, facts);
if (factFailures.length > 0) {
  console.error(`${build}: ratingEvidence.${axis}\n  ${factFailures.join('\n  ')}`);
  process.exit(1);
}
if (record.comparator?.build && !existsSync(resolve(outDir, `${record.comparator.build}.json`))) {
  console.error(
    `${build}: comparator build "${record.comparator.build}" is not a published build; omit build for an archetype or external reference`,
  );
  process.exit(1);
}

const claimHash = ratingClaimHash(axis, score, record);
const factsHash = ratingFactsHash(compiled, facts);
// Validate the claim that will actually be written before touching the seed.
const candidate = { ...record, signed: { by, at, claimHash, factsHash } };
const { errors } = resolveRatingRecords({
  id: build,
  ratings,
  evidence: { ...(seed.ratingEvidence ?? {}), [axis]: candidate },
  legacyRatings: ratingLegacy[build],
  build: compiled,
});
const claimErrors = errors.filter((error) => error.startsWith(`ratings.${axis}: `));
if (claimErrors.length > 0) {
  console.error(`${build}: ratingEvidence.${axis} cannot be signed\n  ${claimErrors.join('\n  ')}`);
  process.exit(1);
}
const stamp = `    signed: { by: ${JSON.stringify(by)}, at: ${JSON.stringify(at)}, claimHash: ${JSON.stringify(claimHash)}, factsHash: ${JSON.stringify(factsHash)} }`;

// Drop the existing trailing newline(s) before splitting: the single newline
// added on write must not accumulate into a blank line on every sign.
const lines = source.replace(/\n+$/, '').split('\n');
const evidenceIndex = lines.findIndex((line) => line === 'ratingEvidence:');
if (evidenceIndex < 0) {
  console.error(`${build}: no top-level ratingEvidence block`);
  process.exit(1);
}
const axisIndex = lines.findIndex(
  (line, index) => index > evidenceIndex && line === `  ${axis}:`,
);
if (axisIndex < 0) {
  console.error(`${build}: no ratingEvidence.${axis} block`);
  process.exit(1);
}
let end = axisIndex + 1;
while (end < lines.length && (lines[end] === '' || lines[end].startsWith('    '))) {
  end += 1;
}
const existing = lines.findIndex(
  (line, index) => index > axisIndex && index < end && line.trimStart().startsWith('signed:'),
);
if (existing >= 0) {
  lines[existing] = stamp;
} else {
  lines.splice(axisIndex + 1, 0, stamp);
}
writeFileSync(seedPath, `${lines.join('\n')}\n`);
console.log(
  `${build}/ratingEvidence.${axis}: signed by ${by} at ${at} (claim ${claimHash}, facts ${factsHash})`,
);
console.log('Run `npm run builds:build` to resolve the record and check the signature.');
