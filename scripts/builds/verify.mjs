#!/usr/bin/env node
/**
 * Proves build seeds against Path of Building.
 *
 *   POB_DIR=.cache/pob/src npm run builds:verify
 *
 * For every checkpoint in src/builds/config/checkpoints.yaml this plans one
 * endgame tree, derives the checkpoint by pruning it, synthesises the budget
 * gear, and asks the PoB oracle (scripts/builds/pob/verify.lua) for measurements.
 * Performance never blocks compilation; technically invalid setups still fail.
 *
 * Not shipped: PoB is a dev/CI dependency only (PLAN-BUILDS.md D6).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveGuide } from './guide.mjs';
import { holdPipelineLock } from './lock.mjs';
import { withRoute } from './route.mjs';
import { mergePobXml } from './pob/merge.mjs';
import {
  checkAttributeRequirements,
  formatAttributeShortfall,
} from '../../src/core/builds/gem-attributes.ts';
import { canonicalRatings, medalFor } from '../../src/core/builds/ratings.ts';
import { buildPublishStatus } from '../../src/core/builds/publish.ts';
import { resolveRatingRecords } from '../../src/core/builds/ratingEvidence.ts';
import { pobPayloadEquivalent } from '../../src/core/builds/pobNotes.ts';
import { seedHashFor } from '../../src/core/builds/seedIdentity.ts';
import { applyBuildStaleness } from '../../src/core/builds/staleness.ts';
import { writeCatalogueIndex } from './index.mjs';
import { budgets, compileSeedFields, gearProfiles } from './seed-fields.mjs';
import {
  assertNodeCount,
  buildCheckpointSpec,
  checkItemParsing,
  checkpoints,
  decodePobCode,
  encodePobCode,
  gemAttributeExceptions,
  measuredCheckpointsFor,
  outDir,
  readYaml,
  root,
  runOracle,
  scaledMetrics,
  scratchDir,
  seedsDir,
  ascendancyName,
} from './pipeline.mjs';

holdPipelineLock('builds:verify');

/**
 * The step whose PoB code is published (D24: the red-map gear set), and the step
 * the endgame tree is planned at. Both are resolved per seed so a migrated seed
 * with different ids still publishes the code the guide is about.
 */
function codeStepFor(seed) {
  const steps = measuredCheckpointsFor(seed);
  const red = steps.find((step) => step.band === 'maps-red');
  return red ?? steps.at(-1);
}

const planStepFor = (seed) =>
  measuredCheckpointsFor(seed).filter((step) => !step.treeExtensionNodeIds).at(-1);

function treeIds(metrics) {
  return (metrics.tree?.nodes ?? []).map((node) => node.id).sort((a, b) => a - b);
}

function makeMeasurement({ seed, checkpoint, metrics, scaled, gear, bracket, groups, unmetAttributes = [] }) {
  return {
    level: checkpoint.level,
    budget: gear.budget.links
      ? `${gear.budgetId ?? checkpoint.budget} (${gear.budget.links}-link)`
      : (gear.budgetId ?? checkpoint.budget),
    metrics: {
      dps: Math.round(scaled.dps),
      minionCount: scaled.minionCount,
      dpsSource: metrics.dpsSource,
      life: Math.round(metrics.life),
      energyShield: Math.round(metrics.energyShield ?? 0),
      ehp: Math.round(metrics.ehp),
      maxHit: Math.round(metrics.physicalMaxHit),
      resists: [
        Math.round(metrics.fireResist),
        Math.round(metrics.coldResist),
        Math.round(metrics.lightningResist),
      ],
      chaosResist: Math.round(metrics.chaosResist ?? -100),
      // Persist the reservation check: high DPS on a character with 0 mana is
      // not a build. A cost of 0 means the skill pays life (Lifetap/Blood Magic).
      manaUnreserved: Math.round(metrics.manaUnreserved ?? 0),
      manaCost: Math.round(metrics.manaCost ?? 0),
      nodes: metrics.allocated,
      sockets: metrics.sockets ?? 0,
      ascendancy: metrics.ascendancy,
      attributes: {
        str: Math.round(metrics.str ?? 0),
        dex: Math.round(metrics.dex ?? 0),
        int: Math.round(metrics.int ?? 0),
      },
      // Empty means every enabled gem is usable. A non-empty list is a recorded
      // legacy shortfall, kept in config/gem-attribute-exceptions.yaml.
      unmetAttributes: unmetAttributes.map((shortfall) => ({
        gem: shortfall.gem,
        slot: shortfall.slot,
        level: shortfall.level,
        attribute: shortfall.attribute,
        required: shortfall.required,
      })),
    },
    tree: metrics.tree ?? undefined,
    ...(seed.treeAllocationDeltas
      ? { ascendancyNodeIds: [...(metrics.ascendancyNodeIds ?? [])].sort((a, b) => a - b) }
      : {}),
    // The guide shows what the oracle measured against, not a different set. The
    // oracle's item report is the source, so a unique resolved from PoB's data
    // appears with the mods PoB actually applied.
    gear: [
      ...(metrics.items ?? [])
        .filter((item) => !item.slot.startsWith('Flask'))
        .map((item) => {
          const local = gear.items.find((entry) => entry.slot === item.slot);
          return {
            slot: item.slot,
            base: item.base ?? '',
            mods: item.mods ?? [],
            ...(local?.implicits?.length
              ? {
                  implicits: local.implicits.map((implicit) => ({
                    currency: implicit.currency,
                    mod: implicit.mod,
                  })),
                }
              : {}),
            budget: gear.budgetId ?? checkpoint.budget,
            ilvl: gear.budget.ilvl,
            rarity: item.text?.match(/^Rarity: (\w+)/)?.[1] ?? gear.budget.rarity ?? 'RARE',
          };
        }),
    ],
    gems: groups.map((group) => ({
      slot: group.slot,
      gems: group.gems.map((gem) => ({
        name: gem.name,
        level: gem.level,
        ...(gem.quality ? { quality: gem.quality } : {}),
        ...(gem.maxLevel ? { maxLevel: gem.maxLevel } : {}),
        ...(gem.note ? { note: gem.note } : {}),
      })),
    })),
    flasks: bracket.flasks ?? [],
  };
}

async function evaluateTree({ seed, checkpointId, checkpoint, plan, nodes, pruneTo, xmlOut }) {
  const { spec, gear, bracket, groups } = buildCheckpointSpec(seed, checkpointId, {
    endgameNodes: plan.endgame,
    allocatedNodes: nodes,
    pruneTo,
  });
  const rawMetrics = await runOracle(spec, { xmlOut });
  assertNodeCount(seed.id, checkpointId, rawMetrics);
  // The guide draws the jewels that are actually socketed, pinned to their
  // socket nodes, so "put this one here" is visible on the tree.
  const metrics = {
    ...rawMetrics,
    tree: rawMetrics.tree
      ? { ...rawMetrics.tree, jewels: rawMetrics.jewels ?? [] }
      : undefined,
  };
  const scaled = scaledMetrics(seed, metrics);
  const itemFailures = checkItemParsing(metrics, gear.items);
  const uniqueFailures = (spec.uniques ?? []).flatMap((unique) => {
    const reported = (metrics.items ?? []).find((item) => item.slot === unique.slot);
    if (!reported) return [`${unique.slot}: PoB did not load ${unique.name}`];
    if (reported.parsed === 0) return [`${unique.slot}: PoB parsed no mods from ${unique.name}`];
    return [];
  });
  const failures = [...itemFailures, ...uniqueFailures];
  if ((metrics.manaCost ?? 0) > (metrics.manaUnreserved ?? 0)) {
    failures.push(
      `mana: ${Math.round(metrics.manaUnreserved ?? 0)} unreserved for a ${Math.round(metrics.manaCost)} cost`,
    );
  }
  if (failures.length > 0) throw new Error(`${seed.id} ${checkpointId}: ${failures.join('; ')}`);
  return {
    nodes: treeIds(metrics),
    metrics,
    scaled,
    gear,
    bracket,
    groups,
  };
}

async function evaluateCheckpoint({ seed, checkpointId, checkpoint, plan, xmlOut }) {
  const extension = checkpoint.treeExtensionNodeIds ?? [];
  const endpointPlan = extension.length > 0
    ? { ...plan, endgame: [...new Set([...plan.endgame, ...extension])].sort((a, b) => a - b) }
    : plan;
  return evaluateTree({
    seed,
    checkpointId,
    checkpoint,
    plan: endpointPlan,
    nodes: extension.length > 0 ? endpointPlan.endgame : null,
    pruneTo: extension.length > 0 ? undefined : Math.max(1, checkpoint.points - 1),
    xmlOut,
  });
}

async function planEndgame(seed) {
  const planStep = planStepFor(seed);
  const { spec } = buildCheckpointSpec(seed, planStep.id, {
    checkpoint: planStep,
    planOnly: true,
    name: `${seed.id}-endgame-plan`,
  });
  return runOracle(spec);
}

async function verifySeed(seed, attributeExceptions = []) {
  const plan = await planEndgame(seed);
  if (!plan.endgame?.length) {
    throw new Error(`${seed.id}: the planner produced no endgame tree`);
  }
  const finalExtension = measuredCheckpointsFor(seed).at(-1)?.treeExtensionNodeIds ?? [];
  const endpointPlan = finalExtension.length > 0
    ? { ...plan, endgame: [...new Set([...plan.endgame, ...finalExtension])].sort((a, b) => a - b) }
    : plan;
  const report = {};
  const checkpointTrees = {};
  const stepXmls = {};
  const unmetGems = new Set();

  for (const checkpoint of measuredCheckpointsFor(seed)) {
    const id = checkpoint.id;
    const xmlPath = resolve(scratchDir, `${seed.id}-${id}.xml`);
    const initial = await evaluateCheckpoint({
      seed,
      checkpointId: id,
      checkpoint,
      plan,
      xmlOut: xmlPath,
    });
    stepXmls[id] = readFileSync(xmlPath, 'utf8');
    const { metrics, scaled, gear, bracket, groups } = initial;
    // The game refuses a gem the character cannot equip; PoB does not. Fail the
    // checkpoint unless every shortfall is a recorded legacy exception.
    const shortfalls = checkAttributeRequirements(metrics);
    for (const shortfall of shortfalls) unmetGems.add(shortfall.gem);
    const unmet = shortfalls.filter(
      (shortfall) => !attributeExceptions.includes(shortfall.gem),
    );
    if (unmet.length > 0) {
      throw new Error(
        `${seed.id} ${id}: ${unmet.map(formatAttributeShortfall).join('; ')}`,
      );
    }
    // A requested ascendancy point the planner could not reach is a guide that
    // promises a node the build does not have. Fail rather than publish it.
    if ((metrics.ascendancySkipped ?? []).length > 0) {
      throw new Error(
        `${seed.id} ${id}: ascendancy ${metrics.ascendancySkipped.join(', ')} could not be allocated`,
      );
    }
    checkpointTrees[id] = initial.nodes;
    const entry = makeMeasurement({
      seed,
      checkpoint,
      metrics,
      scaled,
      gear,
      bracket,
      groups,
      unmetAttributes: shortfalls,
    });
    report[id] = entry;
    console.log(
      `${seed.id} ${id}: measured ` +
        `dps=${Math.round(scaled.dps).toLocaleString('en-US')} ` +
        `life=${Math.round(metrics.life)} ehp=${Math.round(metrics.ehp)} ` +
        `hit=${Math.round(metrics.physicalMaxHit)} ` +
        `res=${[metrics.fireResist, metrics.coldResist, metrics.lightningResist]
          .map((value) => Math.round(value))
          .join('/')}` +
        '',
    );
  }
  const stale = attributeExceptions.filter((gem) => !unmetGems.has(gem));
  if (stale.length > 0) {
    throw new Error(
      `${seed.id}: gem attribute exception(s) are no longer short at any checkpoint: ` +
        `${stale.join(', ')}. Remove them from src/builds/config/gem-attribute-exceptions.yaml`,
    );
  }
  const codeStep = codeStepFor(seed);
  if (!stepXmls[codeStep.id]) {
    throw new Error(`${seed.id}: the ${codeStep.id} oracle run wrote no XML`);
  }
  return {
    report,
    tree: {
      endgame: [...endpointPlan.endgame].sort((a, b) => a - b),
      checkpoints: checkpointTrees,
    },
    status: 'verified',
    pob: {
      ref: process.env.POB_REF ?? 'v2.69.0',
      checkpoint: codeStep.id,
    },
    xmls: stepXmls,
  };
}

/**
 * The committed tree geometry, for the step routes. Absent or stale geometry
 * drops the route rather than describing a tree the page is not drawing.
 */
const treeGeometry = (() => {
  try {
    return JSON.parse(readFileSync(resolve(root, 'src/generated/tree-geometry.json'), 'utf8'));
  } catch {
    return null;
  }
})();

const patchFacts = JSON.parse(
  readFileSync(resolve(root, 'src/generated/patch-facts.json'), 'utf8'),
);
const ratingLegacy = readYaml(resolve(seedsDir, 'config/rating-legacy.yaml')).builds ?? {};

// `--build=<id>` proves one seed while iterating on it; CI runs every seed.
const onlyBuild = process.argv
  .find((arg) => arg.startsWith('--build='))
  ?.slice('--build='.length);
const files = readdirSync(seedsDir)
  .filter((name) => name.endsWith('.yaml'))
  .filter((name) => !onlyBuild || name === `${onlyBuild}.yaml`);
if (onlyBuild && files.length === 0) {
  throw new Error(`no seed for --build=${onlyBuild}`);
}

/**
 * Plain-text PoB notes: the introduction plus what changes at each step.
 * Editorial ratings are deliberately absent: a rating-only edit must not change
 * a published PoB code, which would demand a re-verify and a fresh paste.
 */
function buildPobNotes(build) {
  const lines = [];
  lines.push(
    `${build.name} - ${build.season?.name ?? ''} ${build.patch ?? ''}`.trim(),
  );
  lines.push('');
  if (build.guide?.summary) lines.push(build.guide.summary.text);
  for (const id of ['leveling', 'maps', 'bossing']) {
    if (build.guide?.[id]?.text) {
      lines.push('');
      lines.push(`${id[0].toUpperCase()}${id.slice(1)}`);
      lines.push(build.guide[id].text);
    }
  }
  lines.push('');
  lines.push('Pros');
  for (const entry of build.pros ?? []) lines.push(`+ ${entry.text}`);
  lines.push('');
  lines.push('Cons');
  for (const entry of build.cons ?? []) lines.push(`- ${entry.text}`);
  lines.push('');
  lines.push('Step by step');
  const steps = build.steps
    ? build.steps.flatMap((root) => root.sub)
    : Object.entries(build.measurements ?? {}).map(([id, measurement]) => ({
        id,
        level: measurement.level,
        from: measurement.level,
        root: 'maps',
        measure: true,
        main: '',
      }));
  for (const step of steps) {
    const label = pobStepLabel(step);
    lines.push(`${label}: ${step.watch ?? step.main}`);
  }
  return lines.join('\n');
}

// Keep published PoB labels stable when the guide UI changes its presentation.
// The old PoB export format uses a level range for campaign steps and the
// measured level for later steps; it does not include UI milestone labels.
function pobStepLabel(step) {
  return step.root === 'leveling' && step.from < step.level
    ? `Lv ${step.from}–${step.level}`
    : `Lv ${step.level}`;
}

for (const file of files) {
  const rawSeed = readYaml(resolve(seedsDir, file));
  // The identity hash is over the authored seed, before the verifier injects
  // the derived ascendancy display name for PoB.
  const currentSeedHash = seedHashFor(rawSeed, gearProfiles, budgets);
  let fields;
  try {
    fields = compileSeedFields(rawSeed, file);
  } catch (error) {
    throw new Error(error.message);
  }
  const seed = rawSeed;
  seed.ascendancyName = ascendancyName(seed);
  const path = resolve(outDir, `${seed.id}.json`);
  const build = JSON.parse(readFileSync(path, 'utf8'));
  // Re-derive every seed-owned field before measuring or resolving facts, so a
  // mechanics edit cannot leave stale seed data in the detail or index.
  Object.assign(build, fields.output);
  build.ratings = fields.ratings;
  build.seedHash = currentSeedHash;
  if (fields.steps) build.steps = fields.steps;
  else delete build.steps;
  const { report, tree, status, pob, xmls } = await verifySeed(
    seed,
    gemAttributeExceptions.builds?.[seed.id] ?? [],
  );
  // D22: a verification stamp only moves when a measured value moves, so a
  // nightly re-run that proves the same numbers produces no diff and no PR.
  const unchanged = JSON.stringify(build.measurements) === JSON.stringify(report);
  build.measurements = report;
  build.tree = withRoute({
    // The oracle returns the measured tree, not the existing player-facing
    // route. Until a seed opts into the reviewed allocation-delta migration,
    // keep the route already attached to its generated artifact.
    tree: seed.treeAllocationDeltas === true
      ? tree
      : {
          ...tree,
          ...(build.tree?.route ? { route: build.tree.route } : {}),
          ...(build.tree?.allocations ? { allocations: build.tree.allocations } : {}),
          ...(build.tree?.ascendancyAllocations
            ? { ascendancyAllocations: build.tree.ascendancyAllocations }
            : {}),
        },
    measurements: report,
    seed,
    geometry: treeGeometry,
    treeVersion: checkpoints.treeVersion,
  });
  build.patch = patchFacts.patch;
  build.status = status;
  const { guide, errors: guideErrors } = resolveGuide(build, seed.guide, {
    previous: build.guide,
    flagship: seed.flagship !== false,
  });
  if (guideErrors.length > 0) {
    throw new Error(`${seed.id}: guide invalid\n  ${guideErrors.join('\n  ')}`);
  }
  build.guide = guide;
  if (!['signed', 'auto-breadth'].includes(guide.summary.status)) {
    build.status = 'draft';
  }
  const measured = build.steps
    ? build.steps.flatMap((root) => root.sub).filter((step) => step.measure)
    : Object.entries(build.measurements ?? {}).map(([id, measurement]) => ({
        id,
        level: measurement.level,
        from: measurement.level,
        root: 'maps',
        measure: true,
        main: '',
      }));
  const combined = mergePobXml({
    steps: measured
      .filter((step) => xmls[step.id])
      .map((step) => ({
        id: step.id,
        label: pobStepLabel(step).replaceAll('–', '-'),
        xml: xmls[step.id],
      })),
    activeStep: pob.checkpoint,
    notes: buildPobNotes(build),
  });
  // Compression output can differ between zlib builds even when the XML is
  // byte-identical. Keep the committed code when it decodes to the same build,
  // so a nightly run on another zlib version does not churn the code, the
  // pobb.in hash or the .pob asset.
  let code = encodePobCode(combined);
  if (build.pob?.code) {
    try {
      // Reuse the committed payload when its only XML difference is the
      // exact historical editorial Ratings line inside Build Notes. Every other
      // change (metrics, gear, prose, step labels) gets a fresh code with no
      // ratings line, which is how the old embedded numbers retire.
      if (pobPayloadEquivalent(decodePobCode(build.pob.code), combined)) {
        code = build.pob.code;
      }
    } catch {
      // A broken committed code is replaced by the fresh one.
    }
  }
  build.pob = {
    ...pob,
    code,
    codeHash: createHash('sha256').update(code).digest('hex'),
    steps: measured.map((step) => step.id),
  };
  // A one-click pob.cool link needs a URL whose body is the code, not our JSON.
  // This is the same published code the copy button shows; it is not an XML
  // download, and it keeps the reader on the pinned PoB version.
  const publicBuilds = resolve(root, 'public/builds');
  mkdirSync(publicBuilds, { recursive: true });
  writeFileSync(resolve(publicBuilds, `${seed.id}.pob`), build.pob.code);
  build.pipeline = {
    pobRef: process.env.POB_REF ?? 'v2.69.0',
    treeVersion: checkpoints.treeVersion,
    patchHash: patchFacts.patchHash,
    checkedAt:
      unchanged && build.pipeline?.checkedAt
        ? build.pipeline.checkedAt
        : new Date().toISOString(),
  };
  // Re-resolve the rating records against the measurements just written. A
  // measured fact that moved makes a signature stale; publish it as stale and
  // provisional (no Boss killer, no verified claim) so a human can inspect the
  // new numbers and re-sign. The strict authoring compile still rejects it.
  build.ratings = canonicalRatings(seed.ratings);
  const { records, errors } = resolveRatingRecords({
    id: seed.id,
    ratings: build.ratings,
    evidence: seed.ratingEvidence,
    legacyRatings: ratingLegacy[seed.id],
    build,
  });
  if (errors.length > 0) {
    throw new Error(`${seed.id}: rating evidence invalid\n  ${errors.join('\n  ')}`);
  }
  build.ratingEvidence = records;
  build.medal = medalFor(build.ratings);
  build.status = buildPublishStatus({
    guideStatus: build.guide?.summary?.status,
    records: build.ratingEvidence,
  });
  // A compile before the first verify leaves a waiting-for-pob marker; once
  // the measurements are current, clear it instead of writing a stale badge.
  applyBuildStaleness([build], patchFacts);
  writeFileSync(path, `${JSON.stringify(build, null, 2)}\n`);
  console.log(`${seed.id}: ${build.status}`);
}

// The detail files changed: refresh the catalogue index from them so a
// re-verify cannot leave a stale ratingSummary, medal or Boss-killer chip. The
// pool runs this once after all children (`--no-index` on each child).
if (!process.argv.includes('--no-index')) {
  const index = writeCatalogueIndex(outDir);
  console.log(`index: ${index.builds.length} builds (version ${index.version})`);
}
