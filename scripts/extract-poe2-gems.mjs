#!/usr/bin/env node
/**
 * Build the guide gem metadata from the pinned RePoE PoE 2 1.0.0.2.4 export.
 *
 *   node scripts/extract-poe2-gems.mjs
 *   node scripts/extract-poe2-gems.mjs --source /path/to/skill_gems.json
 *
 * RePoE carries the game's own gem list, including gems that PoB has not
 * added yet. The generated JSON is committed; this is a maintenance command,
 * not part of `npm test` or deploy.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { writeGenerated } from './lib/write-generated.mjs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPinnedJson } from './extract-repoe-poe2.mjs';
import PIN from '../src/core/data/poe2-facts-pin.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/gems.json');
const BUILDS = resolve(ROOT, 'src/builds-poe2');

export const SOURCE = Object.freeze({
  repository: 'repoe-fork/poe2',
  commit: PIN.dataCommit,
  path: 'data/skill_gems.json',
  sha256: PIN.skillGemsSha256,
  dataExport: PIN.dataExport,
});

/**
 * Guide labels that differ from the game's gem name. The minion suffix is
 * handled separately because it is a regular guide convention.
 */
export const ALIASES = Object.freeze({
  'Blood Magic': 'Lifetap',
  'Fleeting Remnants II': 'Harmonic Remnants II',
  'Interlude III': 'Remnant Potency III',
  "Morrigan's Insight": "Mórrigan's Insight",
});

const COLOURS = { b: 'blue', g: 'green', r: 'red', w: 'white' };
const INTERNAL_TAGS = new Set([
  'intelligence',
  'strength',
  'dexterity',
  'grants_active_skill',
  'support',
]);

function fail(message) {
  throw new Error(message);
}

function sourceNameFor(guideName) {
  const alias = ALIASES[guideName] ?? guideName;
  return alias.endsWith(' Minion') ? alias.slice(0, -' Minion'.length) : alias;
}

function attributeFor(weights) {
  const entries = [
    ['Strength', weights.strength ?? 0],
    ['Dexterity', weights.dexterity ?? 0],
    ['Intelligence', weights.intelligence ?? 0],
  ];
  const max = Math.max(...entries.map(([, value]) => value));
  if (max <= 0) return 'None';
  return entries.filter(([, value]) => value === max).map(([label]) => label).join(' / ');
}

function canonical(records, kind) {
  return records
    .filter((record) => (kind === 'support' ? record.gem_type === 'support' : record.gem_type !== 'support'))
    .sort((a, b) => {
      const released = Number(b.base_item?.release_state === 'released') -
        Number(a.base_item?.release_state === 'released');
      if (released !== 0) return released;
      const canonicalPath = Number(b.base_item?.id?.startsWith('Metadata/Items/Gems/')) -
        Number(a.base_item?.id?.startsWith('Metadata/Items/Gems/'));
      if (canonicalPath !== 0) return canonicalPath;
      return String(a.base_item?.id ?? '').localeCompare(String(b.base_item?.id ?? ''));
    })[0];
}

function project(guideName, record) {
  const weights = record.requirement_weights ?? {};
  const tags = (record.tags ?? []).filter((tag) => !INTERNAL_TAGS.has(tag));
  return {
    name: guideName,
    sourceName: record.base_item.display_name === guideName ? undefined : record.base_item.display_name,
    id: record.base_item.id,
    kind: record.gem_type === 'support' ? 'support' : 'skill',
    gemType: record.gem_type === 'support'
      ? 'Support'
      : record.gem_type === 'spirit' ? 'Spirit' : 'Skill',
    colour: COLOURS[record.color] ?? 'white',
    attribute: attributeFor(weights),
    tags,
    requirements: {
      strength: weights.strength ?? 0,
      dexterity: weights.dexterity ?? 0,
      intelligence: weights.intelligence ?? 0,
    },
  };
}

export function indexSkillGems(skillGems) {
  const byName = new Map();
  for (const record of Object.values(skillGems)) {
    const name = record?.base_item?.display_name;
    if (!name) continue;
    const records = byName.get(name) ?? [];
    records.push(record);
    byName.set(name, records);
  }
  return byName;
}

export function resolveGuideGems(byName, usages) {
  const gems = {};
  const missing = [];
  for (const [guideName] of [...usages].sort(([a], [b]) => a.localeCompare(b))) {
    const sourceName = sourceNameFor(guideName);
    const records = byName.get(sourceName) ?? [];
    if (records.length === 0) {
      missing.push(guideName);
      continue;
    }
    const facts = [];
    for (const kind of ['skill', 'support']) {
      const record = canonical(records, kind);
      if (record) facts.push(project(guideName, record));
    }
    if (facts.length === 0) {
      missing.push(guideName);
      continue;
    }
    gems[guideName] = facts;
  }
  if (missing.length > 0) fail(`Pinned RePoE ${PIN.dataExport} gem metadata is missing: ${missing.join(', ')}`);
  return gems;
}

/** Exceptions are only valid when the pinned export has no record for the name. */
export function assertGemExceptionsAbsent(byName, exceptions) {
  const stale = [...exceptions].filter((name) => byName.has(sourceNameFor(name))).sort();
  if (stale.length > 0) {
    fail(`Gem exceptions are present in the pinned RePoE ${PIN.dataExport} metadata; remove them from src/core/data/poe2-gem-exceptions.json: ${stale.join(', ')}`);
  }
}

async function readGemExceptions() {
  const path = resolve(ROOT, 'src/core/data/poe2-gem-exceptions.json');
  const data = JSON.parse(await readFile(path, 'utf8'));
  return new Set(data.names ?? []);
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

async function readSource(path) {
  if (path) {
    const bytes = await readFile(path);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== SOURCE.sha256) {
      fail(`skill_gems.json SHA-256 mismatch: expected ${SOURCE.sha256}, got ${digest}`);
    }
    return JSON.parse(bytes.toString('utf8'));
  }
  return fetchPinnedJson(SOURCE.path, SOURCE.sha256, PIN.dataCommit);
}

async function main() {
  const check = process.argv.includes('--check');
  const args = process.argv.slice(2);
  let source = null;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--check') continue;
    if (args[index] === '--source') {
      source = resolve(args[index + 1] ?? '');
      index += 1;
    } else {
      fail(`Unknown argument: ${args[index]}`);
    }
  }

  const skillGems = await readSource(source);
  const byName = indexSkillGems(skillGems);
  const exceptions = await readGemExceptions();
  assertGemExceptionsAbsent(byName, exceptions);
  const usages = await readUsages();
  for (const name of exceptions) usages.delete(name);
  const gems = resolveGuideGems(byName, usages);

  const output = {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: SOURCE.dataExport.split('.').slice(0, 3).join('.'),
    source: {
      ...SOURCE,
      rule: 'Colour and attribute are the game data; attribute lists every tied requirement.',
      scope: 'Only gem names referenced by src/builds-poe2/*.json.',
      aliases: ALIASES,
    },
    gems,
  };
  const status = await writeGenerated(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, {
    check,
  });
  if (status === 'stale') process.exitCode = 1;
  console.log(`Wrote ${Object.keys(gems).length} gem records to ${OUTPUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
