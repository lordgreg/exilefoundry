#!/usr/bin/env node
/**
 * Compiles the authored PoE 2 guide metadata into the small build list the
 * filter page renders. The browser must not import the full guides for a
 * dropdown, so only the fields the filter and compiler use are copied.
 *
 * The gear focus stays in the compiled preset families; a build only records
 * the family it belongs to.
 */
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { writeGenerated } from './lib/write-generated.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const PRESETS = resolve(ROOT, 'src/generated/poe2/presets.json');
const LEAGUE = resolve(ROOT, 'src/presets/poe2/league.yaml');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/filter-builds.json');

const REQUIRED = ['id', 'name', 'className', 'ascendancy', 'mainSkill', 'summary', 'family'];

const MINOR_WORDS = new Set(['a', 'an', 'and', 'of', 'on', 'the', 'to']);

const PHASE_ROOTS = {
  campaign: ['leveling'],
  maps: ['maps'],
  endgame: ['endgame'],
};

const FILTER_CLASS_BY_ITEM_CLASS = {
  Bow: 'Bows',
  Quiver: 'Quivers',
  Sceptre: 'Sceptres',
  Wand: 'Wands',
  'Two Hand Mace': 'Two Hand Maces',
  'One Hand Mace': 'One Hand Maces',
  'One Hand Sword': 'One Hand Swords',
  'Two Hand Sword': 'Two Hand Swords',
  'One Hand Axe': 'One Hand Axes',
  'Two Hand Axe': 'Two Hand Axes',
  Spear: 'Spears',
  Quarterstaff: 'Quarterstaves',
  Warstaff: 'Quarterstaves',
  Staff: 'Staves',
  Dagger: 'Daggers',
  Claw: 'Claws',
  Flail: 'Flails',
  Crossbow: 'Crossbows',
  Buckler: 'Bucklers',
  CrestShield: 'Crest Shields',
  TowerShield: 'Tower Shields',
  Targe: 'Targes',
  Focus: 'Foci',
  TrapTool: 'Traps',
  Talisman: 'Talismans',
  Helmet: 'Helmets',
  'Body Armour': 'Body Armours',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Amulet: 'Amulets',
  Belt: 'Belts',
  Ring: 'Rings',
  Jewel: 'Jewels',
  LifeFlask: 'Life Flasks',
  ManaFlask: 'Mana Flasks',
  UtilityFlask: 'Utility Flasks',
};

const ARMOUR_SLOT_CLASSES = {
  Helmet: 'Helmets',
  'Body Armour': 'Body Armours',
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

const PLACEHOLDER_CLASSES = {
  Quiver: 'Quivers',
  Sceptre: 'Sceptres',
  Spear: 'Spears',
  Talisman: 'Talismans',
  'Two Handed Mace': 'Two Hand Maces',
  'One Handed Mace': 'One Hand Maces',
  'One Hand Sword': 'One Hand Swords',
  'Two Hand Axe': 'Two Hand Axes',
  Quarterstaff: 'Quarterstaves',
  Crossbow: 'Crossbows',
  'Tower Shield': 'Tower Shields',
};

const PLACEHOLDER_PARTS = {
  Armour: 'str_armour',
  Evasion: 'dex_armour',
  'Energy Shield': 'int_armour',
};

function stripRarityPrefix(base) {
  return base.replace(/^(Rare|Magic|Normal)\s+/i, '');
}

function classOfItemClass(itemClass, classes, where) {
  const mapped = FILTER_CLASS_BY_ITEM_CLASS[itemClass];
  if (!mapped || !classes.has(mapped)) {
    throw new Error(`${where}: unsupported item class "${itemClass}"`);
  }
  return mapped;
}

function placeholderFocus(base, slot, classes, where) {
  const armour = /^(Armour|Evasion|Energy Shield)(?: and (Armour|Evasion|Energy Shield))? (Helmet|Body Armour|Gloves|Boots)$/.exec(base);
  if (armour) {
    const className = ARMOUR_SLOT_CLASSES[armour[3]];
    if (!classes.has(className)) throw new Error(`${where}: unsupported placeholder class "${className}"`);
    const tags = [PLACEHOLDER_PARTS[armour[1]], ...(armour[2] ? [PLACEHOLDER_PARTS[armour[2]]] : [])];
    const tag = tags.length === 1
      ? tags[0]
      : tags.includes('str_armour') && tags.includes('dex_armour')
        ? 'str_dex_armour'
        : tags.includes('str_armour') && tags.includes('int_armour')
          ? 'str_int_armour'
          : tags.includes('dex_armour') && tags.includes('int_armour')
            ? 'dex_int_armour'
            : undefined;
    return { itemClasses: [className], ...(tag ? { tags: [tag] } : {}) };
  }
  const className = PLACEHOLDER_CLASSES[base];
  if (className) {
    if (!classes.has(className)) throw new Error(`${where}: unsupported placeholder class "${className}"`);
    return { itemClasses: [className] };
  }
  if (ARMOUR_SLOT_CLASSES[slot]) {
    const tag = base === 'Energy Shield' ? 'int_armour' : undefined;
    if (tag) return { itemClasses: [ARMOUR_SLOT_CLASSES[slot]], tags: [tag] };
  }
  return undefined;
}

function uniqueSet(values) {
  return [...new Set(values)].sort();
}

function effectiveGearByPhase(guide) {
  const phases = { campaign: [], maps: [], endgame: [] };
  let current = [];
  for (const [root, phase] of [
    ['leveling', 'campaign'],
    ['maps', 'maps'],
    ['endgame', 'endgame'],
  ]) {
    for (const step of guide.steps?.[root]?.sub ?? []) {
      if (Array.isArray(guide.gear?.[step.id])) current = guide.gear[step.id];
      phases[phase].push(...current);
    }
  }
  return phases;
}

function compilePhaseFocus(gear, guide, items, family, classes) {
  if (gear.length === 0) return null;
  const inventoryBases = new Set();
  const weaponBases = new Set();
  const offhandBases = new Set();
  const armourBases = new Set();
  const weaponClasses = new Set();
  const offhandClasses = new Set();
  const armourClasses = new Set();
  const armourTags = new Set();
  const shieldTags = new Set();
  const fallbackGroups = new Map();
  let hasEquipment = false;
  const addFallback = (group) => {
    const key = JSON.stringify(group);
    fallbackGroups.set(key, group);
  };
  for (const item of gear) {
    const where = `${guide.id} ${item.slot} ${item.base}`;
    const rarity = String(item.rarity ?? '').toUpperCase();
    if (rarity === 'UNIQUE' || items.uniques[item.base]) continue;
    const base = stripRarityPrefix(item.base);
    const fact = items.bases[base];
    if (fact) {
      inventoryBases.add(base);
      const category = item.slot.startsWith('Weapon 1')
        ? 'weapon'
        : item.slot.startsWith('Weapon 2')
          ? 'offhand'
          : ARMOUR_SLOT_CLASSES[item.slot] ? 'armour' : 'other';
      if (category === 'other') continue;
      const className = classOfItemClass(fact.itemClass, classes, where);
      if (!['Amulets', 'Belts', 'Rings', 'Jewels', 'Life Flasks', 'Mana Flasks', 'Utility Flasks'].includes(className)) {
        hasEquipment = true;
      }
      if (category === 'weapon') {
        weaponBases.add(base);
        weaponClasses.add(className);
      } else if (category === 'offhand') {
        offhandBases.add(base);
        offhandClasses.add(className);
        if (fact.armourProfile && ARMOUR_PROFILE_TAGS[fact.armourProfile]) {
          shieldTags.add(ARMOUR_PROFILE_TAGS[fact.armourProfile]);
        }
      } else {
        armourBases.add(base);
        armourClasses.add(className);
        if (fact.armourProfile && ARMOUR_PROFILE_TAGS[fact.armourProfile]) {
          armourTags.add(ARMOUR_PROFILE_TAGS[fact.armourProfile]);
        }
      }
      continue;
    }
    const placeholder = placeholderFocus(base, item.slot, classes, where);
    if (placeholder) {
      hasEquipment = true;
      addFallback(placeholder);
      if (item.slot.startsWith('Weapon 1')) {
        for (const cls of placeholder.itemClasses) weaponClasses.add(cls);
      } else if (item.slot.startsWith('Weapon 2')) {
        for (const cls of placeholder.itemClasses) offhandClasses.add(cls);
      } else {
        for (const cls of placeholder.itemClasses) armourClasses.add(cls);
        for (const tag of placeholder.tags ?? []) armourTags.add(tag);
      }
      continue;
    }
    throw new Error(`${where}: unknown base type`);
  }
  if (!hasEquipment) return null;

  const selectedBases = inventoryBases;
  const usedClasses = new Set([
    ...weaponClasses,
    ...offhandClasses,
    ...armourClasses,
  ]);
  return {
    weaponBases: uniqueSet(weaponBases),
    offhandBases: uniqueSet(offhandBases),
    armourBases: uniqueSet(armourBases),
    weaponClasses: uniqueSet(weaponClasses),
    offhandClasses: uniqueSet(offhandClasses),
    armourClasses: uniqueSet(armourClasses),
    armourTags: uniqueSet(armourTags),
    shieldTags: uniqueSet(shieldTags),
    fallbackGroups: [...fallbackGroups.values()].sort((a, b) =>
      JSON.stringify(a).localeCompare(JSON.stringify(b))),
    excludedBases: uniqueSet((family.excludedBases ?? []).filter((name) => !selectedBases.has(name))),
    excludedMagicBases: uniqueSet((family.excludedMagicBases ?? []).filter((name) => !selectedBases.has(name))),
    excludedClasses: uniqueSet((family.excludedClasses ?? []).filter((name) => !usedClasses.has(name))),
  };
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

export function leadSentence(text) {
  const normalised = text.trim().replace(/\s+/g, ' ');
  const [first] = normalised.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return first || normalised;
}

/** Builds the filter's build list from the authored guides, families and league. */
export function compileFilterBuilds(guides, families, league, data = {}) {
  const familyIds = new Set(families.map(({ id }) => id));
  const familyById = new Map(families.map((family) => [family.id, family]));
  const items = data.items ?? { bases: {}, uniques: {} };
  const classes = new Set(data.classes ?? []);
  const ids = new Set();
  const builds = guides.map((guide, index) => {
    for (const key of REQUIRED) {
      if (typeof guide[key] !== 'string' || guide[key].trim() === '') {
        throw new Error(`build ${index + 1}: missing or invalid "${key}"`);
      }
    }
    if (ids.has(guide.id)) throw new Error(`duplicate build id "${guide.id}"`);
    ids.add(guide.id);
    if (!familyIds.has(guide.family)) {
      throw new Error(`build "${guide.id}": unknown family "${guide.family}"`);
    }
    const family = familyById.get(guide.family);
    const phaseGear = effectiveGearByPhase(guide);
    const phases = Object.fromEntries(
      Object.keys(PHASE_ROOTS).map((phase) => [
        phase,
        compilePhaseFocus(phaseGear[phase], guide, items, family, classes),
      ]),
    );
    return {
      id: guide.id,
      name: guide.name,
      className: guide.className,
      ascendancy: guide.ascendancy,
      mainSkill: guide.mainSkill,
      summary: leadSentence(guide.summary),
      familyId: guide.family,
      focus: { phases },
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

async function main() {
  const [files, presets, league, items, registry] = await Promise.all([
    readdir(BUILDS, { withFileTypes: true }),
    readFile(PRESETS, 'utf8').then(JSON.parse),
    readFile(LEAGUE, 'utf8').then(parse),
    readFile(resolve(ROOT, 'src/generated/poe2/items.json'), 'utf8').then(JSON.parse),
    readFile(resolve(ROOT, 'src/core/data/poe2-registry.json'), 'utf8').then(JSON.parse),
  ]);
  const guides = await Promise.all(
    files
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort()
      .map((name) => readFile(resolve(BUILDS, name), 'utf8').then(JSON.parse)),
  );
  const output = compileFilterBuilds(guides, presets.families ?? [], league, {
    items,
    classes: registry.classes ?? [],
  });
  const check = process.argv.includes('--check');
  const status = await writeGenerated(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, {
    check,
  });
  if (status === 'stale') process.exitCode = 1;
  console.log(`Compiled ${output.builds.length} PoE 2 filter build profiles to src/generated/poe2/filter-builds.json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  });
}
