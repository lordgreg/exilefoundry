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
import { fileURLToPath } from 'node:url';
import { treeAllocationDelta } from '../../src/core/builds/tree-route.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const GEOMETRY = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
// PoE 2 adds 24 weapon-set points and roughly 24 quest points on top of the
// level budget. This is a generous structural allowance, not a point planner.
const POINT_ALLOWANCE = 50;
const KNOWN_SLOTS = new Set([
  'Weapon 1',
  'Weapon 2',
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
    if (!step.label) warnings.push(`${idLabel}: step "${step.id}" has no label`);
    if (!Array.isArray(step.gems) || step.gems.length === 0) {
      errors.push(`${idLabel}: step "${step.id}" has no gem groups`);
    } else {
      for (const group of step.gems) {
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
  for (const [stepId, nodeIds] of Object.entries(checkpoints)) {
    if (!stepIds.has(stepId)) errors.push(`${idLabel}: checkpoint "${stepId}" has no matching step`);
    if (!Array.isArray(nodeIds) || nodeIds.length === 0) {
      errors.push(`${idLabel}: checkpoint "${stepId}" is empty`);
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
    if (numeric.length > stepLevel(checkpoints, steps, stepId) + POINT_ALLOWANCE) {
      warnings.push(
        `${idLabel}: checkpoint "${stepId}" has ${numeric.length} nodes; check the point budget for level ${stepLevel(checkpoints, steps, stepId)}`,
      );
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
      previous = current;
    }
  }

  const ascendancyAllocations = guide.tree?.ascendancyAllocations ?? {};
  for (const [stepId, nodeIds] of Object.entries(ascendancyAllocations)) {
    if (!stepIds.has(stepId)) errors.push(`${idLabel}: ascendancy allocation "${stepId}" has no matching step`);
    for (const id of nodeIds) {
      const node = nodeById.get(Number(id));
      if (!node) errors.push(`${idLabel}: ascendancy allocation "${stepId}" has unknown node ${id}`);
      else if (node.ascendancyName !== guide.ascendancy) {
        errors.push(
          `${idLabel}: ascendancy allocation "${stepId}" contains non-${guide.ascendancy} node ${id}`,
        );
      }
    }
  }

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

  if (guide.pob) {
    if (!stepIds.has(guide.pob.checkpoint)) {
      errors.push(`${idLabel}: PoB checkpoint "${guide.pob.checkpoint}" has no matching step`);
    }
    if (!guide.pob.code) errors.push(`${idLabel}: PoB block has no code`);
    if (!/^[a-f0-9]{64}$/i.test(guide.pob.codeHash ?? '')) {
      errors.push(`${idLabel}: PoB codeHash is not a 64-character hex digest`);
    }
    if (!Array.isArray(guide.pob.steps) || guide.pob.steps.length !== stepIds.size) {
      errors.push(`${idLabel}: PoB steps must list every authored step`);
    } else {
      for (const id of stepIds) {
        if (!guide.pob.steps.includes(id)) {
          errors.push(`${idLabel}: PoB steps is missing "${id}"`);
        }
      }
    }
  } else {
    errors.push(`${idLabel}: no PoB block; every published PoE 2 guide needs one`);
  }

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

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
