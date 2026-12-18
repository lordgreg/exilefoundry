#!/usr/bin/env node
/**
 * Compiles every JSON build seed under src/builds-poe1/ into committed JSON.
 *
 * The browser only reads the compiled output, and the pipeline never invents a
 * build: this script compiles an authored JSON seed and adds the fields the
 * site needs. The seed carries its frozen checkpoint snapshot and provenance;
 * a build without a matching snapshot compiles as `draft`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { resolveGuide } from './guide.mjs';
import { medalFor } from '../../src/core/builds/ratings.ts';
import { buildPublishStatus } from '../../src/core/builds/publish.ts';
import { seedHashFor } from '../../src/core/builds/seed-identity.ts';
import {
  applyBuildStaleness,
  leagueWindowOpen,
} from '../../src/core/builds/staleness.ts';
import { buildCatalogueIndex } from './index.mjs';
import { budgets, compileSeedFields, deriveGearFilter, gearProfiles } from './seed-fields.mjs';
import { withRoute } from './route.mjs';
import { holdPipelineLock } from './lock.mjs';
import { pointAndLabErrors } from './verify.mjs';
import { readSeedSource, seedFiles, seedFromSource, seedsDir } from './seeds.mjs';

holdPipelineLock('builds:build');

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const presetsDir = resolve(root, 'src/presets/poe1');
const outDir = resolve(root, 'src/generated/poe1/builds');

const pantheon = parse(
  readFileSync(resolve(presetsDir, 'pantheon.yaml'), 'utf8'),
);
const ascendanciesFull = parse(
  readFileSync(resolve(presetsDir, 'ascendancies.yaml'), 'utf8'),
);
const league = parse(
  readFileSync(resolve(presetsDir, 'league.yaml'), 'utf8'),
);
/**
 * The passive tree geometry, for the step routes. Committed data, so this never
 * reaches the network; absent or stale geometry simply means no route rather
 * than a route that describes a different tree.
 */
const treeGeometry = (() => {
  try {
    return JSON.parse(
      readFileSync(resolve(root, 'src/generated/poe1/tree-geometry.json'), 'utf8'),
    );
  } catch {
    return null;
  }
})();
const leagueOpen = leagueWindowOpen(new Date(), league.startsAt);
const patchFactsPath = resolve(root, 'src/generated/poe1/patch-facts.json');
const patchFacts = existsSync(patchFactsPath)
  ? JSON.parse(readFileSync(patchFactsPath, 'utf8'))
  : undefined;

// Seed-derived fields are built in seed-fields.mjs.

const files = seedFiles();

if (files.length === 0) {
  console.error('no build seeds found under src/builds-poe1/');
  process.exit(1);
}

const builds = [];
const seedById = new Map();
for (const file of files) {
  const source = readSeedSource(resolve(seedsDir, file));
  const seed = seedFromSource(source);
  const snapshot = source.snapshot;
  // Every seed-derived field is built by the same helper for every seed.
  let fields;
  try {
    fields = compileSeedFields(seed, file);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  if (`${seed.id}.json` !== file) {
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
  // never throw away measurements.
  const seedHash = seedHashFor(seed, gearProfiles, budgets);
  seedById.set(seed.id, seed);
  // The checkpoint snapshots and provenance stamp stay in the source JSON. Use
  // them when the seed mechanics still match, so editing prose never destroys
  // a guide snapshot.
  let carried = {};
  if (snapshot?.seedHash === seedHash && snapshot.measurements) {
    carried = {
      status: snapshot.status ?? 'draft',
      measurements: snapshot.measurements,
      ...(snapshot.patch ? { patch: snapshot.patch } : {}),
      ...(snapshot.tree
        ? {
            tree: withRoute({
              tree: snapshot.tree,
              measurements: snapshot.measurements,
              seed,
              geometry: treeGeometry,
              treeVersion: snapshot.pipeline?.treeVersion,
            }),
          }
        : {}),
      ...(snapshot.pipeline ? { pipeline: snapshot.pipeline } : {}),
    };
  }
  const filter = deriveGearFilter(seed, carried.measurements ?? {});
  builds.push({
    ...fields.mechanics,
    ...carried,
    ratings: fields.ratings,
    ...(fields.funRatings ? { funRatings: fields.funRatings } : {}),
    filter,
    ...(carried.measurements ? {} : { status: 'draft' }),
    season: fields.season,
    changelog: fields.changelog,
    wickerman: fields.wickerman,
    stepPlans: fields.stepPlans,
    ...(fields.gameplayVideo ? { gameplayVideo: fields.gameplayVideo } : {}),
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

// Resolve prose for every compiled build. The placeholders are authored facts,
// not measurement output.
for (const build of builds) {
  const seed = seedById.get(build.id);
  const { guide, errors } = resolveGuide(build, seed.guide);
  if (errors.length > 0) {
    console.error(`guide invalid: ${build.id}\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  build.guide = guide;
  if (!['signed', 'auto-breadth'].includes(guide.summary.status)) {
    build.status = 'draft';
  }
}

// Point and lab budgets are data invariants: a guide that spends points it has
// not earned is rejected before anything is written.
let budgetFailed = false;
for (const build of builds) {
  const errors = pointAndLabErrors(build, ascendanciesFull.ascendancies ?? {});
  if (errors.length > 0) {
    budgetFailed = true;
    console.error(`build seed invalid: ${build.id}\n  ${errors.join('\n  ')}`);
  }
}
if (budgetFailed) process.exit(1);

// Publication is a property of the guide + signed claims, not a
// status copied from an older compile. A draft high-score claim becomes verified
// when it is signed and the seed is compiled again.
for (const build of builds) {
  build.status = buildPublishStatus({
    guideStatus: build.guide?.summary?.status,
  });
}

for (const build of builds) {
  build.medal = medalFor(build.ratings);
}

// R10: a previously published build whose patch fact set moved is delisted, not
// silently kept. A guide without a pipeline stamp has no fact set to drift from.
applyBuildStaleness(builds.filter((build) => build.pipeline), patchFacts);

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

/** Catalogue chips live in `index.mjs`, derived from the same compiled guide. */

// The catalogue version covers editorial content too: ratings and their
// evidence no longer move `seedHash`, so a rating edit must still bust the
// snapshot. `buildCatalogueIndex` owns that computation.
const index = buildCatalogueIndex(builds);

/** Every file this compile owns, keyed by its absolute path. */
const outputs = new Map();
outputs.set(resolve(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
outputs.set(
  resolve(root, 'src/generated/poe1/pantheon.json'),
  `${JSON.stringify(pantheon, null, 2)}\n`,
);
outputs.set(
  resolve(root, 'src/generated/poe1/ascendancies-full.json'),
  `${JSON.stringify(ascendanciesFull, null, 2)}\n`,
);
for (const build of builds) {
  outputs.set(
    resolve(outDir, `${build.id}.json`),
    `${JSON.stringify(build, null, 2)}\n`,
  );
}

if (process.argv.includes('--check')) {
  let stale = false;
  for (const [path, content] of outputs) {
    const current = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
    if (current !== content) {
      console.log(`${path}: stale`);
      stale = true;
    }
  }
  const expected = new Set(outputs.keys());
  if (existsSync(outDir)) {
    for (const name of readdirSync(outDir)) {
      const path = resolve(outDir, name);
      if (!expected.has(path)) {
        console.log(`${path}: unexpected`);
        stale = true;
      }
    }
  }
  if (stale) {
    process.exitCode = 1;
  } else {
    console.log(`builds: ${outputs.size} files up to date`);
  }
} else {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const [path, content] of outputs) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
}

console.log(
  `builds: ${builds.length} compiled (version ${index.version}): ${builds.map((build) => build.id).join(', ')}`,
);
