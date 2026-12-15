#!/usr/bin/env node
/**
 * Structural verifier for authored PoE 2 guides.
 *
 * This is not a Path of Building measurement. It checks the mechanics a guide
 * can get wrong without a calculator: missing nodes, disconnected checkpoints,
 * illegal refunds, ascendancy mix-ups, duplicate gear slots, oversized gem
 * links and step/checkpoint drift. Numerical verification is a separate,
 * optional PoB 2 headless step.
 *
 * Usage:
 *   node --experimental-strip-types scripts/builds-poe2/verify.mjs
 *   node --experimental-strip-types scripts/builds-poe2/verify.mjs --guide src/builds-poe2/<id>.json
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { checkGameplay } from '../gameplay-checks.mjs';
import { treeAllocationDelta } from '../../src/core/builds/tree-route.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const GEOMETRY = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const QUEST_REWARDS = resolve(ROOT, 'src/presets/poe2/quest-rewards.yaml');
/** Act -> the level PoB 2 uses for that act's quest rewards (Interlude = 5). */
const QUEST_ACT_LEVELS = { 1: 12, 2: 28, 3: 44, 4: 51, 5: 64 };
/** In PoE 2 1.0 every weapon-set award also carries two normal points. */
const WEAPON_SET_POINTS = 'Weapon Set Passive Skill Points';
/** Ascendancy labs unlock two points at each trial, gated by character level. */
const ASCENDANCY_TRIAL_GATES = [
  { count: 2, level: 22 },
  { count: 4, level: 40 },
  { count: 6, level: 60 },
  { count: 8, level: 75 },
];

/** Last Act 4 area level; the Interlude is optional, so a legal maps step starts at 52. */
const CAMPAIGN_END_LEVEL = 52;
const KNOWN_SLOTS = new Set([
  'Weapon 1',
  'Weapon 2',
  'Weapon 1 Swap',
  'Weapon 2 Swap',
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Belt',
  'Amulet',
  'Ring 1',
  'Ring 2',
]);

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

function allGuides() {
  return readdirSync(BUILDS)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => resolve(BUILDS, name));
}

function flattenSteps(steps) {
  const roots = ['leveling', 'maps', 'endgame'];
  const out = [];
  if (Array.isArray(steps)) {
    for (const step of steps) out.push({ root: 'legacy', ...step });
    return out;
  }
  for (const root of roots) {
    const subs = steps?.[root]?.sub;
    if (!Array.isArray(subs)) continue;
    for (const step of subs) out.push({ root, ...step });
  }
  return out;
}

/**
 * Cumulative quest points by level from per-act award totals. Each band runs
 * from its act's level to the level before the next act.
 */
export function buildQuestPointLevels(pointsByAct, actLevels = QUEST_ACT_LEVELS) {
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

let questPointLevels;
/**
 * The committed quest-reward data, read once. Every weapon-set award carries
 * two normal passive points in PoE 2 1.0.
 */
export function loadQuestPointLevels(file = QUEST_REWARDS) {
  if (file === QUEST_REWARDS && questPointLevels) return questPointLevels;
  const data = parseYaml(readFileSync(file, 'utf8'));
  const pointsByAct = {};
  for (const reward of data.campaignRewards ?? []) {
    if (!String(reward.reward ?? '').includes(WEAPON_SET_POINTS)) continue;
    pointsByAct[reward.act] = (pointsByAct[reward.act] ?? 0) + 2;
  }
  const table = buildQuestPointLevels(pointsByAct, QUEST_ACT_LEVELS);
  if (file === QUEST_REWARDS) questPointLevels = table;
  return table;
}

/** Quest passive points alone; add level - 1 for the total passive budget. */
export function pointBudget(level, table = loadQuestPointLevels()) {
  for (const band of table) {
    if (level <= band.maxLevel) return band.points;
  }
  return table.at(-1).points;
}

/** One point per level from 2 to 100 plus the quest points earned by then. */
export function passivePointBudget(level, table = loadQuestPointLevels()) {
  return level - 1 + pointBudget(level, table);
}

/** A checkpoint may never hold more nodes than the level has paid for. */
export function verifyPointBudget(guide, label = 'guide', table = loadQuestPointLevels()) {
  const errors = [];
  const stepById = new Map(flattenSteps(guide.steps).map((step) => [step.id, step]));
  for (const [stepId, nodeIds] of Object.entries(guide.tree?.checkpoints ?? {})) {
    if (!Array.isArray(nodeIds)) continue;
    const level = stepById.get(stepId)?.level;
    if (!Number.isInteger(level)) continue;
    const budget = passivePointBudget(level, table);
    if (nodeIds.length > budget) {
      errors.push(
        `${label}: step "${stepId}" at level ${level} has ${nodeIds.length} passive nodes; budget is ${budget}`,
      );
    }
  }
  return errors;
}

/** A maps step cannot start until the campaign has ended. */
export function phaseError(root, level) {
  if (root === 'maps' && level < CAMPAIGN_END_LEVEL) {
    return `is under maps at level ${level}; maps starts at level ${CAMPAIGN_END_LEVEL} after the campaign`;
  }
  return null;
}

/**
 * A level-1 character has no passive points, so an empty checkpoint is honest
 * there; every later step must allocate at least one node.
 */
export function emptyCheckpointError(label, stepId, level) {
  if (level === 1) return null;
  return `${label}: checkpoint "${stepId}" is empty`;
}

/**
 * The authored award ids use lowercase hyphenated node names. Same rule as
 * `src/ui/poe2/poe2-tree-geometry.ts`, duplicated here so the Node verifier does
 * not import the browser bundle.
 */
export function ascendancySlug(name) {
  return String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The ascendancy graph uses topology edges; the display edges are not enough. */
export function topologyAdjacency(geometry) {
  const adjacency = new Map();
  const addEdge = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  };
  for (const [a, b] of geometry.topologyEdges ?? []) addEdge(Number(a), Number(b));
  return adjacency;
}

/**
 * The ascendancy's own start node. The official export flags it and gives it
 * its own name, so the name match is only a fallback for older geometry.
 */
function ascendancyStart(geometry, ascendancy) {
  for (const node of geometry.nodes ?? []) {
    if (node.ascendancyName !== ascendancy) continue;
    if (node.ascendancyStart === true || node.name === ascendancy) return Number(node.id);
  }
  return null;
}

/** True when every id is reachable from the start through the allowed ids. */
function reachableFrom(adjacency, start, ids) {
  const allowed = new Set(ids);
  const seen = new Set([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    for (const next of adjacency.get(queue[head]) ?? []) {
      if (!allowed.has(next) || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return ids.filter((id) => !seen.has(id));
}

/**
 * Ascendancy points are awarded two at a time by the trials, up to eight at any
 * one step. Allocations may leave points unspent or select small nodes. A respec may replace points
 * between steps; only the per-step cap applies, never a cap on the nodes used
 * across the whole guide. The order list is the chosen notables, not a second
 * copy of the allocation, so it is not required to hold eight slugs.
 */
export function verifyAscendancy(guide, geometry, label = 'guide') {
  const errors = [];
  const nodesById = new Map((geometry.nodes ?? []).map((node) => [Number(node.id), node]));
  const stepById = new Map(flattenSteps(guide.steps).map((step) => [step.id, step]));
  const start = ascendancyStart(geometry, guide.ascendancy);
  const adjacency = topologyAdjacency(geometry);
  const allocated = guide.tree?.ascendancyAllocations ?? {};
  const entries = [];
  // Every node the guide allocates at any step, including points it later
  // respecs out. An authored order notable only has to appear here once.
  const allocatedIds = new Set();
  for (const nodeIds of Object.values(allocated)) {
    if (!Array.isArray(nodeIds)) continue;
    for (const id of nodeIds) allocatedIds.add(Number(id));
  }

  for (const [stepId, nodeIds] of Object.entries(allocated)) {
    const step = stepById.get(stepId);
    if (!step) {
      errors.push(`${label}: ascendancy allocation "${stepId}" has no matching step`);
      continue;
    }
    if (!Array.isArray(nodeIds)) {
      errors.push(`${label}: ascendancy allocation "${stepId}" is not an array`);
      continue;
    }
    entries.push({ stepId, level: step.level, nodeIds: nodeIds.map(Number) });
  }

  if (entries.length === 0) {
    errors.push(`${label}: no ascendancy allocations`);
    return errors;
  }

  entries.sort((a, b) => a.level - b.level);
  for (const entry of entries) {
    const ids = entry.nodeIds;
    if (ids.some((id) => !Number.isInteger(id))) {
      errors.push(`${label}: ascendancy allocation "${entry.stepId}" has a non-numeric node id`);
      continue;
    }
    if (new Set(ids).size !== ids.length) {
      errors.push(`${label}: ascendancy allocation "${entry.stepId}" repeats a node`);
    }
    for (const id of ids) {
      const node = nodesById.get(id);
      if (!node) {
        errors.push(`${label}: ascendancy allocation "${entry.stepId}" has unknown node ${id}`);
      } else if (node.ascendancyName !== guide.ascendancy) {
        errors.push(
          `${label}: ascendancy allocation "${entry.stepId}" contains non-${guide.ascendancy} node ${id}`,
        );
      }
    }

    const current = new Set(ids);
    const count = current.size;
    if (count > 8) {
      errors.push(
        `${label}: ascendancy allocation "${entry.stepId}" awards ${count} points; maximum is 8`,
      );
    }

    if (start === null) {
      errors.push(`${label}: unknown ascendancy "${guide.ascendancy ?? ''}" start in the pinned tree`);
    } else {
      const unreachable = reachableFrom(adjacency, start, [...current]);
      if (unreachable.length > 0) {
        errors.push(
          `${label}: ascendancy allocation "${entry.stepId}" has node(s) ${unreachable.join(', ')} not connected to the ${guide.ascendancy} start`,
        );
      }
    }

  }

  // Each gate applies to the first step spending any points from that award; a later respec
  // and re-add does not re-trigger it.
  for (const gate of ASCENDANCY_TRIAL_GATES) {
    const first = entries.find((entry) => new Set(entry.nodeIds).size > gate.count - 2);
    if (first && first.level < gate.level) {
      errors.push(
        `${label}: ascendancy allocation "${first.stepId}" first reaches ${gate.count} points at level ${first.level}; ${gate.count} points need level ${gate.level}`,
      );
    }
  }

  const ascendancyNodes = new Map();
  for (const node of geometry.nodes ?? []) {
    if (node.ascendancyName === guide.ascendancy) ascendancyNodes.set(ascendancySlug(node.name), node);
  }
  for (const raw of guide.ascendancyOrder ?? []) {
    const slug = typeof raw === 'string' ? raw : raw?.node;
    if (!slug) {
      errors.push(`${label}: ascendancy order entry has no node slug`);
      continue;
    }
    const node = ascendancyNodes.get(slug);
    if (!node) {
      errors.push(`${label}: ascendancy order node "${slug}" is not a ${guide.ascendancy} node`);
    } else {
      if (!allocatedIds.has(Number(node.id))) {
        errors.push(`${label}: ascendancy order node "${slug}" is never allocated`);
      }
    }
  }

  return errors;
}

function loadGeometry() {
  const geometry = JSON.parse(readFileSync(GEOMETRY, 'utf8'));
  const nodeById = new Map();
  for (const node of geometry.nodes ?? []) nodeById.set(Number(node.id), node);
  const adjacency = new Map();
  const addEdge = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  };
  for (const [a, b] of geometry.edges ?? []) addEdge(Number(a), Number(b));
  for (const node of geometry.nodes ?? []) {
    for (const connected of node.connections ?? []) addEdge(Number(node.id), Number(connected));
  }
  const classStart = (className) => {
    for (const node of geometry.nodes ?? []) {
      if ((node.classesStart ?? []).includes(className)) return Number(node.id);
    }
    return null;
  };
  // The centre start node is implicit in the authored checkpoints. Add the
  // virtual edge to the first small passive so ordered allocations can be
  // checked without changing the guide's data.
  const withStartEdge = (start) => {
    if (start === null) return;
    const first = geometry.nodes.find((node) => (node.connections ?? []).includes(String(start)));
    if (first) addEdge(start, Number(first.id));
  };
  return { geometry, nodeById, adjacency, classStart, withStartEdge };
}

function connectedIds(adjacency, ids) {
  if (ids.size < 2) return true;
  const first = ids.values().next().value;
  const seen = new Set([first]);
  const queue = [first];
  for (let head = 0; head < queue.length; head += 1) {
    for (const next of adjacency.get(queue[head]) ?? []) {
      if (!ids.has(next) || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen.size === ids.size;
}

function edgesFromAdjacency(adjacency) {
  const seen = new Set();
  const edges = [];
  for (const [a, neighbours] of adjacency) {
    for (const b of neighbours) {
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([a, b]);
    }
  }
  return edges;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const guides = args.guide ? [resolve(ROOT, args.guide)] : allGuides();
  let failed = false;
  for (const guidePath of guides) {
    if (!verifyGuide(guidePath)) failed = true;
  }
  process.exitCode = failed ? 1 : 0;
}

/** One update per date and season, with separate seasons allowed on the same date. */
export function verifyChangelog(guide, label = 'guide') {
  const errors = [];
  const firstByKey = new Map();
  for (const [index, entry] of (guide.changelog ?? []).entries()) {
    const key = JSON.stringify([entry.date, entry.season]);
    if (firstByKey.has(key)) {
      errors.push(
        `${label}: duplicate changelog date/season ${entry.date} / ${entry.season} (entries ${firstByKey.get(key) + 1} and ${index + 1}); consolidate into one entry`,
      );
    } else {
      firstByKey.set(key, index);
    }
  }
  return errors;
}

function verifyGuide(guidePath) {
  const guide = JSON.parse(readFileSync(guidePath, 'utf8'));
  const helpers = loadGeometry();
  const { nodeById, adjacency } = helpers;
  const start = helpers.classStart(guide.className ?? '');
  helpers.withStartEdge(start);
  const edges = edgesFromAdjacency(adjacency);
  const errors = [];
  const warnings = [];
  const infos = [];
  const idLabel = relative(ROOT, guidePath);
  errors.push(...verifyChangelog(guide, idLabel));

  if (guide.game !== 'poe2') errors.push(`${idLabel}: game must be "poe2"`);
  if (start === null) {
    errors.push(`${idLabel}: unknown class "${guide.className ?? ''}" for the pinned tree`);
  }

  const steps = flattenSteps(guide.steps);
  if (steps.length === 0) errors.push(`${idLabel}: no steps found`);

  const stepIds = new Set();
  let previousLevel = 0;
  for (const step of steps) {
    if (!step.id) {
      errors.push(`${idLabel}: step without id (level ${step.level ?? '?'})`);
      continue;
    }
    if (stepIds.has(step.id)) errors.push(`${idLabel}: duplicate step id "${step.id}"`);
    stepIds.add(step.id);
    if (!Number.isInteger(step.level) || step.level < 1 || step.level > 100) {
      errors.push(`${idLabel}: step "${step.id}" has invalid level ${step.level}`);
    }
    if (step.level < previousLevel) {
      warnings.push(`${idLabel}: step "${step.id}" goes backwards from level ${previousLevel} to ${step.level}`);
    }
    previousLevel = step.level;
    const phase = phaseError(step.root, step.level);
    if (phase) errors.push(`${idLabel}: step "${step.id}" ${phase}`);
    if (!step.label) warnings.push(`${idLabel}: step "${step.id}" has no label`);
    if (!Array.isArray(step.gems) || step.gems.length === 0) {
      errors.push(`${idLabel}: step "${step.id}" has no gem groups`);
    } else {
      for (const group of step.gems) {
        const sets = group?.weaponSets;
        if (sets !== undefined && (!Array.isArray(sets) || sets.length === 0
          || sets.some((set) => set !== 1 && set !== 2) || new Set(sets).size !== sets.length)) {
          errors.push(`${idLabel}: step "${step.id}" gem group "${group.slot}" has invalid weaponSets (expected [1], [2], or [1, 2])`);
        }
        const gems = group?.gems;
        if (!Array.isArray(gems) || gems.length === 0) {
          errors.push(`${idLabel}: step "${step.id}" has an empty gem group`);
          continue;
        }
        if (gems.length > 6) {
          errors.push(`${idLabel}: step "${step.id}" gem group "${group.slot}" has ${gems.length} gems (max 6)`);
        }
        const names = gems.map((gem) => (typeof gem === 'string' ? gem : gem?.name)).filter(Boolean);
        if (new Set(names).size !== names.length) {
          errors.push(`${idLabel}: step "${step.id}" gem group "${group.slot}" repeats a gem`);
        }
        if (names.length !== gems.length) {
          warnings.push(`${idLabel}: step "${step.id}" gem group "${group.slot}" has an unreadable gem entry`);
        }
      }
    }
  }

  const checkpoints = guide.tree?.checkpoints ?? {};
  const gameplay = checkGameplay(steps, { gemData: JSON.parse(readFileSync(resolve(ROOT, "src/generated/poe2/gems.json"), "utf8")), checkpoints, label: idLabel });
  errors.push(...gameplay.errors);
  warnings.push(...gameplay.warnings);
  for (const [stepId, nodeIds] of Object.entries(checkpoints)) {
    if (!stepIds.has(stepId)) errors.push(`${idLabel}: checkpoint "${stepId}" has no matching step`);
    if (!Array.isArray(nodeIds)) {
      errors.push(`${idLabel}: checkpoint "${stepId}" is not an array`);
      continue;
    }
    if (nodeIds.length === 0) {
      const error = emptyCheckpointError(
        idLabel,
        stepId,
        stepLevel(checkpoints, steps, stepId),
      );
      if (error) errors.push(error);
      continue;
    }
    const numeric = nodeIds.map(Number);
    if (numeric.some((id) => !Number.isInteger(id))) {
      errors.push(`${idLabel}: checkpoint "${stepId}" has a non-numeric node id`);
      continue;
    }
    if (new Set(numeric).size !== numeric.length) {
      errors.push(`${idLabel}: checkpoint "${stepId}" repeats a node`);
    }
    const missing = numeric.filter((id) => !nodeById.has(id));
    if (missing.length > 0) {
      errors.push(`${idLabel}: checkpoint "${stepId}" has unknown node ids ${missing.join(', ')}`);
    }
    const ascendancy = numeric.filter((id) => nodeById.get(id)?.ascendancyName);
    if (ascendancy.length > 0) {
      errors.push(`${idLabel}: checkpoint "${stepId}" contains ascendancy nodes ${ascendancy.join(', ')}`);
    }
    if (!connectedIds(adjacency, new Set(numeric))) {
      errors.push(`${idLabel}: checkpoint "${stepId}" is not connected`);
    }
    if (start !== null && !numeric.includes(start)) {
      const touchesStart = numeric.some((id) => (adjacency.get(id) ?? new Set()).has(start));
      if (!touchesStart) {
        errors.push(`${idLabel}: checkpoint "${stepId}" does not touch the ${guide.className} start`);
      }
    }
  }

  const attributeOverrides = guide.tree?.attributeOverrides ?? {};
  for (const [stepId, choices] of Object.entries(attributeOverrides)) {
    if (!checkpoints[stepId]) {
      errors.push(`${idLabel}: attributeOverrides "${stepId}" has no matching tree checkpoint`);
      continue;
    }
    const allocated = new Set((checkpoints[stepId] ?? []).map(Number));
    const claimed = new Set();
    for (const key of ['strength', 'dexterity', 'intelligence']) {
      const ids = Array.isArray(choices?.[key]) ? choices[key] : [];
      for (const raw of ids) {
        const id = Number(raw);
        if (!Number.isInteger(id) || !allocated.has(id)) {
          errors.push(`${idLabel}: attributeOverrides "${stepId}" ${key} node ${raw} is not in the checkpoint`);
          continue;
        }
        if (nodeById.get(id)?.name !== 'Attribute') {
          errors.push(`${idLabel}: attributeOverrides "${stepId}" ${key} node ${id} is not an Attribute choice node`);
        }
        if (claimed.has(id)) {
          errors.push(`${idLabel}: attributeOverrides "${stepId}" assigns node ${id} to more than one attribute`);
        }
        claimed.add(id);
      }
    }
    const allocatedAttributes = [...allocated].filter((id) => nodeById.get(id)?.name === 'Attribute');
    const unassigned = allocatedAttributes.filter((id) => !claimed.has(id));
    if (unassigned.length > 0 && Object.values(choices ?? {}).some((ids) => Array.isArray(ids) && ids.length > 0)) {
      warnings.push(`${idLabel}: attributeOverrides "${stepId}" leaves Attribute nodes unassigned: ${unassigned.join(', ')}`);
    }
  }

  if (start !== null && Object.keys(checkpoints).length > 0) {
    const ordered = Object.entries(checkpoints).sort(
      (a, b) => stepLevel(checkpoints, steps, a[0]) - stepLevel(checkpoints, steps, b[0]),
    );
    let previous = [start];
    for (const [stepId, nodeIds] of ordered) {
      const current = [start, ...nodeIds.map(Number)];
      try {
        treeAllocationDelta({ edges, previous, current, start });
      } catch (error) {
        errors.push(`${idLabel}: checkpoint "${stepId}" has an illegal tree change: ${error.message}`);
      }
      }
  }

  errors.push(...verifyPointBudget(guide, idLabel));
  errors.push(...verifyAscendancy(guide, helpers.geometry, idLabel));

  for (const [checkpoint, items] of Object.entries(guide.gear ?? {})) {
    if (!checkpoints[checkpoint]) warnings.push(`${idLabel}: gear checkpoint "${checkpoint}" has no tree checkpoint`);
    if (!Array.isArray(items)) {
      errors.push(`${idLabel}: gear checkpoint "${checkpoint}" is not an array`);
      continue;
    }
    const seenSlots = new Set();
    for (const item of items) {
      if (!item?.slot) {
        errors.push(`${idLabel}: gear checkpoint "${checkpoint}" has an item without a slot`);
        continue;
      }
      if (seenSlots.has(item.slot)) {
        errors.push(`${idLabel}: gear checkpoint "${checkpoint}" repeats slot "${item.slot}"`);
      }
      seenSlots.add(item.slot);
      if (!KNOWN_SLOTS.has(item.slot)) {
        warnings.push(`${idLabel}: gear checkpoint "${checkpoint}" uses unknown slot "${item.slot}"`);
      }
      if (!item.base) errors.push(`${idLabel}: gear checkpoint "${checkpoint}" slot "${item.slot}" has no base`);
      if (
        ['RARE', 'UNIQUE'].includes(String(item.rarity).toUpperCase()) &&
        (!Array.isArray(item.mods) || item.mods.length === 0)
      ) {
        warnings.push(`${idLabel}: gear checkpoint "${checkpoint}" slot "${item.slot}" is ${item.rarity} without mods`);
      }
    }
  }

  for (const [checkpoint, charms] of Object.entries(guide.charms ?? {})) {
    if (!guide.gear?.[checkpoint]) warnings.push(`${idLabel}: charm checkpoint "${checkpoint}" has no gear`);
    if (!Array.isArray(charms)) errors.push(`${idLabel}: charm checkpoint "${checkpoint}" is not an array`);
  }

  if (Object.hasOwn(guide, 'pob')) errors.push(`${idLabel}: remove embedded PoB block; PoB2 is generated on demand`);

  const prose = Object.values(guide.guide ?? {})
    .map((section) => section?.text ?? '')
    .join(' ');
  if (!/https?:\/\//.test(prose)) {
    warnings.push(`${idLabel}: no source URL recorded in the guide prose`);
  }

  infos.push(`${idLabel}: ${steps.length} steps, ${Object.keys(checkpoints).length} tree checkpoints`);
  infos.push(`${idLabel}: ${Object.keys(guide.gear ?? {}).length} gear checkpoints, ${Object.keys(guide.charms ?? {}).length} charm checkpoints`);

  const lines = [`# PoE 2 guide verification: ${guide.id ?? idLabel}`, ''];
  if (errors.length > 0) {
    lines.push('## Errors', '');
    for (const error of errors) lines.push(`- ${error}`);
    lines.push('');
  }
  if (warnings.length > 0) {
    lines.push('## Warnings', '');
    for (const warning of warnings) lines.push(`- ${warning}`);
    lines.push('');
  }
  if (infos.length > 0) {
    lines.push('## Summary', '');
    for (const info of infos) lines.push(`- ${info}`);
    lines.push('');
  }
  if (errors.length === 0 && warnings.length === 0) lines.push('No structural issues found.', '');
  console.log(lines.join('\n'));
  return errors.length === 0;
}

function stepLevel(checkpoints, steps, stepId) {
  return steps.find((step) => step.id === stepId)?.level ?? 1;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
