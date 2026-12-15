#!/usr/bin/env node
/**
 * Build the guide gear fact table from the pinned RePoE PoE 2 export.
 *
 *   node scripts/extract-poe2-items.mjs
 *   node scripts/extract-poe2-items.mjs --base /path/base_items.json --unique /path/uniques.json
 *
 * The generated JSON is committed. It gives the base-type and unique-item
 * identity used to validate authored gear; modifiers remain authored and are
 * not measured. This is a maintenance command, not part of `npm test` or deploy.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { writeGenerated } from './lib/write-generated.mjs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPinnedJson } from './extract-repoe-poe2.mjs';
import PIN from '../src/core/data/poe2-facts-pin.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/items.json');

export const SOURCE = Object.freeze({
  repository: 'repoe-fork/poe2',
  commit: PIN.dataCommit,
  dataExport: PIN.dataExport,
  files: {
    bases: { path: 'data/base_items.json', sha256: PIN.baseItemsSha256 },
    uniques: { path: 'data/uniques.json', sha256: PIN.uniquesSha256 },
  },
});

function fail(message) {
  throw new Error(message);
}

async function readSource(path, expectedHash, fallbackPath) {
  if (!path) return fetchPinnedJson(fallbackPath, expectedHash, PIN.dataCommit);
  const bytes = await readFile(path);
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expectedHash) {
    fail(`${path} SHA-256 mismatch: expected ${expectedHash}, got ${digest}`);
  }
  return JSON.parse(bytes.toString('utf8'));
}

function byName(records, project) {
  const out = new Map();
  for (const record of Object.values(records)) {
    const name = record?.name;
    if (!name) continue;
    if (out.has(name)) continue;
    out.set(name, project(record));
  }
  return Object.fromEntries([...out].sort(([a], [b]) => a.localeCompare(b)));
}

// The upstream item class collapses some unique weapon families and charms.
// Preserve that class for validation; derive the more specific art category
// from the pinned visual-identity metadata, not localized item names.
function artworkFacts(record) {
  const artPath = record.visual_identity?.dds_file ?? '';
  const itemClass = record.item_class;
  const weaponHand = artPath.includes('/TwoHandWeapons/') ? 'Two'
    : artPath.includes('/OneHandWeapons/') ? 'One' : undefined;
  const artClass = (itemClass === 'Sword' || itemClass === 'Mace') && weaponHand
    ? `${weaponHand} Hand ${itemClass}`
    : itemClass === 'UtilityFlask' && artPath.includes('/Charms/') ? 'Charm' : undefined;
  const properties = record.properties;
  const armourProfile = properties && ['Helmet', 'Body Armour', 'Gloves', 'Boots'].includes(itemClass)
    ? [['armour', 'armour'], ['evasion', 'evasion'], ['energy_shield', 'es']]
      .filter(([property]) => properties[property]?.max > 0)
      .map(([, profile]) => profile).join('-')
    : undefined;
  return {
    ...(artClass ? { artClass } : {}),
    ...(armourProfile ? { armourProfile } : {}),
  };
}

function main() {
  const check = process.argv.includes('--check');
  const args = process.argv.slice(2);
  let basePath = null;
  let uniquePath = null;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--check') continue;
    if (args[index] === '--base') basePath = resolve(args[++index] ?? '');
    else if (args[index] === '--unique') uniquePath = resolve(args[++index] ?? '');
    else fail(`Unknown argument: ${args[index]}`);
  }

  return Promise.all([
    readSource(basePath, SOURCE.files.bases.sha256, SOURCE.files.bases.path),
    readSource(uniquePath, SOURCE.files.uniques.sha256, SOURCE.files.uniques.path),
  ]).then(async ([baseItems, uniques]) => {
    const output = {
      schemaVersion: 1,
      game: 'poe2',
      gameVersion: PIN.dataExport.split('.').slice(0, 3).join('.'),
      source: {
        ...SOURCE,
        scope: `Every base item and unique item in the pinned RePoE ${PIN.dataExport} export.`,
      },
      bases: byName(baseItems, (record) => ({
        itemClass: record.item_class ?? null,
        dropLevel: Number.isFinite(record.drop_level) ? record.drop_level : null,
        ...artworkFacts(record),
      })),
      uniques: byName(uniques, (record) => ({
        itemClass: record.item_class ?? null,
        ...artworkFacts(record),
      })),
    };
    const status = await writeGenerated(
      OUTPUT,
      `${JSON.stringify(output, null, 2)}\n`,
      { check },
    );
    if (status === 'stale') process.exitCode = 1;
    console.log(
      `Wrote ${Object.keys(output.bases).length} base items and ` +
      `${Object.keys(output.uniques).length} uniques to ${OUTPUT}`,
    );
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
