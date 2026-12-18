#!/usr/bin/env node
/**
 * Structural verifier for committed PoE 1 JSON guides.
 *
 * Mirrors the PoE 2 verifier: point and lab budgets, step order and triggers,
 * gem availability, changelog uniqueness, gear-slot checks, tree connectivity,
 * guide facts and duplicate-build checks. Numerical verification is the
 * optional PoB 1 round-trip in check-pob1.mjs.
 *
 * Usage:
 *   node --experimental-strip-types scripts/builds-poe1/verify.mjs
 *   node --experimental-strip-types scripts/builds-poe1/verify.mjs --guide src/builds-poe1/<id>.json
 */
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { checkGameplay } from '../gameplay-checks.mjs';
import { resolveSteps } from '../../src/core/builds/steps.ts';
import {
  GUIDE_SECTIONS,
  resolveProse,
  validateFacts,
  validateProseDigits,
} from '../../src/core/builds/guide.ts';
import {
  verifyChangelog,
  verifyGearItems,
  verifyNoEmbeddedPob,
  verifyStepStructure,
} from '../builds/shared-verify.mjs';
import { readSeedSource, seedFiles, seedsDir } from './seeds.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PRESETS = resolve(ROOT, 'src/presets/poe1');
const QUEST_REWARDS = resolve(PRESETS, 'quest-rewards.yaml');
const ASCENDANCIES = resolve(PRESETS, 'ascendancies.yaml');
const LEAGUE = resolve(PRESETS, 'league.yaml');
const BUDGETS = resolve(PRESETS, 'gear/budgets.yaml');
const GEM_LEVELS = resolve(ROOT, 'src/generated/poe1/gem-levels.json');

/**
 * Quest point books grouped by the act they are actually earned in, derived
 * from `src/presets/poe1/quest-rewards.yaml`. An End to Hunger grants two
 * points, Web of Secrets grants none, and The Way Forward is earned after
 * reaching Act 2 even though the export labels it Act 1.
 */
const QUEST_BOOK_EXCEPTIONS = {
  'An End to Hunger': { points: 2 },
  'Web of Secrets': { points: 0 },
  'The Way Forward': { act: 2 },
};
/** Act -> the level PoB 1 uses for that act (`src/Modules/Build.lua`). */
const QUEST_ACT_LEVELS = {
  1: 12,
  2: 22,
  3: 32,
  4: 40,
  5: 44,
  6: 50,
  7: 54,
  8: 60,
  9: 64,
  10: 67,
};
const BANDIT_POINT_LEVEL = 22;
/** Last Act 10 area level; a maps step cannot start before it. */
const ACT_10_LEVEL = 68;
/** A step that has cleared this many labs must have reached the lab's level. */
const LAB_LEVEL_GATES = { 1: 33, 2: 55, 3: 68, 4: 75 };

const gemLevels = JSON.parse(readFileSync(GEM_LEVELS, 'utf8')).gems;
const budgets = parse(readFileSync(BUDGETS, 'utf8'));
const league = parse(readFileSync(LEAGUE, 'utf8'));

/** Cumulative quest points by level from per-act award totals. */
export function questPointLevels(pointsByAct, actLevels = QUEST_ACT_LEVELS) {
  const acts = Object.keys(actLevels).map(Number).sort((a, b) => a - b);
  const table = [];
  let cumulative = 0;
  let previousLevel = 0;
  for (const act of acts) {
    const level = actLevels[act];
    if (level > previousLevel + 1) table.push({ maxLevel: level - 1, points: cumulative });
    cumulative += pointsByAct[act] ?? 0;
    previousLevel = level;
  }
  table.push({ maxLevel: 100, points: cumulative });
  return table;
}

let questPointTable;
export function loadQuestPointLevels(file = QUEST_REWARDS) {
  if (file === QUEST_REWARDS && questPointTable) return questPointTable;
  const questRewards = parse(readFileSync(file, 'utf8'));
  const pointsByAct = {};
  for (const quest of questRewards.quests ?? []) {
    const book = (quest.rewards ?? []).find((reward) =>
      String(reward.item ?? '').startsWith('Book of Skill'),
    );
    if (!book) continue;
    const exception = QUEST_BOOK_EXCEPTIONS[quest.name] ?? {};
    if (exception.points === 0) continue;
    const act = exception.act ?? quest.act;
    pointsByAct[act] = (pointsByAct[act] ?? 0) + (exception.points ?? 1);
  }
  const table = questPointLevels(pointsByAct, QUEST_ACT_LEVELS);
  if (file === QUEST_REWARDS) questPointTable = table;
  return table;
}

export function questPoints(level, table = loadQuestPointLevels()) {
  for (const band of table) {
    if (level <= band.maxLevel) return band.points;
  }
  return table.at(-1).points;
}

/** Steps grouped by root (`{ id, sub: [...] }`) or compiled flat list. */
export function flattenSteps(build) {
  const groups = Array.isArray(build.steps)
    ? build.steps.map((group) => ({ name: group?.id, sub: group?.sub }))
    : ['leveling', 'maps', 'endgame'].map((name) => ({
        name,
        sub: build.steps?.[name]?.sub,
      }));
  const steps = [];
  for (const group of groups) {
    if (!Array.isArray(group.sub)) continue;
    for (const step of group.sub) steps.push({ root: group.name, ...step });
  }
  return steps;
}

/**
 * A guide may not spend more passive points than its level and quests pay for,
 * and its labs may not run ahead of the level that unlocks them.
 */
export function pointAndLabErrors(build, ascendancies, { quiet = false } = {}) {
  const errors = [];
  const steps = flattenSteps(build);
  const gameplay = checkGameplay(steps, { label: build.id });
  errors.push(...gameplay.errors);
  if (!quiet) {
    for (const warning of gameplay.warnings) console.warn(warning);
  }
  const hasBanditPoint = build.bandit === 'kill-all';

  for (const step of steps) {
    if (typeof step.points === 'number') {
      const banditBonus = hasBanditPoint && step.level >= BANDIT_POINT_LEVEL ? 1 : 0;
      const budget = step.level - 1 + questPoints(step.level) + banditBonus;
      if (step.points > budget) {
        errors.push(
          `step "${step.id}" at level ${step.level} spends ${step.points} points; budget is ${budget}`,
        );
      }
    }
    if (step.root === 'maps' && step.level < ACT_10_LEVEL) {
      errors.push(
        `step "${step.id}" is under maps at level ${step.level}; maps starts after Act 10 at level ${ACT_10_LEVEL}`,
      );
    }
    const snapshot = build.measurements?.[step.id];
    if (snapshot) {
      const ids = snapshot.ascendancyNodeIds;
      if (!Array.isArray(ids) || ids.length !== 2 * (step.labs ?? 0)
          || new Set(ids).size !== ids.length
          || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
        errors.push(`step "${step.id}" requires exactly ${2 * (step.labs ?? 0)} distinct numeric ascendancy nodes in its snapshot`);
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

function connectedTree(tree, label) {
  const nodes = Array.isArray(tree?.nodes) ? tree.nodes : [];
  if (nodes.length < 2) return [];
  const ids = new Set(nodes.map((node) => node.id));
  const edges = Array.isArray(tree?.edges) ? tree.edges : [];
  const adjacency = new Map([...ids].map((id) => [id, []]));
  for (const [a, b] of edges) {
    if (!adjacency.has(a) || !adjacency.has(b)) continue;
    adjacency.get(a).push(b);
    adjacency.get(b).push(a);
  }
  const start = nodes[0].id;
  const seen = new Set([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    for (const next of adjacency.get(queue[head])) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size === ids.size ? [] : [`${label}: measurement tree is not connected (${seen.size}/${ids.size} nodes reached)`];
}

function verifyGuide(build, label, ascendancies) {
  const errors = [];
  const warnings = [];

  if (build.game !== 'poe1') errors.push(`${label}: game must be "poe1"`);
  errors.push(...verifyChangelog(build, label));

  const season = league.seasons?.[build.season];
  if (typeof build.season !== 'string' || !season) {
    errors.push(`${label}: unknown season "${String(build.season)}"`);
  }
  if (!Array.isArray(build.changelog) || build.changelog.length === 0) {
    errors.push(`${label}: changelog must have at least one entry`);
  } else {
    let previous = 0;
    for (const entry of build.changelog) {
      if (!league.seasons?.[entry.season]) {
        errors.push(`${label}: changelog names unknown season "${entry.season}"`);
      }
      const at = Date.parse(`${entry.date}T00:00:00Z`);
      if (!Number.isFinite(at)) errors.push(`${label}: changelog date "${entry.date}" is invalid`);
      else if (at < previous) errors.push(`${label}: changelog entries must be oldest first`);
      previous = at;
    }
    const newest = build.changelog.at(-1);
    if (newest && newest.season !== build.season) {
      errors.push(`${label}: season "${build.season}" does not match the newest changelog entry "${newest.season}"`);
    }
  }

  const structure = verifyStepStructure(build, label, {
    requireLabel: false,
    phaseError: (root, level) => root === 'maps' && level < ACT_10_LEVEL
      ? `is under maps at level ${level}; maps starts after Act 10 at level ${ACT_10_LEVEL}`
      : null,
  });
  errors.push(...structure.errors);
  warnings.push(...structure.warnings);
  const stepIds = structure.stepIds;

  errors.push(...pointAndLabErrors(build, ascendancies, { quiet: true }));
  const resolved = resolveSteps(build.steps, {
    requiredLevel: (name) => gemLevels[name]?.levels?.[1],
    knownBudgets: Object.keys(budgets),
    requireCheckpoint: true,
  });
  errors.push(...resolved.errors);

  for (const sectionId of GUIDE_SECTIONS) {
    const section = build.guide?.[sectionId];
    if (!section) {
      errors.push(`${label}: guide.${sectionId}: missing section`);
      continue;
    }
    errors.push(...validateProseDigits(section.text ?? '').map((error) => `${label}: guide.${sectionId}: ${error}`));
    errors.push(...validateFacts(build, section.facts ?? []).map((error) => `${label}: guide.${sectionId}: ${error}`));
    errors.push(...resolveProse(section.text ?? '', build).errors.map((error) => `${label}: guide.${sectionId}: ${error}`));
  }
  const prose = Object.values(build.guide ?? {}).map((section) => section?.text ?? '').join(' ');
  if (!/https?:\/\//.test(prose)) warnings.push(`${label}: no source URL recorded in the guide prose`);

  for (const [checkpoint, measurement] of Object.entries(build.measurements ?? {})) {
    if (!stepIds.has(checkpoint)) errors.push(`${label}: measurement "${checkpoint}" has no matching step`);
    if (!measurement || typeof measurement !== 'object') continue;
    if (measurement.gear !== undefined) {
      errors.push(`${label}: measurement "${checkpoint}" must keep gear at the top-level gear map`);
    }
    errors.push(...connectedTree(measurement.tree, `${label}:${checkpoint}`));
  }
  for (const [checkpoint, gear] of Object.entries(build.gear ?? {})) {
    if (!stepIds.has(checkpoint)) errors.push(`${label}: gear checkpoint "${checkpoint}" has no matching step`);
    const checked = verifyGearItems(checkpoint, gear, label);
    errors.push(...checked.errors);
    warnings.push(...checked.warnings);
  }
  for (const checkpoint of Object.keys(build.tree?.checkpoints ?? {})) {
    if (!stepIds.has(checkpoint)) errors.push(`${label}: tree checkpoint "${checkpoint}" has no matching step`);
  }

  errors.push(...verifyNoEmbeddedPob(build, label, 'PoB1'));
  return { errors, warnings };
}

function parseArgs(args) {
  const result = { guide: null };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--guide') {
      result.guide = args[index + 1];
      index += 1;
    } else if (arg.startsWith('--guide=')) {
      result.guide = arg.slice('--guide='.length);
    } else {
      throw new Error(`unknown argument "${arg}"`);
    }
  }
  return result;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const ascendancies = parse(readFileSync(ASCENDANCIES, 'utf8')).ascendancies ?? {};
  const files = args.guide
    ? [relative(seedsDir, resolve(args.guide))]
    : seedFiles();
  let failed = false;
  const ids = new Set();
  const pairs = new Map();

  for (const file of files) {
    const build = readSeedSource(resolve(seedsDir, file));
    const label = `src/builds-poe1/${file}`;
    const errors = [];
    if (!file.endsWith('.json')) errors.push(`${label}: expected a .json source file`);
    if (`${build.id}.json` !== file) {
      errors.push(`${label}: id "${build.id}" must match the file name`);
    }
    if (ids.has(build.id)) errors.push(`${label}: duplicate id "${build.id}"`);
    ids.add(build.id);

    const pair = `${String(build.mainSkill ?? '').toLowerCase()}|${build.ascendancyId}|${build.meta ? 'meta' : 'ssf'}`;
    if (pairs.has(pair)) {
      errors.push(`${label}: ${build.mainSkill} / ${build.ascendancyId} is already ${pairs.get(pair)} (D26)`);
    }
    pairs.set(pair, build.id);

    const verified = verifyGuide(build, label, ascendancies);
    errors.push(...verified.errors);
    if (errors.length > 0) {
      failed = true;
      for (const error of errors) console.error(error);
    } else {
      console.log(`${label}: verified`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
