#!/usr/bin/env node
/**
 * Compiles every build seed under src/builds/ into committed JSON.
 *
 * The browser never parses YAML, and the pipeline never invents a build: this
 * script only validates a hand-written seed and adds the fields the site needs.
 * Provenance (measurements, PoB code, patch) is added later by the PoB pipeline; until
 * then a build compiles as `draft`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';
import { resolveGuide } from './guide.mjs';
import { medalFor } from '../../src/core/builds/ratings.ts';
import { buildPublishStatus } from '../../src/core/builds/publish.ts';
import {
  resolveRatingRecords,
  validateRatingComparators,
} from '../../src/core/builds/ratingEvidence.ts';
import { legacySeedHashFor, seedHashFor } from '../../src/core/builds/seedIdentity.ts';
import {
  applyBuildStaleness,
  leagueWindowOpen,
} from '../../src/core/builds/staleness.ts';
import { buildCatalogueIndex } from './index.mjs';
import { budgets, compileSeedFields, gearProfiles } from './seed-fields.mjs';
import { withRoute } from './route.mjs';
import { holdPipelineLock } from './lock.mjs';

holdPipelineLock('builds:build');

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const seedsDir = resolve(root, 'src/builds');
const schemaPath = resolve(root, 'src/presets/schema/build.schema.json');
const outDir = resolve(root, 'src/generated/builds');

const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile(schema);

function fail(file, errors) {
  const detail = (errors ?? [])
    .map((error) => `  ${error.instancePath || '/'} ${error.message ?? ''}`)
    .join('\n');
  console.error(`build seed invalid: ${file}\n${detail}`);
  process.exit(1);
}

function measurementsFrom(build) {
  return build.measurements;
}

const pantheon = parse(
  readFileSync(resolve(seedsDir, 'config/pantheon.yaml'), 'utf8'),
);
const ascendanciesFull = parse(
  readFileSync(resolve(seedsDir, 'config/ascendancies-full.yaml'), 'utf8'),
);
const league = parse(
  readFileSync(resolve(seedsDir, 'config/league.yaml'), 'utf8'),
);
/**
 * The passive tree geometry, for the step routes. Committed data, so this never
 * reaches the network; absent or stale geometry simply means no route rather
 * than a route that describes a different tree.
 */
const treeGeometry = (() => {
  try {
    return JSON.parse(
      readFileSync(resolve(root, 'src/generated/tree-geometry.json'), 'utf8'),
    );
  } catch {
    return null;
  }
})();
const ratingLegacy = parse(
  readFileSync(resolve(seedsDir, 'config/rating-legacy.yaml'), 'utf8'),
).builds ?? {};
const leagueOpen = leagueWindowOpen(new Date(), league.startsAt);
const patchFactsPath = resolve(root, 'src/generated/patch-facts.json');
const patchFacts = existsSync(patchFactsPath)
  ? JSON.parse(readFileSync(patchFactsPath, 'utf8'))
  : undefined;

// Seed-derived fields are built in seed-fields.mjs and shared with verify.











const files = readdirSync(seedsDir)
  .filter((name) => name.endsWith('.yaml'))
  .sort();

if (files.length === 0) {
  console.error('no build seeds found under src/builds/');
  process.exit(1);
}

const builds = [];
const seedById = new Map();
const previousById = new Map();
for (const file of files) {
  const path = resolve(seedsDir, file);
  const seed = parse(readFileSync(path, 'utf8'));
  if (!validate(seed)) fail(file, validate.errors);
  // Every seed-derived field is built by the same helper the verifier uses, so
  // an edit → verify → sign order never sees two different derivations.
  let fields;
  try {
    fields = compileSeedFields(seed, file);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  if (`${seed.id}.yaml` !== file) {
    console.error(
      `build seed invalid: ${file}\n  id "${seed.id}" must match the file name`,
    );
    process.exit(1);
  }
  if (builds.some((entry) => entry.id === seed.id)) {
    console.error(`build seed invalid: ${file}\n  duplicate id "${seed.id}"`);
    process.exit(1);
  }
  // Editorial fields are out of the mechanics hash: prose edits, season tags,
  // the changelog and (since the ratings schema) a rating or its evidence must
  // never throw away measurements. `legacySeedHash` reproduces the hash a
  // catalogue compiled before that split published, using its own ratings, so
  // the transition to the new hash does not demand a re-measurement.
  const mechanics = fields.mechanics;
  const seedHash = seedHashFor(seed, gearProfiles, budgets);
  seedById.set(seed.id, seed);
  // Verification writes measurements, the published PoB code and the pipeline stamp
  // into the same file. Keep them when the seed has not changed, so compiling
  // never destroys a report.
  const previousPath = resolve(outDir, `${seed.id}.json`);
  let carried = {};
  if (existsSync(previousPath)) {
    const previous = JSON.parse(readFileSync(previousPath, 'utf8'));
    previousById.set(seed.id, previous);
    const legacySeedHash =
      previous.ratings !== undefined
        ? legacySeedHashFor(seed, previous.ratings, gearProfiles, budgets)
        : undefined;
    const mechanicsMatch = previous.seedHash === seedHash || previous.seedHash === legacySeedHash;
    const previousMeasurements = measurementsFrom(previous);
    if (mechanicsMatch && previousMeasurements) {
      carried = {
        status: previous.status ?? 'draft',
        measurements: previousMeasurements,
        ...(previous.patch ? { patch: previous.patch } : {}),
        ...(previous.tree
          ? { tree: withRoute({ tree: previous.tree, measurements: previousMeasurements, seed, geometry: treeGeometry, treeVersion: previous.pipeline?.treeVersion }) }
          : {}),
        ...(previous.pob ? { pob: previous.pob } : {}),
        ...(previous.pipeline ? { pipeline: previous.pipeline } : {}),
      };
    }
  }
  builds.push({
    ...fields.mechanics,
    ...carried,
    ratings: fields.ratings,
    filter: fields.filter,
    ...(carried.measurements ? {} : { status: 'draft' }),
    season: fields.season,
    changelog: fields.changelog,
    wickerman: fields.wickerman,
    stepPlans: fields.stepPlans,
    ...(fields.steps ? { steps: fields.steps } : {}),
    gemInfo: fields.gemInfo,
    seedHash,
  });
}

// One build per (main skill, ascendancy): a second seed for the same pair is
// rejected rather than published as a near-duplicate (D26). META is the one
// deliberate exception: the SSF guide and the trade-ladder version are
// different builds even when they share a skill and ascendancy.
const pairs = new Map();
for (const build of builds) {
  const key = `${build.mainSkill.toLowerCase()}|${build.ascendancyId}|${build.meta ? 'meta' : 'ssf'}`;
  if (pairs.has(key)) {
    console.error(
      `build seed invalid: ${build.id}\n  ${build.mainSkill} / ${build.ascendancyId} is already ${pairs.get(key)} (D26)`,
    );
    process.exit(1);
  }
  pairs.set(key, build.id);
}

// Resolve prose only when the build has measurements to resolve against. A
// new seed compiles as a draft; `builds:verify` writes measurements and then
// resolves the guide. An existing build re-resolves on every compile.
for (const build of builds) {
  if (!build.measurements) continue;
  const seed = seedById.get(build.id);
  const { guide, errors } = resolveGuide(build, seed.guide, {
    previous: previousById.get(build.id)?.guide,
    flagship: seed.flagship !== false,
  });
  if (errors.length > 0) {
    console.error(`guide invalid: ${build.id}\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  build.guide = guide;
  if (!['signed', 'auto-breadth'].includes(guide.summary.status)) {
    build.status = 'draft';
  }
}

// Resolve the support behind each number. A legacy seed has no records, so
// every axis publishes as UNMEASURED/provisional with the number it already
// had; an authored REVIEWED or 9+ record without a valid sign-off is a compile
// error rather than a claim the site cannot back. Facts resolve against the
  // measured build, so they are resolved after measurements and the guide attach.
for (const build of builds) {
  const seed = seedById.get(build.id);
  const { records, errors } = resolveRatingRecords({
    id: build.id,
    ratings: build.ratings,
    evidence: seed.ratingEvidence,
    legacyRatings: ratingLegacy[build.id],
    build,
    allowUnresolvedFacts: !build.measurements,
  });
  if (errors.length > 0) {
    console.error(`rating evidence invalid: ${build.id}\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  build.ratingEvidence = records;
}
const comparatorErrors = validateRatingComparators(
  builds.map((build) => ({ id: build.id, records: build.ratingEvidence })),
);
if (comparatorErrors.length > 0) {
  console.error(`rating comparators invalid:\n  ${comparatorErrors.join('\n  ')}`);
  process.exit(1);
}

// Publication is a property of the guide + signed claims, not a
// status copied from an older compile. A draft high-score claim becomes verified
// when it is signed and the seed is compiled again.
for (const build of builds) {
  if (build.status === 'rejected') continue;
  build.status = buildPublishStatus({
    guideStatus: build.guide?.summary?.status,
    records: build.ratingEvidence,
  });
}

for (const build of builds) {
  build.medal = medalFor(build.ratings);
}

// R10: a build whose patch fact set moved is delisted, not silently kept.
applyBuildStaleness(builds, patchFacts);

// A seed that has never been measured is an unsigned draft, not a delisted
// published build: the supported first-time flow needs it visible to verify.
for (const build of builds) {
  if (!build.measurements && build.stale?.status === 'waiting-for-pob') {
    build.status = 'draft';
    delete build.stale;
  }
}

// R4: the league's first 72 hours publish nothing.
if (!leagueOpen) {
  for (const build of builds) {
    build.status = 'stale';
    build.stale = {
      status: 'waiting-for-pob',
      reason: 'The league is still inside its first 72 hours.',
    };
  }
}

/**
 * Catalogue chips now live in `index.mjs`, shared by `builds:build` and the
 * verify path so a re-verify cannot leave a stale Boss-killer chip behind.
 */

// The catalogue version covers editorial content too: ratings and their
// evidence no longer move `seedHash`, so a rating edit must still bust the
// snapshot. `buildCatalogueIndex` owns that computation.
const index = buildCatalogueIndex(builds);

// Historical calibration/no-flask reports and the published PoB links are
// evidence, not generated build files: compiling a seed must not delete them.
const preserved = new Map();
for (const name of ['calibration.json', 'pob-links.json', 'validation/no-flasks.json']) {
  const path = resolve(outDir, name);
  if (existsSync(path)) preserved.set(path, readFileSync(path, 'utf8'));
}
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const [path, content] of preserved) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
writeFileSync(resolve(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
writeFileSync(
  resolve(root, 'src/generated/pantheon.json'),
  `${JSON.stringify(pantheon, null, 2)}\n`,
);
writeFileSync(
  resolve(root, 'src/generated/ascendancies-full.json'),
  `${JSON.stringify(ascendanciesFull, null, 2)}\n`,
);
for (const build of builds) {
  writeFileSync(
    resolve(outDir, `${build.id}.json`),
    `${JSON.stringify(build, null, 2)}\n`,
  );
}

console.log(
  `builds: ${builds.length} compiled (version ${index.version}): ${builds.map((build) => build.id).join(', ')}`,
);
