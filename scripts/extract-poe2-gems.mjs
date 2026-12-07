#!/usr/bin/env node
/**
 * Extract the pinned Path of Building PoE 2 gem metadata used by the guide's
 * skills panel.
 *
 * The source is the generated `src/Data/Gems.lua` table from the pinned
 * PathOfBuilding-PoE2 commit. It gives names, gem type, tags, support family,
 * attribute requirements, tier and natural maximum level. It does not contain
 * effect descriptions or artwork, so the guide does not claim either.
 *
 * Usage:
 *   node scripts/extract-poe2-gems.mjs
 *   node scripts/extract-poe2-gems.mjs --source /path/to/Gems.lua
 *
 * The cached PoB checkout lives outside the repository
 * (`.cache/poe2-spike/upstream/...`), so this command is a maintenance tool,
 * not part of `npm test` or the deploy build. The generated JSON is committed.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/gems.json');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const DEFAULT_SOURCE = resolve(
  ROOT,
  '.cache/poe2-spike/upstream/src/Data/Gems.lua',
);

export const SOURCE = Object.freeze({
  repository: 'PathOfBuildingCommunity/PathOfBuilding-PoE2',
  commit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
  path: 'src/Data/Gems.lua',
  sha256: '1ccea00a77c66dded39ee6c5d477d705c0e2602348d752982d075ac56136ffe1',
});

/**
 * The guide is pinned to 0.5.0 names. The PoB table uses the 1.0 names for
 * these three supports; keep the guide label and record the source name.
 */
export const ALIASES = Object.freeze({
  'Blood Magic': 'Lifetap',
  'Fleeting Remnants II': 'Harmonic Remnants II',
  'Interlude III': 'Remnant Potency III',
});

const ATTRIBUTE_ORDER = [
  ['strength', 'reqStr', 'Strength'],
  ['dexterity', 'reqDex', 'Dexterity'],
  ['intelligence', 'reqInt', 'Intelligence'],
];

function fail(message) {
  throw new Error(message);
}

function field(body, name) {
  const match = new RegExp(`\\n\\t\\t${name} = "([^"]*)"`).exec(`\n${body}`);
  return match?.[1];
}

function numberField(body, name) {
  const match = new RegExp(`\\n\\t\\t${name} = (\\d+)`).exec(`\n${body}`);
  return match ? Number(match[1]) : undefined;
}

export function parseGemsLua(text) {
  const byName = new Map();
  for (const match of text.matchAll(/\n\t\["([^"]+)"\] = \{\n([\s\S]*?)\n\t\},/g)) {
    const id = match[1];
    const body = match[2];
    const name = field(body, 'name');
    if (!name) continue;
    const record = {
      id,
      name,
      gemType: field(body, 'gemType') ?? 'Unknown',
      tagString: field(body, 'tagString') ?? '',
      category: field(body, 'gemFamily'),
      support: body.includes('support = true'),
      reqStr: numberField(body, 'reqStr') ?? 0,
      reqDex: numberField(body, 'reqDex') ?? 0,
      reqInt: numberField(body, 'reqInt') ?? 0,
      tier: numberField(body, 'Tier'),
      maxLevel: numberField(body, 'naturalMaxLevel'),
    };
    const records = byName.get(name) ?? [];
    records.push(record);
    byName.set(name, records);
  }
  return byName;
}

/** Colour follows the highest attribute weight; ties use Str, then Dex, then Int. */
export function colourFor(record) {
  const weights = [
    { colour: 'red', attribute: 'Strength', weight: record.reqStr ?? 0 },
    { colour: 'green', attribute: 'Dexterity', weight: record.reqDex ?? 0 },
    { colour: 'blue', attribute: 'Intelligence', weight: record.reqInt ?? 0 },
  ];
  const max = Math.max(...weights.map((entry) => entry.weight));
  if (max <= 0) return { colour: 'white', attribute: 'None' };
  const chosen = weights.find((entry) => entry.weight === max);
  return { colour: chosen.colour, attribute: chosen.attribute };
}

function attributeFor(record) {
  return ATTRIBUTE_ORDER
    .filter(([, key]) => (record[key] ?? 0) > 0)
    .map(([, , label]) => label)
    .join(' / ') || 'None';
}

function project(guideName, record) {
  const colour = colourFor(record);
  return {
    name: guideName,
    sourceName: record.name === guideName ? undefined : record.name,
    kind: record.support ? 'support' : 'skill',
    gemType: record.gemType,
    colour: colour.colour,
    attribute: attributeFor(record),
    tags: record.tagString ? record.tagString.split(', ').filter(Boolean) : [],
    category: record.category ?? undefined,
    tier: record.tier && record.tier > 0 ? record.tier : undefined,
    maxLevel: record.maxLevel && record.maxLevel > 0 ? record.maxLevel : undefined,
    requirements: {
      strength: record.reqStr ?? 0,
      dexterity: record.reqDex ?? 0,
      intelligence: record.reqInt ?? 0,
    },
  };
}

export function resolveGuideGems(byName, usages) {
  const gems = {};
  const missing = [];
  for (const [guideName, roles] of [...usages].sort(([a], [b]) => a.localeCompare(b))) {
    const sourceName = ALIASES[guideName] ?? guideName;
    const records = byName.get(sourceName) ?? [];
    if (records.length === 0) {
      missing.push(guideName);
      continue;
    }
    // Keep every source variant for a guide name. Unleash exists as both a
    // skill and a support; the lookup chooses by the gem's position in a link.
    const facts = records
      .map((record) => project(guideName, record))
      .sort((a, b) => a.kind.localeCompare(b.kind) || (a.sourceName ?? a.name).localeCompare(b.sourceName ?? b.name));
    gems[guideName] = facts;
  }
  if (missing.length > 0) {
    fail(`Pinned gem metadata is missing: ${missing.join(', ')}`);
  }
  return gems;
}

async function readUsages() {
  const usages = new Map();
  for (const file of (await readdir(BUILDS)).filter((name) => name.endsWith('.json')).sort()) {
    const guide = JSON.parse(await readFile(resolve(BUILDS, file), 'utf8'));
    for (const root of Object.values(guide.steps ?? {})) {
      for (const step of root?.sub ?? []) {
        for (const group of step.gems ?? []) {
          for (const [index, gem] of group.gems.entries()) {
            const name = typeof gem === 'string' ? gem : gem.name;
            const roles = usages.get(name) ?? new Set();
            roles.add(index === 0 ? 'main' : 'link');
            usages.set(name, roles);
          }
        }
      }
    }
  }
  return usages;
}

async function main() {
  const args = process.argv.slice(2);
  let source = DEFAULT_SOURCE;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--source') {
      source = resolve(args[index + 1] ?? '');
      index += 1;
    } else {
      fail(`Unknown argument: ${args[index]}`);
    }
  }

  const bytes = await readFile(source);
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== SOURCE.sha256) {
    fail(`Gems.lua SHA-256 mismatch: expected ${SOURCE.sha256}, got ${digest}`);
  }

  const byName = parseGemsLua(bytes.toString('utf8'));
  const usages = await readUsages();
  const gems = resolveGuideGems(byName, usages);

  const output = {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: '0.5.0',
    source: {
      ...SOURCE,
      rule: 'Colour follows the highest attribute weight; ties use Strength, then Dexterity, then Intelligence.',
      scope: 'Only gem names referenced by src/builds-poe2/*.json.',
      aliases: ALIASES,
    },
    gems,
  };
  await writeFile(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${Object.keys(gems).length} gem records to ${OUTPUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
