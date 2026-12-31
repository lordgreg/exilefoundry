#!/usr/bin/env node
/**
 * Compiles the authored PoE 1 and PoE 2 guide gear into the shared build-filter
 * profile files. Both games use the same slot-based profile schema and the same
 * derivation; only the base facts, class names and placeholders are adapted per
 * game. The browser imports these small files for build-specific filter pages
 * without pulling in full guides.
 */
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { writeGenerated } from './lib/write-generated.mjs';
import {
  deriveBuildFilterFocus,
  itemSlotForGearSlot,
  poe2FilterClass,
} from '../src/core/builds/build-filter-profile.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const POE1_BUILDS = resolve(ROOT, 'src/builds-poe1');
const POE2_BUILDS = resolve(ROOT, 'src/builds-poe2');
const POE1_PRESETS = resolve(ROOT, 'src/generated/poe1/presets.json');
const POE2_PRESETS = resolve(ROOT, 'src/generated/poe2/presets.json');
const POE1_LEAGUE = resolve(ROOT, 'src/presets/poe1/league.yaml');
const POE2_LEAGUE = resolve(ROOT, 'src/presets/poe2/league.yaml');
const POE1_BASES = resolve(ROOT, 'src/core/data/base-types.json');
const POE2_ITEMS = resolve(ROOT, 'src/generated/poe2/items.json');
const POE2_REGISTRY = resolve(ROOT, 'src/core/data/poe2-registry.json');
const POE1_OUTPUT = resolve(ROOT, 'src/generated/poe1/filter-builds.json');
const POE2_OUTPUT = resolve(ROOT, 'src/generated/poe2/filter-builds.json');

const MINOR_WORDS = new Set(['a', 'an', 'and', 'of', 'on', 'the', 'to']);

const POE1_REQUIRED = [
  'id',
  'name',
  'class',
  'ascendancyId',
  'family',
  'mainSkill',
  'summary',
];
const POE2_REQUIRED = ['id', 'name', 'className', 'ascendancy', 'mainSkill', 'summary', 'family'];

const ACCESSORY_FILTER_CLASSES = new Set([
  'Amulets',
  'Belts',
  'Rings',
  'Jewels',
  'Life Flasks',
  'Mana Flasks',
  'Utility Flasks',
]);

const ARMOUR_SLOT_ITEM_CLASS = {
  Helmet: 'Helmet',
  'Body Armour': 'Body Armour',
  Gloves: 'Gloves',
  Boots: 'Boots',
};

const ARMOUR_PROFILE_TAGS = {
  armour: 'str_armour',
  es: 'int_armour',
  evasion: 'dex_armour',
  'armour-evasion': 'str_dex_armour',
  'armour-es': 'str_int_armour',
  'evasion-es': 'dex_int_armour',
};

const PLACEHOLDER_PARTS = {
  Armour: 'str_armour',
  Evasion: 'dex_armour',
  'Energy Shield': 'int_armour',
};

// Authored placeholder base names -> canonical RePoE item classes.
const PLACEHOLDER_ITEM_CLASSES = {
  Quiver: 'Quiver',
  Sceptre: 'Sceptre',
  Spear: 'Spear',
  Talisman: 'Talisman',
  'Two Handed Mace': 'Two Hand Mace',
  'One Handed Mace': 'One Hand Mace',
  'One Hand Sword': 'One Hand Sword',
  'Two Hand Axe': 'Two Hand Axe',
  Quarterstaff: 'Quarterstaff',
  Crossbow: 'Crossbow',
  'Tower Shield': 'TowerShield',
};

function stripRarityPrefix(base) {
  return base.replace(/^(Rare|Magic|Normal)\s+/i, '');
}

function leadSentence(text) {
  const normalised = text.trim().replace(/\s+/g, ' ');
  const [first] = normalised.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return first || normalised;
}

/** `conquerors-of-wraeclast` -> `Conquerors of Wraeclast`. */
export function leagueName(id) {
  return id
    .split('-')
    .filter(Boolean)
    .map((part, index) => {
      const word = part.toLowerCase();
      if (index > 0 && MINOR_WORDS.has(word)) return word;
      return `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`;
    })
    .join(' ');
}

function fileList(entries) {
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort();
}

function validateMetadata(guide, index, required, ids, where) {
  for (const key of required) {
    if (typeof guide[key] !== 'string' || guide[key].trim() === '') {
      throw new Error(`${where} ${index + 1}: missing or invalid "${key}"`);
    }
  }
  if (ids.has(guide.id)) throw new Error(`duplicate build id "${guide.id}"`);
  ids.add(guide.id);
}

function poe1Adapter(baseItems) {
  const baseMap = new Map(baseItems.map((item) => [item.name, item]));
  return {
    phaseByRoot: { leveling: 'leveling', maps: 'endgame', endgame: 'endgame' },
    phaseOrder: ['leveling', 'endgame'],
    phaseRequiresEquipment: false,
    exclusionScope: 'equipment',
    resolveItem(item) {
      const fact = baseMap.get(item.base);
      if (!fact) return { kind: 'skip' };
      return {
        kind: 'base',
        name: fact.name,
        itemClass: fact.itemClass,
        tags: fact.tags,
      };
    },
    filterClassFor(itemClass) {
      return itemClass;
    },
  };
}

function poe1Baseline(guide, presets) {
  const ascendancy = presets.ascendancies?.find(({ id }) => id === guide.ascendancyId);
  if (!ascendancy) {
    throw new Error(`build "${guide.id}": unknown ascendancy "${guide.ascendancyId}"`);
  }
  const family = presets.families?.find(({ id }) => id === ascendancy.defaultFamily);
  if (!family) {
    throw new Error(`ascendancy "${ascendancy.id}": unknown family "${ascendancy.defaultFamily}"`);
  }
  return {
    excludedBases: ascendancy.excludedBases ?? family.excludedBases ?? [],
    excludedMagicBases: ascendancy.excludedMagicBases ?? family.excludedMagicBases ?? [],
    excludedClasses: ascendancy.excludedClasses ?? family.excludedClasses ?? [],
  };
}

/** Builds the shared PoE 1 filter profile list from guides, presets and league. */
export function compilePoe1FilterBuilds(guides, presets, league, data = {}) {
  const adapter = poe1Adapter(data.baseItems ?? []);
  const familyIds = new Set((presets.families ?? []).map(({ id }) => id));
  const ascendancyNames = new Map(
    (presets.ascendancies ?? []).map(({ id, name }) => [id, name]),
  );
  const ids = new Set();
  const builds = guides.map((guide, index) => {
    validateMetadata(guide, index, POE1_REQUIRED, ids, 'build');
    if (!familyIds.has(guide.family)) {
      throw new Error(`build "${guide.id}": unknown family "${guide.family}"`);
    }
    return {
      id: guide.id,
      name: guide.name,
      className: guide.class,
      ascendancy: ascendancyNames.get(guide.ascendancyId) ?? guide.ascendancyId,
      mainSkill: guide.mainSkill,
      summary: leadSentence(guide.summary),
      familyId: guide.family,
      focus: deriveBuildFilterFocus(guide, adapter, poe1Baseline(guide, presets)),
    };
  });
  return {
    schemaVersion: 1,
    game: 'poe1',
    ...(league?.league
      ? {
          league: {
            id: league.league,
            name: league.seasons?.[league.league] ?? leagueName(league.league),
          },
        }
      : {}),
    builds,
  };
}

function classOfItemClass(itemClass, classes, where) {
  if (typeof itemClass !== 'string' || itemClass === '') {
    throw new Error(`${where}: unsupported item class "${itemClass}"`);
  }
  const mapped = poe2FilterClass(itemClass);
  if (!classes.has(mapped)) {
    throw new Error(`${where}: unsupported item class "${itemClass}"`);
  }
  return mapped;
}

function placeholderFocus(base, slot, classes, where) {
  const armour = /^(Armour|Evasion|Energy Shield)(?: and (Armour|Evasion|Energy Shield))? (Helmet|Body Armour|Gloves|Boots)$/.exec(base);
  if (armour) {
    const canonical = armour[3];
    classOfItemClass(canonical, classes, where);
    const tags = [
      PLACEHOLDER_PARTS[armour[1]],
      ...(armour[2] ? [PLACEHOLDER_PARTS[armour[2]]] : []),
    ];
    const tag = tags.length === 1
      ? tags[0]
      : tags.includes('str_armour') && tags.includes('dex_armour')
        ? 'str_dex_armour'
        : tags.includes('str_armour') && tags.includes('int_armour')
          ? 'str_int_armour'
          : tags.includes('dex_armour') && tags.includes('int_armour')
            ? 'dex_int_armour'
            : undefined;
    return { itemClass: canonical, ...(tag ? { tags: [tag] } : {}) };
  }
  const canonical = PLACEHOLDER_ITEM_CLASSES[base];
  if (canonical) {
    classOfItemClass(canonical, classes, where);
    return { itemClass: canonical };
  }
  const armourClass = ARMOUR_SLOT_ITEM_CLASS[slot];
  if (armourClass && base === 'Energy Shield') {
    return { itemClass: armourClass, tags: ['int_armour'] };
  }
  return undefined;
}

function poe2Adapter(items, registry) {
  const itemClasses = new Set(registry.classes ?? []);
  return {
    phaseByRoot: { leveling: 'campaign', maps: 'maps', endgame: 'endgame' },
    phaseOrder: ['campaign', 'maps', 'endgame'],
    phaseRequiresEquipment: true,
    exclusionScope: 'inventory',
    resolveItem(item, where) {
      const rarity = String(item.rarity ?? '').toUpperCase();
      if (rarity === 'UNIQUE' || items.uniques?.[item.base]) return { kind: 'skip' };
      const base = stripRarityPrefix(item.base);
      const fact = items.bases?.[base];
      if (fact) {
        const itemSlot = itemSlotForGearSlot(item.slot);
        const category = itemSlot === 'weapon'
          ? 'weapon'
          : itemSlot === 'offhand'
            ? 'offhand'
            : itemSlot && ['helmet', 'body', 'gloves', 'boots'].includes(itemSlot)
              ? 'armour'
              : 'other';
        let equipment = false;
        if (category !== 'other') {
          const className = classOfItemClass(fact.itemClass, itemClasses, where);
          equipment = !ACCESSORY_FILTER_CLASSES.has(className);
        }
        const tag = fact.armourProfile && ARMOUR_PROFILE_TAGS[fact.armourProfile];
        return {
          kind: 'base',
          name: base,
          itemClass: fact.itemClass,
          ...(tag ? { tags: [tag] } : {}),
          equipment,
        };
      }
      const placeholder = placeholderFocus(base, item.slot, itemClasses, where);
      if (!placeholder) throw new Error(`${where}: unknown base type`);
      return {
        kind: 'placeholder',
        itemClass: placeholder.itemClass,
        ...(placeholder.tags ? { tags: placeholder.tags } : {}),
      };
    },
    filterClassFor(itemClass) {
      return poe2FilterClass(itemClass);
    },
    filterClassForBaseName(name) {
      const fact = items.bases?.[name];
      return fact
        ? classOfItemClass(fact.itemClass, itemClasses, name)
        : undefined;
    },
  };
}

/** Builds the shared PoE 2 filter profile list from guides, presets and league. */
export function compilePoe2FilterBuilds(guides, presets, league, data = {}) {
  const adapter = poe2Adapter(data.items ?? { bases: {}, uniques: {} }, data.registry ?? {});
  const familyById = new Map((presets.families ?? []).map((family) => [family.id, family]));
  const ids = new Set();
  const builds = guides.map((guide, index) => {
    validateMetadata(guide, index, POE2_REQUIRED, ids, 'build');
    const family = familyById.get(guide.family);
    if (!family) throw new Error(`build "${guide.id}": unknown family "${guide.family}"`);
    return {
      id: guide.id,
      name: guide.name,
      className: guide.className,
      ascendancy: guide.ascendancy,
      mainSkill: guide.mainSkill,
      summary: leadSentence(guide.summary),
      familyId: guide.family,
      focus: deriveBuildFilterFocus(guide, adapter, {
        excludedBases: family.excludedBases ?? [],
        excludedMagicBases: family.excludedMagicBases ?? [],
        excludedClasses: family.excludedClasses ?? [],
      }),
    };
  });
  return {
    schemaVersion: 1,
    game: 'poe2',
    ...(league?.league
      ? { league: { id: league.league, name: leagueName(league.league) } }
      : {}),
    builds,
  };
}

async function readGuides(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return Promise.all(
    fileList(entries).map((name) =>
      readFile(resolve(directory, name), 'utf8').then(JSON.parse)),
  );
}

async function main() {
  const [
    poe1Guides,
    poe2Guides,
    poe1Presets,
    poe2Presets,
    poe1League,
    poe2League,
    poe1BaseData,
    poe2Items,
    poe2Registry,
  ] = await Promise.all([
    readGuides(POE1_BUILDS),
    readGuides(POE2_BUILDS),
    readFile(POE1_PRESETS, 'utf8').then(JSON.parse),
    readFile(POE2_PRESETS, 'utf8').then(JSON.parse),
    readFile(POE1_LEAGUE, 'utf8').then(parse),
    readFile(POE2_LEAGUE, 'utf8').then(parse),
    readFile(POE1_BASES, 'utf8').then(JSON.parse),
    readFile(POE2_ITEMS, 'utf8').then(JSON.parse),
    readFile(POE2_REGISTRY, 'utf8').then(JSON.parse),
  ]);
  const poe1Output = compilePoe1FilterBuilds(poe1Guides, poe1Presets, poe1League, {
    baseItems: poe1BaseData.items ?? [],
  });
  const poe2Output = compilePoe2FilterBuilds(poe2Guides, poe2Presets, poe2League, {
    items: poe2Items,
    registry: poe2Registry,
  });
  const check = process.argv.includes('--check');
  const [poe1Status, poe2Status] = await Promise.all([
    writeGenerated(POE1_OUTPUT, `${JSON.stringify(poe1Output, null, 2)}\n`, { check }),
    writeGenerated(POE2_OUTPUT, `${JSON.stringify(poe2Output, null, 2)}\n`, { check }),
  ]);
  if (poe1Status === 'stale' || poe2Status === 'stale') process.exitCode = 1;
  console.log(
    `Compiled ${poe1Output.builds.length} PoE 1 and ${poe2Output.builds.length} PoE 2 filter build profiles`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  });
}
