#!/usr/bin/env node
/**
 * Import one raw captured evidence directory into a normal PoE 2 guide JSON
 * build under `src/builds-poe2/`.
 *
 * Usage:
 *   node scripts/build-wizard/import-variant.mjs --path <capture-directory>
 *   npm run import -- --path <capture-directory>
 *
 * The capture directory must contain the three files for one filtered variant:
 * builds JSON, latest heatmap JSON, and labeled PoB JSON. The output path and
 * build identity are derived from the capture itself.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateRawSync, inflateSync } from 'node:zlib';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { passivePointBudget, verifyPointBudget } from '../builds-poe2/verify.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_SCHEMA = resolve(ROOT, 'src/schema/guide.schema.json');
const GEOMETRY_PATH = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');
const ITEMS_PATH = resolve(ROOT, 'src/generated/poe2/items.json');
const AUTHORED_BUILDS_DIR = resolve(ROOT, 'src/builds-poe2');
const OUTPUT_DIR = resolve(ROOT, 'src/builds-poe2');
const SNAPSHOT_ORDER = [
  'hour-3',
  'hour-6',
  'hour-12',
  'hour-18',
  'day-1',
  'day-2',
  'day-3',
  'day-4',
  'day-5',
  'day-6',
  'latest',
];

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      if (!result.path) result.path = arg;
      continue;
    }
    const [key, inline] = arg.slice(2).split('=');
    result[key] = inline ?? argv[++index];
  }
  if (!result.path) {
    throw new Error('usage: node scripts/build-wizard/import-variant.mjs --path <capture-directory>');
  }
  return result;
}

function snapshotRank(snapshot) {
  const known = SNAPSHOT_ORDER.indexOf(snapshot);
  if (known >= 0) return known;
  const hour = /^hour-(\d+)$/.exec(snapshot);
  if (hour) return 10 + Number(hour[1]);
  const day = /^day-(\d+)$/.exec(snapshot);
  if (day) return 100 + Number(day[1]);
  return 500;
}

function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function decodeXmlEntities(text) {
  return text
    .replaceAll('&apos;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

function parseAttributes(raw) {
  return Object.fromEntries(
    [...raw.matchAll(/(\w+)="([^"]*)"/g)].map((match) => [match[1], decodeXmlEntities(match[2])]),
  );
}

function decodePobXml(pob) {
  const compact = pob.trim().replaceAll('-', '+').replaceAll('_', '/');
  const compressed = Buffer.from(compact, 'base64');
  try {
    return inflateSync(compressed).toString('utf8');
  } catch {
    return inflateRawSync(compressed).toString('utf8');
  }
}

function parseBuildInfo(xml) {
  const build = parseAttributes(xml.match(/<Build ([^>]*)>/)?.[1] ?? '');
  const skillSet = xml.match(/<SkillSet[^>]*>([\s\S]*?)<\/SkillSet>/)?.[1] ?? '';
  const rawGroups = [...skillSet.matchAll(/<Skill ([^>]*)>([\s\S]*?)<\/Skill>/g)].map(
    (match, index) => {
      const attrs = parseAttributes(match[1]);
      const gems = [...match[2].matchAll(/<Gem ([^>]*?)\/>/g)]
        .map((gemMatch) => {
          const gem = parseAttributes(gemMatch[1]);
          if (gem.enabled === 'false') return undefined;
          return gem.nameSpec;
        })
        .filter(Boolean);
      return { index, attrs, gems };
    },
  );
  const mainIndex = Math.max(1, Number(build.mainSocketGroup) || 1) - 1;
  const mainGroup = rawGroups[mainIndex] ?? rawGroups.find((group) => group.gems.length > 0);
  const mainSkill = mainGroup?.gems[0];
  if (!mainSkill) throw new Error('PoB snapshot has no main skill group');
  const groups = [];
  const usedSlots = new Map();
  const ordered = mainGroup
    ? [mainGroup, ...rawGroups.filter((group) => group !== mainGroup)]
    : rawGroups;
  for (const group of ordered) {
    if (group.gems.length === 0) continue;
    if (/default attack/i.test(group.attrs.source ?? '')) continue;
    const gems = group.gems.filter(
      (name, index, all) => name && all.indexOf(name) === index,
    ).slice(0, 6);
    if (gems.length === 0) continue;
    const baseSlot = gems[0];
    const count = (usedSlots.get(baseSlot) ?? 0) + 1;
    usedSlots.set(baseSlot, count);
    const slot = count === 1 ? baseSlot : `${baseSlot} (${count})`;
    const set1 = group.attrs.set1 !== 'false';
    const set2 = group.attrs.set2 !== 'false';
    const weaponSets = set1 && set2 ? undefined : set1 ? [1] : set2 ? [2] : undefined;
    groups.push({
      slot,
      ...(weaponSets ? { weaponSets } : {}),
      gems,
    });
  }
  return {
    level: Number(build.level),
    className: build.className,
    ascendancy: build.ascendClassName,
    mainSkill,
    groups,
  };
}

function allowedAscendancyAllocation(nodeIds, level, geometry, ascendancy) {
  const limit = level < 22 ? 0 : level < 40 ? 2 : level < 60 ? 4 : level < 75 ? 6 : 8;
  if (limit === 0) return [];
  if (nodeIds.length <= limit) return nodeIds;
  const nodes = geometry.nodes ?? [];
  const allowed = new Set(nodeIds.map(String));
  const start = nodes.find(
    (node) => node.ascendancyName === ascendancy && (node.ascendancyStart || node.name === ascendancy),
  );
  if (!start) return nodeIds.slice(0, limit);
  const adjacency = new Map();
  const addEdge = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  };
  for (const [a, b] of geometry.topologyEdges ?? []) addEdge(String(a), String(b));
  for (const node of nodes) {
    if (!allowed.has(String(node.id))) continue;
    for (const connected of node.connections ?? []) {
      if (allowed.has(String(connected))) addEdge(String(node.id), String(connected));
    }
  }
  const selected = [];
  const seen = new Set([String(start.id)]);
  const queue = [String(start.id)];
  for (let head = 0; head < queue.length && selected.length < limit; head += 1) {
    for (const next of adjacency.get(queue[head]) ?? []) {
      if (seen.has(next) || !allowed.has(next)) continue;
      seen.add(next);
      queue.push(next);
      selected.push(Number(next));
      if (selected.length >= limit) break;
    }
  }
  return selected.length ? selected : nodeIds.slice(0, limit);
}

function parseSpec(xml, geometry, ascendancy) {
  const spec = xml.match(/<Spec ([^>]*)>/)?.[1] ?? '';
  const rawNodes = (spec.match(/nodes="([^"]*)"/)?.[1] ?? '').split(',').filter(Boolean);
  const weaponSetNodes = new Set(
    [...xml.matchAll(/<WeaponSet[12]\s+nodes="([^"]*)"/g)]
      .flatMap((match) => match[1].split(',').filter(Boolean)),
  );
  const nodeById = new Map((geometry.nodes ?? []).map((node) => [String(node.id), node]));
  const normal = [];
  const asc = [];
  for (const rawId of rawNodes) {
    const id = Number(rawId);
    const node = nodeById.get(String(rawId));
    if (!node) continue;
    if (node.ascendancyName) {
      if (node.ascendancyName === ascendancy && !node.ascendancyStart) asc.push(id);
      continue;
    }
    if ((node.classesStart ?? []).length > 0 || node.onlyImage || weaponSetNodes.has(rawId)) {
      continue;
    }
    normal.push(id);
  }
  return {
    normal: [...new Set(normal)].sort((a, b) => a - b),
    ascendancy: [...new Set(asc)].sort((a, b) => a - b),
  };
}

function findBaseName(name, rarity, items) {
  if (rarity === 'UNIQUE') return name;
  if (items.bases[name]) return name;
  const matches = Object.keys(items.bases ?? {})
    .filter((base) => name.toLowerCase().includes(base.toLowerCase()))
    .sort((a, b) => b.length - a.length);
  return matches[0] ?? name;
}

function parsePobItem(id, inner, items) {
  const lines = inner
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('<'));
  const rarityLine = lines.find((line) => line.startsWith('Rarity:')) ?? '';
  const rarity = rarityLine.replace('Rarity:', '').trim().toUpperCase();
  const metadata = /^(Unique ID:|Item Level:|Quality:|Sockets:|Rune:|LevelReq:|Implicits:|Corrupted$|Limited to:|Radius:|Bonus:|Requires:|Source:|Path:|Variant:|Selected Variant:|Icon:|Stack Size:|StackLevel)/;
  const firstMeta = lines.findIndex((line) => metadata.test(line));
  const header = lines
    .slice(1, firstMeta < 0 ? lines.length : firstMeta)
    .filter((line) => !line.startsWith('{'));
  const name = decodeXmlEntities(header[0] ?? lines[1] ?? `Item ${id}`);
  const baseLine = header[1] ? decodeXmlEntities(header[1]) : undefined;
  const base = rarity === 'RARE' && baseLine ? baseLine : findBaseName(name, rarity, items);
  const ilvlLine = lines.find((line) => line.startsWith('Item Level:'));
  const parsedLevel = ilvlLine ? Number(ilvlLine.replace('Item Level:', '').trim()) : undefined;
  const implicitLine = lines.findIndex((line) => line.startsWith('Implicits:'));
  const mods = lines
    .slice(implicitLine >= 0 ? implicitLine + 1 : 0)
    .filter((line) => !metadata.test(line) && !line.startsWith('Note:'))
    .map((line) => decodeXmlEntities(line.replace(/\{[^}]*\}/g, '').trim()))
    .filter(Boolean);
  return {
    id,
    base,
    rarity,
    ilvl: Number.isInteger(parsedLevel) && parsedLevel > 0 ? parsedLevel : undefined,
    mods: [...new Set(mods)],
  };
}

function parsePobGear(xml, items) {
  const itemById = new Map();
  for (const match of xml.matchAll(/<Item id="(\d+)">([\s\S]*?)<\/Item>/g)) {
    itemById.set(match[1], parsePobItem(match[1], match[2], items));
  }
  const slots = new Map();
  for (const match of xml.matchAll(/<Slot\s+([^>]*?)\/>/g)) {
    const attrs = parseAttributes(match[1]);
    const name = attrs.name;
    const item = attrs.itemId && attrs.itemId !== '0' ? itemById.get(attrs.itemId) : undefined;
    if (name && item) slots.set(name, item);
  }
  const slotOrder = [
    'Weapon 1',
    'Weapon 2',
    'Weapon 1 Swap',
    'Weapon 2 Swap',
    'Helmet',
    'Body Armour',
    'Gloves',
    'Boots',
    'Amulet',
    'Ring 1',
    'Ring 2',
    'Ring 3',
    'Belt',
  ];
  const gear = [];
  for (const slot of slotOrder) {
    const item = slots.get(slot);
    if (!item) continue;
    gear.push({
      slot,
      base: item.base,
      rarity: item.rarity,
      ...(item.ilvl ? { ilvl: item.ilvl } : {}),
      budget: 'generated',
      mods: item.mods,
    });
  }
  const charms = [];
  for (const slot of ['Charm 1', 'Charm 2', 'Charm 3']) {
    const item = slots.get(slot);
    if (!item) continue;
    charms.push({
      slot,
      base: item.base,
      rarity: item.rarity,
      ...(item.ilvl ? { ilvl: item.ilvl } : {}),
      budget: 'generated',
      mods: item.mods,
    });
  }
  return { gear, charms };
}

function loadCaptureDirectory(path) {
  const directory = resolve(path);
  if (!statSync(directory).isDirectory()) {
    throw new Error(`--path must be a capture directory: ${directory}`);
  }
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const fullPath = join(directory, name);
      return { name, fullPath, data: JSON.parse(readFileSync(fullPath, 'utf8')) };
    });
  const pob = files.find(
    (file) => file.name.includes('-pob') || (Array.isArray(file.data) && file.data[0]?.pob),
  );
  const heatmap = files.find(
    (file) =>
      file !== pob &&
      (file.data?.pageType === 'heatmap' || Array.isArray(file.data?.snapshots) || Array.isArray(file.data?.nodes)),
  );
  const builds = files.find(
    (file) =>
      file !== pob &&
      file !== heatmap &&
      (file.data?.pageType === 'builds' || file.data?.aggregates || Array.isArray(file.data?.builds)),
  );
  if (!pob || !heatmap || !builds) {
    throw new Error(
      `capture directory ${directory} must contain builds JSON, heatmap JSON and labeled PoB JSON; found: ${files.map((file) => file.name).join(', ') || 'none'}`,
    );
  }
  if (heatmap.data?.pageType !== 'heatmap' && !Array.isArray(heatmap.data?.snapshots) && !Array.isArray(heatmap.data?.nodes)) {
    throw new Error(`heatmap file ${heatmap.name} has no nodes`);
  }
  const latestHeatmap = Array.isArray(heatmap.data.snapshots)
    ? heatmap.data.snapshots.find((entry) => entry.snapshot === 'latest') ?? heatmap.data.snapshots.at(-1)
    : heatmap.data;
  const nodes = latestHeatmap?.nodes;
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new Error(`heatmap file ${heatmap.name} has no latest nodes`);
  }
  return {
    directory,
    builds: builds.data,
    heatmap: { ...latestHeatmap, nodes },
    pobs: pob.data,
  };
}

function selectTrace(entries, geometry) {
  const grouped = new Map();
  for (const [index, entry] of entries.entries()) {
    let xml;
    let info;
    try {
      xml = decodePobXml(entry.pob);
      info = parseBuildInfo(xml);
    } catch {
      // A capture can include a malformed or empty skill-set row; skip it and
      // keep the coherent trace candidates intact.
      continue;
    }
    const record = { entry, index, xml, info };
    if (!grouped.has(entry.alias)) grouped.set(entry.alias, []);
    grouped.get(entry.alias).push(record);
  }
  const candidates = [];
  for (const [alias, records] of grouped) {
    const classes = new Set(records.map((record) => record.info.className));
    const ascendancies = new Set(records.map((record) => record.info.ascendancy));
    if (classes.size !== 1 || ascendancies.size !== 1 || ![...ascendancies][0]) continue;
    const sorted = [...records].sort(
      (a, b) => snapshotRank(a.entry.snapshot) - snapshotRank(b.entry.snapshot) || a.index - b.index,
    );
    const unique = [];
    const seen = new Set();
    for (const record of sorted) {
      if (seen.has(record.entry.pob)) continue;
      seen.add(record.entry.pob);
      unique.push(record);
    }
    const latestRecord = unique.find((record) => record.entry.snapshot === 'latest') ?? unique.at(-1);
    candidates.push({
      alias,
      records: unique,
      className: [...classes][0],
      ascendancy: [...ascendancies][0],
      hasLatest: unique.some((record) => record.entry.snapshot === 'latest'),
      latestRecord,
      maxLevel: Math.max(...unique.map((record) => record.entry.level)),
      minLevel: Math.min(...unique.map((record) => record.entry.level)),
    });
  }
  if (candidates.length === 0) {
    throw new Error('no coherent PoB trace alias found (class/ascendancy must be constant across snapshots)');
  }
  candidates.sort(
    (a, b) =>
      Number(b.hasLatest) - Number(a.hasLatest) ||
      b.records.length - a.records.length ||
      b.maxLevel - a.maxLevel ||
      a.minLevel - b.minLevel ||
      a.alias.localeCompare(b.alias),
  );
  const selected = candidates[0];
  const cohort = candidates.filter(
    (candidate) =>
      candidate.className === selected.className &&
      candidate.ascendancy === selected.ascendancy,
  );
  return { ...selected, cohort };
}

function actForLevel(level) {
  if (level <= 20) return 1;
  if (level <= 30) return 2;
  if (level <= 40) return 3;
  if (level <= 51) return 4;
  return 5;
}

function rootForLevel(level) {
  if (level <= 52) return 'leveling';
  if (level < 90) return 'maps';
  return 'endgame';
}

function flattenOpeningSteps(guide) {
  const out = [];
  for (const root of ['leveling', 'maps', 'endgame']) {
    for (const step of guide.steps?.[root]?.sub ?? []) out.push({ root, step });
  }
  return out;
}

function loadOpeningGuide(className, ascendancy, outputPath) {
  let fallbackGuide;
  for (const name of readdirSync(AUTHORED_BUILDS_DIR).filter((file) => file.endsWith('.json')).sort()) {
    const fullPath = resolve(AUTHORED_BUILDS_DIR, name);
    if (fullPath === outputPath) continue;
    const guide = JSON.parse(readFileSync(fullPath, 'utf8'));
    if (guide.className !== className) continue;
    if (guide.ascendancy === ascendancy) return guide;
    fallbackGuide ??= guide;
  }
  return fallbackGuide;
}

const ONE_HAND_CLASSES = new Set([
  'One Hand Axe',
  'One Hand Mace',
  'One Hand Sword',
  'Thrusting One Hand Sword',
  'Wand',
  'Sceptre',
  'Spear',
  'Dagger',
  'Rune Dagger',
  'Claw',
  'Flail',
  'Bow',
]);

function itemClassFor(base, items) {
  return items.bases?.[base]?.itemClass ?? items.uniques?.[base]?.itemClass ?? base;
}

function hasIncompleteEquipment(gear, items) {
  const bySlot = new Map(gear.map((item) => [item.slot, item]));
  const requiredSlots = [
    'Helmet',
    'Body Armour',
    'Gloves',
    'Boots',
    'Amulet',
    'Ring 1',
    'Ring 2',
    'Belt',
  ];
  if (requiredSlots.some((slot) => !bySlot.has(slot))) return true;
  const hasWeapon = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap'].some((slot) =>
    bySlot.has(slot),
  );
  if (!hasWeapon) return true;
  for (const [mainSlot, offhandSlot] of [
    ['Weapon 1', 'Weapon 2'],
    ['Weapon 1 Swap', 'Weapon 2 Swap'],
  ]) {
    const main = bySlot.get(mainSlot);
    if (!main && bySlot.has(offhandSlot)) return true;
    if (!main) continue;
    if (ONE_HAND_CLASSES.has(itemClassFor(main.base, items)) && !bySlot.has(offhandSlot)) {
      return true;
    }
  }
  return false;
}

function deriveFamily(builds, primarySkill) {
  const config = String(builds.aggregates?.weaponConfigurations?.[0]?.name ?? '');
  if (/bow/i.test(config)) return 'bow';
  if (/minion|summon/i.test(primarySkill)) return 'minion';
  if (/wand|staff|sceptre|focus/i.test(config)) return 'caster';
  if (/dagger|sword|axe|mace|spear|claw|flail/i.test(config)) return 'melee';
  return 'hybrid';
}

function deriveTargets(records, geometry, heatmap) {
  const latest = records.at(-1);
  const spec = parseSpec(latest.xml, geometry, latest.info.ascendancy);
  const nodeById = new Map((geometry.nodes ?? []).map((node) => [String(node.id), node]));
  const heatById = new Map((heatmap.nodes ?? []).map((node) => [String(node.id), node]));
  const targets = [];
  for (const id of [...spec.normal, ...spec.ascendancy]) {
    const node = nodeById.get(String(id));
    if (!node) continue;
    if (!node.ascendancyName && !node.notable && !node.keystone) continue;
    if (!node.name || node.name.length < 3) continue;
    const heat = heatById.get(String(id));
    if (heat?.name && heat.name !== node.name) {
      // Prefer the geometry name; the heatmap name is the same on known nodes.
    }
    targets.push({ name: node.name, percent: heat?.percent ?? 0 });
  }
  return [...new Map(targets
    .sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name))
    .map((target) => [target.name, target])).values()]
    .map((target) => target.name)
    .slice(0, 12);
}

function resolvePrimarySkill(builds, trace) {
  const filterSkill = String(builds.filters?.mainSkill ?? '').trim();
  if (filterSkill) {
    const traceSkills = new Set(
      trace.records.flatMap((record) => record.info.groups.flatMap((group) => group.gems)),
    );
    if (traceSkills.has(filterSkill)) return filterSkill;
  }
  return trace.latestRecord.info.mainSkill;
}

// Fill sparse level gaps with compatible cohort snapshots that share active
// skills with the nearest anchor-trace checkpoints.
const COHORT_MIN_SIMILARITY = 0.45;
const COHORT_MAX_LEVEL_GAP = 8;

function activeSkills(record) {
  return record.info.groups.map((group) => group.gems[0]).filter(Boolean);
}

function jaccardSimilarity(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  let shared = 0;
  for (const value of left) {
    if (right.has(value)) shared += 1;
  }
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : shared / union;
}

function compareCohortCandidates(a, b) {
  return (
    b.score - a.score ||
    Number(b.isAnchor) - Number(a.isAnchor) ||
    snapshotRank(b.record.entry.snapshot) - snapshotRank(a.record.entry.snapshot) ||
    a.alias.localeCompare(b.alias) ||
    a.record.index - b.record.index
  );
}

function buildGuide(raw, geometry, items, outputPath) {
  const { builds, heatmap, pobs } = raw;
  if (!Array.isArray(pobs) || pobs.length === 0) throw new Error('PoB file has no entries');

  const trace = selectTrace(pobs, geometry);
  const latest = trace.latestRecord;
  const primarySkill = resolvePrimarySkill(builds, trace);
  const ascendancy = latest.info.ascendancy;
  const className = latest.info.className;
  const buildId = `${slugify(ascendancy)}-${slugify(primarySkill)}`;
  const buildName = `${ascendancy} ${primarySkill}`;
  const firstLevel = trace.records[0].entry.level;
  const openingGuide = loadOpeningGuide(className, ascendancy, outputPath);
  // Reuse only the generic pre-ascendancy opening from a matching authored
  // guide. Steps from level 21 onward belong to that guide's own archetype and
  // must not leak into a different captured variant.
  const openingSteps = openingGuide
    ? flattenOpeningSteps(openingGuide).filter(
        ({ step }) => step.level < firstLevel && step.level < 21,
      )
    : [];

  const roots = { leveling: [], maps: [], endgame: [] };
  const checkpoints = {};
  const ascendancyAllocations = {};
  const gear = {};
  const charms = {};

  for (const { root, step } of openingSteps) {
    roots[root].push(structuredClone(step));
    if (Array.isArray(openingGuide.tree?.checkpoints?.[step.id])) {
      checkpoints[step.id] = structuredClone(openingGuide.tree.checkpoints[step.id]);
    }
    if (Array.isArray(openingGuide.tree?.ascendancyAllocations?.[step.id])) {
      ascendancyAllocations[step.id] = structuredClone(openingGuide.tree.ascendancyAllocations[step.id]);
    }
    if (Array.isArray(openingGuide.gear?.[step.id])) {
      gear[step.id] = structuredClone(openingGuide.gear[step.id]);
    }
    if (Array.isArray(openingGuide.charms?.[step.id])) {
      charms[step.id] = structuredClone(openingGuide.charms[step.id]);
    }
  }

  const resolvedRecords = new Map();
  const resolveRecord = (record) => {
    let resolved = resolvedRecords.get(record);
    if (!resolved) {
      const level = record.entry.level;
      const spec = parseSpec(record.xml, geometry, ascendancy);
      const parsedGear = parsePobGear(record.xml, items);
      resolved = {
        level,
        spec,
        parsedGear,
        valid:
          Number.isInteger(level) &&
          level >= 1 &&
          spec.normal.length <= passivePointBudget(level) &&
          !hasIncompleteEquipment(parsedGear.gear, items),
      };
      resolvedRecords.set(record, resolved);
    }
    return resolved;
  };

  const anchorRecords = [...trace.records].sort(
    (a, b) => a.entry.level - b.entry.level || a.index - b.index,
  );
  const similarityToAnchor = (record) => {
    const level = record.entry.level;
    const skills = activeSkills(record);
    let lower;
    let upper;
    for (const anchor of anchorRecords) {
      if (anchor.entry.level <= level) lower = anchor;
      if (upper === undefined && anchor.entry.level >= level) upper = anchor;
    }
    lower ??= anchorRecords[0];
    upper ??= anchorRecords.at(-1);
    return Math.max(
      jaccardSimilarity(skills, activeSkills(lower)),
      jaccardSimilarity(skills, activeSkills(upper)),
    );
  };

  const candidatesByLevel = new Map();
  const seenPobs = new Set();
  for (const cohortTrace of trace.cohort ?? [trace]) {
    for (const record of cohortTrace.records) {
      if (seenPobs.has(record.entry.pob)) continue;
      seenPobs.add(record.entry.pob);
      const resolved = resolveRecord(record);
      if (!resolved.valid) continue;
      const isAnchor = cohortTrace.alias === trace.alias;
      const score = isAnchor ? 1 : similarityToAnchor(record);
      if (score < COHORT_MIN_SIMILARITY) continue;
      const candidate = { record, alias: cohortTrace.alias, isAnchor, score };
      const current = candidatesByLevel.get(resolved.level);
      if (!current || compareCohortCandidates(candidate, current) < 0) {
        candidatesByLevel.set(resolved.level, candidate);
      }
    }
  }

  const selected = new Map();
  for (const { step } of openingSteps) {
    selected.set(step.level, { opening: true });
  }
  for (const record of anchorRecords) {
    const resolved = resolveRecord(record);
    if (!resolved.valid || selected.has(resolved.level)) continue;
    const candidate = candidatesByLevel.get(resolved.level);
    if (candidate) selected.set(resolved.level, candidate);
  }

  const availableLevels = [...candidatesByLevel.keys()].sort((a, b) => a - b);
  for (;;) {
    const levels = [...selected.keys()].sort((a, b) => a - b);
    let fill;
    for (let index = 0; index < levels.length - 1; index += 1) {
      const start = levels[index];
      const end = levels[index + 1];
      if (end - start <= COHORT_MAX_LEVEL_GAP) continue;
      const inside = availableLevels.filter(
        (level) => level > start && level < end && !selected.has(level),
      );
      if (inside.length === 0) continue;
      const midpoint = (start + end) / 2;
      inside.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint) || a - b);
      const pick = inside[0];
      const span = end - start;
      if (!fill || span > fill.span || (span === fill.span && start < fill.start)) {
        fill = { start, end, span, pick };
      }
    }
    if (!fill) break;
    selected.set(fill.pick, candidatesByLevel.get(fill.pick));
  }

  for (const level of [...selected.keys()].sort((a, b) => a - b)) {
    const candidate = selected.get(level);
    if (!candidate || candidate.opening) continue;
    const record = candidate.record;
    const { spec, parsedGear } = resolveRecord(record);
    const stepId = `level-${level}`;
    const root = rootForLevel(level);
    const step = {
      id: stepId,
      level,
      act: actForLevel(level),
      band: root,
      label: `${record.info.mainSkill} at level ${level} (${record.entry.snapshot})`,
      summary: `PoB trace snapshot ${record.entry.snapshot}; primary skill ${record.info.mainSkill}.`,
      main: record.info.mainSkill,
      gems: record.info.groups,
      goals: [`Verify attribute requirements, resistances and Spirit for level ${level}.`],
      watch: `Generated from the level ${level} ${record.entry.snapshot} PoB snapshot; verify gem and gear requirements.`,
    };
    roots[root].push(step);
    checkpoints[stepId] = spec.normal;
    const asc = allowedAscendancyAllocation(spec.ascendancy, level, geometry, ascendancy);
    if (asc.length > 0) {
      ascendancyAllocations[stepId] = asc;
    }
    if (parsedGear.gear.length) gear[stepId] = parsedGear.gear;
    if (parsedGear.charms.length) charms[stepId] = parsedGear.charms;
  }

  for (const root of Object.values(roots)) {
    root.sort((a, b) => a.level - b.level);
  }
  const stepOrder = [...roots.leveling, ...roots.maps, ...roots.endgame];
  if (stepOrder.length === 0) throw new Error('capture produced no steps');

  const allAscIds = new Set(
    Object.values(ascendancyAllocations).flat().map((id) => Number(id)),
  );
  const geometryById = new Map((geometry.nodes ?? []).map((node) => [String(node.id), node]));
  const slugLastId = new Map();
  for (const node of geometry.nodes ?? []) {
    if (node.ascendancyName !== ascendancy) continue;
    slugLastId.set(slugify(node.name), Number(node.id));
  }
  const finalAscIds = [...stepOrder]
    .reverse()
    .map((step) => ascendancyAllocations[step.id])
    .find((ids) => Array.isArray(ids) && ids.length > 0) ?? [];
  const seenSlugs = new Set();
  const ascendancyOrder = [];
  for (const id of finalAscIds) {
    const node = geometryById.get(String(id));
    if (!node) continue;
    const slug = slugify(node.name);
    if (seenSlugs.has(slug)) continue;
    const resolvedId = slugLastId.get(slug);
    if (resolvedId !== undefined && !allAscIds.has(resolvedId)) continue;
    seenSlugs.add(slug);
    ascendancyOrder.push({ node: slug, award: Math.min(4, Math.floor(ascendancyOrder.length / 2) + 1) });
    if (ascendancyOrder.length >= 8) break;
  }

  const leagueSlug = String(builds.league ?? 'conquerors-of-wraeclast')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const updatedAt = String(builds.capturedAt ?? new Date().toISOString()).slice(0, 10);
  const firstStepLevel = stepOrder[0]?.level ?? firstLevel;
  const levelLabels = stepOrder.map((step) => `${step.label} (level ${step.level}).`);
  const selectedLevels = [...selected.keys()].sort((a, b) => a - b);
  const targets = deriveTargets(trace.records, geometry, heatmap);
  const guide = {
    summary: {
      text: `${buildName} generated from captured ${builds.league} ${builds.mode === 'ssf' ? 'SSF' : 'trade'} evidence.`,
      facts: [
        `Sample: ${builds.sample?.totalMatches ?? 'unknown'} matching characters; ${pobs.length} labeled PoB snapshots; ${heatmap.nodes.length} heatmap nodes.`,
        `Anchor trace: ${trace.alias}, levels ${trace.minLevel}-${trace.maxLevel}, class ${className}, ascendancy ${ascendancy}; ${selectedLevels.length} checkpoints from compatible cohort snapshots.`,
      ],
    },
    leveling: {
      text: `Follow the generated early steps into the level ${firstStepLevel} checkpoint, then use the trace-backed skill links to continue progressing ${primarySkill}.`,
      facts: levelLabels.filter((_, index) => stepOrder[index]?.level <= 52),
    },
    maps: {
      text: `Use the mapped ${primarySkill} loadout and persistent defence in maps. Keep resistance caps, Spirit reservation and the required weapon sets current as the build transitions into endgame.`,
      facts: levelLabels.filter((_, index) => stepOrder[index]?.level > 52 && stepOrder[index]?.level < 90),
    },
    bossing: {
      text: `Apply the generated curse and exposure utility, keep ${primarySkill} active, and scale fire/area/projectile damage while respecting the Spirit reservation budget.`,
      facts: levelLabels.filter((_, index) => stepOrder[index]?.level >= 90),
    },
  };
  for (const section of Object.values(guide)) {
    if (section.facts.length === 0) section.facts = ['Generated from the capture trace; verify requirements in game.'];
  }

  const steps = {};
  for (const root of ['leveling', 'maps', 'endgame']) {
    if (roots[root].length > 0) steps[root] = { sub: roots[root] };
  }

  return {
    schemaVersion: 1,
    game: 'poe2',
    season: leagueSlug,
    id: buildId,
    name: buildName,
    className,
    ascendancy,
    ascendancyId: slugify(ascendancy),
    family: deriveFamily(builds, primarySkill),
    mainSkill: primarySkill,
    summary: `${primarySkill} ${ascendancy} generated from captured ${builds.league} ${builds.mode === 'ssf' ? 'SSF' : 'trade'} evidence.`,
    tree: {
      targets,
      checkpoints,
      ascendancyAllocations,
    },
    steps,
    ascendancyOrder,
    guide,
    changelog: [
      {
        season: leagueSlug,
        date: updatedAt,
        notes: ['Generated from captured evidence via the build-wizard importer.'],
      },
    ],
    updatedAt,
    gear,
    charms,
  };
}

function validateGuide(guide, guidePath, schemaPath) {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  if (!validate(guide)) {
    const detail = (validate.errors ?? [])
      .map((error) => `${error.instancePath || '/'} ${error.message ?? ''}`)
      .join('; ');
    throw new Error(`generated guide does not match schema: ${detail}`);
  }
  const errors = verifyPointBudget(guide, guidePath);
  if (errors.length) throw new Error(errors.join('\n'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const raw = loadCaptureDirectory(args.path);
  const geometry = JSON.parse(readFileSync(GEOMETRY_PATH, 'utf8'));
  const items = JSON.parse(readFileSync(ITEMS_PATH, 'utf8'));
  const trace = selectTrace(raw.pobs, geometry);
  const buildId = `${slugify(trace.ascendancy)}-${slugify(resolvePrimarySkill(raw.builds, trace))}`;
  const outPath = resolve(args.out ?? join(OUTPUT_DIR, `${buildId}.json`));
  const guide = buildGuide(raw, geometry, items, outPath);
  validateGuide(guide, outPath, resolve(args.schema ?? DEFAULT_SCHEMA));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(guide, null, 2)}\n`);
  const stepCount = Object.values(guide.steps).flatMap((root) => root.sub).length;
  console.log(
    `imported ${guide.id} -> ${outPath} [${stepCount} steps, ${Object.keys(guide.tree.checkpoints).length} checkpoints, ${Object.keys(guide.gear).length} gear snapshots]`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
