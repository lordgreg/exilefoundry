#!/usr/bin/env node
/**
 * Build the PoE 2 Build Planner id map used by the guide's `.build` export.
 *
 * The official Build Planner addresses passives by their PassiveSkills table
 * id (`spells18`), not the numeric `skill` id the guide stores. Ascendancies
 * use the GGG class id (`Sorceress1`) and gems use their BaseItemTypes id
 * (`Metadata/Items/Gems/SkillGemSpark`). The passives come from the pinned
 * official passive-tree export, the gems from the committed RePoE game facts
 * with the pinned PoB2 v0.25.0 gem table as fallback, so a missing id is
 * reported and skipped instead of shipping a guessed hint.
 *
 * Scope is deliberately the ids referenced by `src/builds-poe2/*.json`; the
 * guide never needs the other 4,000 nodes. The generated JSON is committed so
 * the browser build has no network or `.cache` dependency.
 *
 * Usage:
 *   node scripts/extract-poe2-build-planner.mjs
 *   node scripts/extract-poe2-build-planner.mjs --check
 *   node scripts/extract-poe2-build-planner.mjs --source /path/to/data.json
 *   node scripts/extract-poe2-build-planner.mjs --gems /path/to/Gems.lua
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGemsLua, SOURCE as GEM_SOURCE } from './gems-lua-poe2.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/build-planner.json');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const DEFAULT_SOURCE = resolve(
  ROOT,
  '.cache/official-assets/sources/poe2-passive/data.json',
);
const DEFAULT_MANIFEST = resolve(
  ROOT,
  '.cache/official-assets/sources/poe2-passive/manifest.json',
);
const DEFAULT_GEMS = resolve(
  ROOT,
  '.cache/poe2-spike/upstream-0.25.0/src/Data/Gems.lua',
);
const GEM_FACTS = resolve(ROOT, 'src/generated/poe2/gems.json');

/**
 * Guide names that the pinned PoB table spells differently. The minion gems
 * keep a " Minion" suffix in the guide but not in the game's gem name.
 */
const GEM_ALIASES = {
  'Blood Magic': 'Lifetap',
  'Fleeting Remnants II': 'Harmonic Remnants II',
  'Interlude III': 'Remnant Potency III',
  'Bind Spectre': 'Spectre: {0}',
  'Companion: Diretusk Boar': 'Companion: {0}',
  'Companion: Mighty Silverfist': 'Companion: {0}',
  'Companion: Plague Harvester': 'Companion: {0}',
  'Companion: Zekoa, the Headcrusher': 'Companion: {0}',
  'Skeletal Arsonist Minion': 'Skeletal Arsonist',
  'Skeletal Cleric Minion': 'Skeletal Cleric',
  'Skeletal Reaver Minion': 'Skeletal Reaver',
  'Skeletal Sniper Minion': 'Skeletal Sniper',
  'Skeletal Storm Mage Minion': 'Skeletal Storm Mage',
  'Skeletal Warrior Minion': 'Skeletal Warrior',
};

function fail(message) {
  throw new Error(message);
}

function sortedObject(entries) {
  return Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
}

async function readGuides() {
  const guides = [];
  for (const file of (await readdir(BUILDS)).filter((name) => name.endsWith('.json')).sort()) {
    guides.push(JSON.parse(await readFile(resolve(BUILDS, file), 'utf8')));
  }
  return guides;
}

export function collectIds(guides) {
  const passiveIds = new Set();
  const ascendancies = new Set();
  for (const guide of guides) {
    for (const nodes of Object.values(guide.tree?.checkpoints ?? {})) {
      for (const id of nodes ?? []) passiveIds.add(String(id));
    }
    for (const nodes of Object.values(guide.tree?.ascendancyAllocations ?? {})) {
      for (const id of nodes ?? []) passiveIds.add(String(id));
    }
    ascendancies.add(`${guide.className}/${guide.ascendancy}`);
  }
  return { passiveIds, ascendancies };
}

/** Numeric skill id -> PassiveSkills table id, for the requested nodes only. */
export function resolvePassiveIds(nodes, ids) {
  const passives = new Map();
  const missing = [];
  for (const id of [...ids].sort()) {
    const node = nodes[id];
    if (!node || typeof node.id !== 'string' || node.id === '') {
      missing.push(id);
      continue;
    }
    passives.set(id, node.id);
  }
  return { passives, missing };
}

/** `Class/Ascendancy` -> GGG ascendancy id, for the requested pairs only. */
export function resolveAscendancyIds(classes, keys) {
  const ascendancies = new Map();
  const missing = [];
  for (const key of [...keys].sort()) {
    const [className, ascendancyName] = key.split('/');
    const characterClass = classes.find((entry) => entry.name === className);
    const ascendancy = characterClass?.ascendancies.find(
      (entry) => entry.name === ascendancyName,
    );
    if (!ascendancy || typeof ascendancy.id !== 'string' || ascendancy.id === '') {
      missing.push(key);
      continue;
    }
    ascendancies.set(key, ascendancy.id);
  }
  return { ascendancies, missing };
}

/** Every gem name a build step links. */
export function collectGemUsages(guides) {
  const names = new Set();
  for (const guide of guides) {
    for (const root of Object.values(guide.steps ?? {})) {
      for (const step of root?.sub ?? []) {
        for (const group of step.gems ?? []) {
          for (const gem of group.gems ?? []) {
            names.add(typeof gem === 'string' ? gem : gem.name);
          }
        }
      }
    }
  }
  return names;
}

/**
 * Prefer the committed RePoE 0.5.5.10 gem facts over PoB's Gems.lua. The facts
 * carry the game's own BaseItemTypes path, which is the id space the Build
 * Planner loads; PoB's table lags a patch and some of its `gameId` values are
 * stale. The facts also cover gems PoB has not added yet, so any name they
 * know is resolved here and only the rest keep the PoB id.
 */
export async function applyGemFacts(gemIds) {
  let data;
  try {
    data = JSON.parse(await readFile(GEM_FACTS, 'utf8'));
  } catch {
    return gemIds;
  }
  for (const name of [...gemIds.gems.keys(), ...gemIds.unresolved.keys()]) {
    const facts = data.gems?.[name] ?? [];
    const entry = {};
    for (const fact of facts) {
      if (!fact.id) continue;
      if (fact.kind === 'support') entry.support = fact.id;
      else entry.skill = fact.id;
    }
    if (Object.keys(entry).length > 0) {
      gemIds.gems.set(name, entry);
      gemIds.unresolved.delete(name);
    }
  }
  return gemIds;
}

/**
 * Resolve guide gem names to BaseItemTypes ids. A name that exists as both a
 * skill and a support keeps both ids; the exporter picks by link position.
 * Names the pinned table cannot resolve are reported, never guessed. Where the
 * game has several weapon-specific variants, the first id wins so the output
 * stays deterministic.
 */
export function resolveGemIds(byName, names) {
  const gems = new Map();
  const unresolved = new Map();
  for (const name of [...names].sort()) {
    const sourceName = GEM_ALIASES[name] ?? name;
    const records = byName.get(sourceName) ?? [];
    if (records.length === 0) {
      unresolved.set(name, 'not-in-pinned-table');
      continue;
    }
    const skill = records
      .filter((record) => !record.support)
      .sort((a, b) => a.id.localeCompare(b.id))[0];
    const support = records
      .filter((record) => record.support)
      .sort((a, b) => a.id.localeCompare(b.id))[0];
    const entry = {};
    if (skill) entry.skill = skill.id;
    if (support) entry.support = support.id;
    if (Object.keys(entry).length === 0) {
      unresolved.set(name, 'wrong-gem-kind');
      continue;
    }
    gems.set(name, entry);
  }
  return { gems, unresolved };
}

async function readManifest() {
  try {
    return JSON.parse(await readFile(DEFAULT_MANIFEST, 'utf8'));
  } catch {
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  let source = DEFAULT_SOURCE;
  let gemsPath = DEFAULT_GEMS;
  let check = false;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--source') {
      source = resolve(args[index + 1] ?? '');
      index += 1;
    } else if (args[index] === '--gems') {
      gemsPath = resolve(args[index + 1] ?? '');
      index += 1;
    } else if (args[index] === '--check') {
      check = true;
    } else {
      fail(`Unknown argument: ${args[index]}`);
    }
  }

  const bytes = await readFile(source);
  const data = JSON.parse(bytes.toString('utf8'));
  const gemBytes = await readFile(gemsPath);
  const gemDigest = createHash('sha256').update(gemBytes).digest('hex');
  if (gemDigest !== GEM_SOURCE.sha256) {
    fail(`Gems.lua SHA-256 mismatch: expected ${GEM_SOURCE.sha256}, got ${gemDigest}`);
  }
  const guides = await readGuides();
  const { passiveIds, ascendancies } = collectIds(guides);
  const resolvedPassives = resolvePassiveIds(data.nodes ?? {}, passiveIds);
  const resolvedAscendancies = resolveAscendancyIds(data.classes ?? [], ascendancies);
  const gemUsages = collectGemUsages(guides);
  const gemIds = await applyGemFacts(
    resolveGemIds(parseGemsLua(gemBytes.toString('utf8')), gemUsages),
  );
  const gemFallback = JSON.parse(await readFile(GEM_FACTS, 'utf8')).source;

  // Some tree and gem ids the guides use have no official entry yet. Record
  // them so the exporter can skip them explicitly, never guess an id.
  const manifest = await readManifest();
  const sourceInfo = manifest?.source ?? {};
  const output = {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: '1.0.0',
    source: {
      tree: {
        repository: sourceInfo.repository ?? 'grindinggear/poe2-skilltree-export',
        tag: sourceInfo.tag ?? '1.0.0',
        commit: sourceInfo.commit ?? '73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18',
        path: 'data.json',
        sha256: createHash('sha256').update(bytes).digest('hex'),
      },
      gems: {
        repository: GEM_SOURCE.repository,
        commit: GEM_SOURCE.commit,
        path: GEM_SOURCE.path,
        sha256: GEM_SOURCE.sha256,
      },
      gemFallback: {
        repository: gemFallback.repository,
        commit: gemFallback.commit,
        path: gemFallback.path,
        sha256: gemFallback.sha256,
      },
      scope: 'Only ids referenced by src/builds-poe2/*.json.',
      missingPassives: resolvedPassives.missing,
      unresolvedGems: sortedObject(gemIds.unresolved),
    },
    ascendancies: sortedObject(resolvedAscendancies.ascendancies),
    passives: sortedObject(resolvedPassives.passives),
    gems: sortedObject(gemIds.gems),
  };
  const text = `${JSON.stringify(output, null, 2)}\n`;

  if (check) {
    const current = await readFile(OUTPUT, 'utf8');
    if (current !== text) fail(`${OUTPUT} is out of date.`);
    console.log('Build Planner id map is up to date.');
    return;
  }

  await writeFile(OUTPUT, text, 'utf8');
  const skipped = resolvedPassives.missing.length;
  console.log(
    `Wrote ${resolvedPassives.passives.size} passive ids, ${resolvedAscendancies.ascendancies.size} ascendancy ids and ${gemIds.gems.size} gem ids to ${OUTPUT}` +
      (skipped > 0 ? ` (${skipped} guide passive ids have no official entry).` : '.'),
  );
  if (gemIds.unresolved.size > 0) {
    console.log(
      `Skipped ${gemIds.unresolved.size} gem names without a pinned id: ${[...gemIds.unresolved.keys()].join(', ')}`,
    );
  }
  if (resolvedAscendancies.missing.length > 0) {
    fail(`Missing ascendancy ids: ${resolvedAscendancies.missing.join(', ')}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
