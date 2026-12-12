#!/usr/bin/env node
/**
 * Refreshes the PoE 2 filter registry from the wiki item classes and the
 * poe.ninja currency snapshot.
 *
 *   node scripts/refresh-registry-poe2.mjs
 *   node scripts/refresh-registry-poe2.mjs --check
 *
 * Client-probed entries are preserved. New wiki or poe.ninja names are added
 * as `clientLoad: not-tested` so the registry never claims evidence it does
 * not have. The script then regenerates `src/core/data/poe2-registry.json`.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REVIEW = resolve(ROOT, 'src/core/data/poe2-registry-review.json');
const REGISTRY = resolve(ROOT, 'src/core/data/poe2-registry.json');
const ECONOMY = resolve(ROOT, 'src/generated/poe2/economy.json');
const WIKI_URL = 'https://www.poe2wiki.net/wiki/Special:CargoExport';
const PARSER_VERSION = 1;
const USER_AGENT = 'ExileFoundry/0.1 (+https://exilefoundry.app)';

/** Wiki item class -> filter item class. Only reviewed mappings are applied. */
const WIKI_CLASS_MAP = {
  Amulet: 'Amulets',
  Belt: 'Belts',
  'Body Armour': 'Body Armours',
  Boots: 'Boots',
  Bow: 'Bows',
  Buckler: 'Bucklers',
  Charm: 'Charms',
  Claw: 'Claws',
  Crossbow: 'Crossbows',
  Dagger: 'Daggers',
  Flail: 'Flails',
  Focus: 'Foci',
  Gloves: 'Gloves',
  Helmet: 'Helmets',
  Jewel: 'Jewels',
  'Life Flask': 'Life Flasks',
  'Mana Flask': 'Mana Flasks',
  'One Hand Axe': 'One Hand Axes',
  'One Hand Mace': 'One Hand Maces',
  'One Hand Sword': 'One Hand Swords',
  Quarterstaff: 'Quarterstaves',
  Quiver: 'Quivers',
  Relic: 'Relics',
  Ring: 'Rings',
  Sceptre: 'Sceptres',
  Shield: 'Shields',
  Spear: 'Spears',
  Staff: 'Staves',
  Talisman: 'Talismans',
  Trap: 'Traps',
  'Two Hand Axe': 'Two Hand Axes',
  'Two Hand Mace': 'Two Hand Maces',
  'Two Hand Sword': 'Two Hand Swords',
  Wand: 'Wands',
  Waystone: 'Waystones',
  Augment: 'Augment',
  'Quest Item': 'Quest Items',
  'Currency Item': 'Stackable Currency',
  'Uncut Skill Gem': 'Uncut Skill Gems',
  'Uncut Spirit Gem': 'Uncut Spirit Gems',
  'Uncut Support Gem': 'Uncut Support Gems',
};

const hash = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function wikiClasses() {
  const params = new URLSearchParams({
    tables: 'items',
    fields: 'class,class_id=classId',
    'group by': 'class',
    limit: '500',
    format: 'json',
  });
  const response = await fetch(`${WIKI_URL}?${params}`, {
    headers: { 'user-agent': USER_AGENT },
  });
  if (!response.ok) {
    throw new Error(`${WIKI_URL}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export function mergeRegistry(review, { classes, currencyNames }) {
  const next = structuredClone(review);
  const existingClasses = new Set(next.classes.map(({ name }) => name));
  const existingBases = new Set(next.bases.map(({ name }) => name));
  const removedClasses = new Set((next.removedClasses ?? []).map(({ name }) => name));
  const removedBases = new Set((next.removedBases ?? []).map(({ name }) => name));
  for (const name of [...classes].sort()) {
    if (existingClasses.has(name) || removedClasses.has(name)) continue;
    next.classes.push({
      sourceId: null,
      name,
      probe: null,
      clientLoad: 'not-tested',
      clientMatch: 'not-tested',
      note: 'PoE 2 wiki item class; not client-probed.',
    });
  }
  for (const name of [...currencyNames].sort()) {
    if (existingBases.has(name) || removedBases.has(name)) continue;
    next.bases.push({
      sourceId: null,
      name,
      probe: null,
      clientLoad: 'not-tested',
      clientMatch: 'not-tested',
      note: 'poe.ninja PoE 2 currency name; not client-probed.',
    });
  }
  next.classes.sort((a, b) => a.name.localeCompare(b.name));
  next.bases.sort((a, b) => a.name.localeCompare(b.name));
  return next;
}

export function registryHash(review) {
  return hash({
    classes: review.classes.map(({ name }) => name).sort(),
    bases: review.bases.map(({ name }) => name).sort(),
  });
}

async function main() {
  const check = process.argv.includes('--check');
  const [review, economy, rows] = await Promise.all([
    readFile(REVIEW, 'utf8').then(JSON.parse),
    readFile(ECONOMY, 'utf8').then(JSON.parse),
    wikiClasses(),
  ]);
  const mappedClasses = [
    ...new Set(rows.map(({ class: name }) => WIKI_CLASS_MAP[name]).filter(Boolean)),
  ];
  const currencyNames = Object.keys(economy.tiers.currency);
  const merged = mergeRegistry(review, {
    classes: mappedClasses,
    currencyNames,
  });
  const source = {
    kind: 'poe2wiki+poe-ninja',
    wikiUrl: WIKI_URL,
    economy: 'src/generated/poe2/economy.json',
    fetchedAt: new Date().toISOString(),
    parserVersion: PARSER_VERSION,
    rows: { wikiClasses: rows.length, currencyNames: currencyNames.length },
    sha256: registryHash(merged),
  };
  const output = { ...merged, source };
  if (check) {
    console.log(
      JSON.stringify(
        {
          changed: review.source?.sha256 !== source.sha256,
          previous: review.source?.sha256 ?? null,
          current: source.sha256,
          classes: merged.classes.length,
          bases: merged.bases.length,
          rows: source.rows,
        },
        null,
        2,
      ),
    );
    return;
  }
  await writeFile(REVIEW, `${JSON.stringify(output, null, 2)}\n`);
  const registry = execFileSync(process.execPath, [resolve(ROOT, 'scripts/extract-repoe-poe2.mjs')], {
    encoding: 'utf8',
  });
  await writeFile(REGISTRY, registry);
  console.log(
    `Wrote ${merged.classes.length} classes and ${merged.bases.length} bases; ` +
      `${source.rows.wikiClasses} wiki class rows and ${source.rows.currencyNames} currency names.`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
