#!/usr/bin/env node
/**
 * Compiles every build seed under src/builds-poe1/ into committed JSON.
 *
 * The browser never parses YAML, and the pipeline never invents a build: this
 * script compiles a hand-written seed and adds the fields the site needs.
 * Provenance (measurements, PoB code, patch) is added later by the PoB pipeline; until
 * then a build compiles as `draft`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { resolveGuide } from './guide.mjs';
import { medalFor } from '../../src/core/builds/ratings.ts';
import { buildPublishStatus } from '../../src/core/builds/publish.ts';
import { seedHashFor } from '../../src/core/builds/seedIdentity.ts';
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
const seedsDir = resolve(root, 'src/builds-poe1');
const presetsDir = resolve(root, 'src/presets/poe1');
const outDir = resolve(root, 'src/generated/poe1/builds');

/** The authored checkpoint snapshots, without the removed numeric report. */
function snapshotsFrom(build) {
  if (!build.measurements) return undefined;
  return Object.fromEntries(
    Object.entries(build.measurements).map(([id, { metrics: _metrics, ...snapshot }]) => [
      id,
      snapshot,
    ]),
  );
}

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

/**
 * Quest passive points granted by a PoE 1 character level, from PoB's acts
 * table (`src/Modules/Build.lua`). The `kill-all` bandit choice adds one more
 * from Act 3 onward; it is the only choice this repo publishes.
 */
const QUEST_POINT_LEVELS = [
  { maxLevel: 11, points: 0 },
  { maxLevel: 21, points: 2 },
  { maxLevel: 31, points: 4 },
  { maxLevel: 39, points: 6 },
  { maxLevel: 43, points: 7 },
  { maxLevel: 49, points: 9 },
  { maxLevel: 53, points: 12 },
  { maxLevel: 59, points: 15 },
  { maxLevel: 63, points: 18 },
  { maxLevel: 66, points: 20 },
  { maxLevel: 100, points: 23 },
];
/** A step that has cleared this many labs must have reached the lab's level. */
const LAB_LEVEL_GATES = { 1: 33, 2: 55, 3: 68, 4: 75 };

function questPoints(level) {
  for (const band of QUEST_POINT_LEVELS) {
    if (level <= band.maxLevel) return band.points;
  }
  return QUEST_POINT_LEVELS.at(-1).points;
}

/** Compiled steps are grouped by root (`{ id, sub: [...] }`), not flat. */
function compiledSteps(build) {
  const roots = Array.isArray(build.steps)
    ? build.steps
    : ['leveling', 'maps', 'endgame'].map((root) => build.steps?.[root]).filter(Boolean);
  const steps = [];
  for (const root of roots) {
    if (Array.isArray(root?.sub)) steps.push(...root.sub);
    else if (root?.level !== undefined) steps.push(root);
  }
  return steps;
}

/**
 * A compiled guide may not spend more passive points than its level and quests
 * pay for, and its labs may not run ahead of the level that unlocks them.
 */
function pointAndLabErrors(build, ascendancies) {
  const errors = [];
  const steps = compiledSteps(build);
  const banditBonus = build.bandit === 'kill-all' ? 1 : 0;

  for (const step of steps) {
    if (typeof step.points === 'number') {
      const budget = step.level - 1 + questPoints(step.level) + banditBonus;
      if (step.points > budget) {
        errors.push(
          `step "${step.id}" at level ${step.level} spends ${step.points} points; budget is ${budget}`,
        );
      }
    }
    if (step.labs !== undefined) {
      if (!Number.isInteger(step.labs) || step.labs < 0 || step.labs > 4) {
        errors.push(`step "${step.id}" has invalid labs ${step.labs}; expected 0-4`);
      } else {
        const gate = LAB_LEVEL_GATES[step.labs];
        if (gate && step.level < gate) {
          errors.push(
            `step "${step.id}" at level ${step.level} has completed lab ${step.labs}; that lab needs level ${gate}`,
          );
        }
      }
    }
  }

  const order = build.ascendancyOrder ?? [];
  const ascendancy = ascendancies[build.ascendancyId];
  const nodeIds = new Set((ascendancy?.nodes ?? []).map((node) => node.id));
  const perLab = new Map();
  if (!ascendancy) {
    errors.push(`unknown ascendancy "${build.ascendancyId}"`);
  }
  for (const point of order) {
    if (!Number.isInteger(point.lab) || point.lab < 1 || point.lab > 4) {
      errors.push(`ascendancyOrder entry "${point.node}" has invalid lab ${point.lab}`);
    } else {
      perLab.set(point.lab, (perLab.get(point.lab) ?? 0) + 1);
    }
    if (ascendancy && !nodeIds.has(point.node)) {
      errors.push(
        `ascendancyOrder node "${point.node}" is not a ${build.ascendancyId} ascendancy node`,
      );
    }
  }
  for (let lab = 1; lab <= 4; lab += 1) {
    const count = perLab.get(lab) ?? 0;
    if (count !== 2) {
      errors.push(`ascendancyOrder lists ${count} node(s) for lab ${lab}; each lab awards 2 points`);
    }
  }
  const maxLevel = Math.max(0, ...steps.map((step) => step.level ?? 0));
  if (maxLevel >= 100 && order.length !== 8) {
    errors.push(`a level-100 guide needs 8 ascendancy points; ascendancyOrder lists ${order.length}`);
  }

  return errors;
}

// Seed-derived fields are built in seed-fields.mjs.











const files = readdirSync(seedsDir)
  .filter((name) => name.endsWith('.yaml'))
  .sort();

if (files.length === 0) {
  console.error('no build seeds found under src/builds-poe1/');
  process.exit(1);
}

const builds = [];
const seedById = new Map();
const previousById = new Map();
for (const file of files) {
  const path = resolve(seedsDir, file);
  const seed = parse(readFileSync(path, 'utf8'));
  // Every seed-derived field is built by the same helper for every seed.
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
  // never throw away measurements.
  const mechanics = fields.mechanics;
  const seedHash = seedHashFor(seed, gearProfiles, budgets);
  seedById.set(seed.id, seed);
  // The checkpoint snapshots, published PoB code and provenance stamp stay in the
  // same file. Keep them when the seed has not changed, so compiling never
  // destroys a guide snapshot.
  const previousPath = resolve(outDir, `${seed.id}.json`);
  let carried = {};
  if (existsSync(previousPath)) {
    const previous = JSON.parse(readFileSync(previousPath, 'utf8'));
    previousById.set(seed.id, previous);
    const mechanicsMatch = previous.seedHash === seedHash;
    const previousMeasurements = snapshotsFrom(previous);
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

// Historical calibration/no-flask reports and the published PoB links are
// evidence, not generated build files: compiling a seed must not delete them.
const preserved = new Map();
for (const name of ['pob-links.json']) {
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
  resolve(root, 'src/generated/poe1/pantheon.json'),
  `${JSON.stringify(pantheon, null, 2)}\n`,
);
writeFileSync(
  resolve(root, 'src/generated/poe1/ascendancies-full.json'),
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
