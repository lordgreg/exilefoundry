#!/usr/bin/env node
/**
 * Compiles YAML presets into JSON and validates them.
 *
 * YAML is the editable source; the browser only ever imports the generated
 * JSON. Run with `npm run presets:build:poe1`; `npm test` and `npm run build` do it
 * automatically.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { failWhenStale, writeGenerated } from './lib/write-generated.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PRESETS = resolve(ROOT, 'src/presets/poe1/filter');
const OUT = resolve(ROOT, 'src/generated/poe1/presets.json');

const readYaml = async (path) =>
  parse(await readFile(resolve(PRESETS, path), 'utf8'));
const readJson = async (path) =>
  JSON.parse(await readFile(resolve(ROOT, path), 'utf8'));

const errors = [];

const familiesDoc = await readYaml('group-families.yaml');
const ascendanciesDoc = await readYaml('group-ascendancies.yaml');
const overridesDoc = await readYaml('global-presets.yaml');

// Cross-file checks that a JSON Schema cannot express.
const familyIds = new Set(familiesDoc.families?.map((family) => family.id));

for (const ascendancy of ascendanciesDoc.ascendancies ?? []) {
  if (!familyIds.has(ascendancy.defaultFamily)) {
    errors.push(
      `group-ascendancies.yaml: ${ascendancy.id} defaultFamily "${ascendancy.defaultFamily}" does not exist`,
    );
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}

// The economy snapshot stays exactly what poe.ninja returned. Hand-written
// overrides are merged here, so the browser reads one compiled file and a bad
// override fails the build instead of shipping silently.
//
// An override is authored data, not a market lookup: poe.ninja drops a listing
// when nobody trades the item, so a hand-written floor must keep working when
// its fetched tier disappears. Validate the name against the base-type
// registry instead, which is what the emitted filter actually needs.
const economy = await readJson('src/generated/poe1/economy.json');
const knownBaseTypes = new Set((await readJson('src/core/data/known-base-types.json')).names);

const overrideErrors = [];
for (const [category, values] of Object.entries(overridesDoc.tiers ?? {})) {
  const tiers = economy.tiers?.[category];
  if (!tiers) {
    overrideErrors.push(`global-presets.yaml: unknown category "${category}"`);
    continue;
  }
  for (const [name, tier] of Object.entries(values ?? {})) {
    if (!knownBaseTypes.has(name)) {
      overrideErrors.push(`global-presets.yaml: "${name}" is not a known base type`);
      continue;
    }
    if (![1, 2, 3].includes(tier)) {
      overrideErrors.push(
        `global-presets.yaml: ${category}/${name} has tier ${tier}, expected 1-3`,
      );
      continue;
    }
    tiers[name] = tier;
  }
}

// Overrides may add a name the snapshot dropped, so re-sort every category to
// keep the compiled preset hash stable.
for (const [category, tiers] of Object.entries(economy.tiers ?? {})) {
  economy.tiers[category] = Object.fromEntries(
    Object.entries(tiers).sort(([a], [b]) => a.localeCompare(b)),
  );
}
if (overrideErrors.length > 0) {
  for (const error of overrideErrors) console.error(`error: ${error}`);
  process.exit(1);
}

const base = {
  schemaVersion: 1,
  families: familiesDoc.families,
  ascendancies: ascendanciesDoc.ascendancies,
  economy: {
    league: economy.league,
    fetchedAt: economy.fetchedAt,
    source: economy.source,
    divineChaos: economy.divineChaos,
    tiers: economy.tiers,
  },
};
const version = createHash('sha256')
  .update(JSON.stringify(base))
  .digest('hex')
  .slice(0, 12);
const output = { ...base, version };

const check = process.argv.includes('--check');
const readRootYaml = async (path) => parse(await readFile(resolve(ROOT, path), 'utf8'));

const league = await readRootYaml('src/presets/poe1/league.yaml');
const viscera = await readRootYaml('src/presets/poe1/viscera.yaml');
const questRewards = await readRootYaml('src/presets/poe1/quest-rewards.yaml');
const gearProfilesDoc = await readRootYaml('src/presets/poe1/gear/profiles.yaml');
const gearBudgets = await readRootYaml('src/presets/poe1/gear/budgets.yaml');
const pantheon = await readRootYaml('src/presets/poe1/pantheon.yaml');
const ascendanciesFull = await readRootYaml('src/presets/poe1/ascendancies.yaml');

const WICKERMAN_STEPS = ['leveling', 'maps', 'bossing'];
const WICKERMAN_SLOTS = ['head', 'torso', 'upperLimb', 'lowerLimb'];
const visceraByName = new Map((viscera.items ?? []).map((item) => [item.name, item]));
const wickermanProfiles = {};
for (const profileId of Object.keys(viscera.profiles ?? {}).sort()) {
  const profile = viscera.profiles[profileId];
  const steps = {};
  for (const step of WICKERMAN_STEPS) {
    const picks = profile[step];
    if (!picks) throw new Error(`wickerman profile "${profileId}" is missing ${step}`);
    const slotPicks = {};
    for (const slot of WICKERMAN_SLOTS) {
      const pick = picks[slot];
      if (!pick) throw new Error(`wickerman ${profileId}/${step} is missing ${slot}`);
      const item = visceraByName.get(pick.item);
      if (!item) throw new Error(`wickerman item "${pick.item}" is not in viscera.yaml`);
      if (item.slot !== slot) throw new Error(`wickerman item "${pick.item}" is ${item.slot}, not ${slot}`);
      const effect = item.tiers?.[pick.tier];
      if (!effect) throw new Error(`wickerman item "${pick.item}" has no ${pick.tier} tier`);
      slotPicks[slot] = {
        name: item.name,
        tier: pick.tier,
        effect,
        source: item.source,
        area: item.area,
        ...(pick.note ? { note: pick.note } : {}),
      };
    }
    steps[step] = slotPicks;
  }
  wickermanProfiles[profileId] = { profile: profileId, steps };
}

const gemKey = (item) => item.replace(/ Support$/, '');
const addRoute = (map, name, route) => {
  const key = gemKey(name);
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(route);
};
const questRewardsByGem = new Map();
const vendorRewardsByGem = new Map();
for (const quest of questRewards.quests ?? []) {
  for (const reward of quest.rewards ?? []) {
    if (reward.kind !== 'gem') continue;
    addRoute(questRewardsByGem, reward.item, {
      act: quest.act,
      quest: quest.name,
      classes: reward.classes ?? [],
    });
  }
  for (const vendor of quest.vendor ?? []) {
    if (vendor.kind !== 'gem') continue;
    addRoute(vendorRewardsByGem, vendor.item, {
      act: quest.act,
      quest: quest.name,
      npc: vendor.npc,
      classes: vendor.classes ?? [],
    });
  }
}
const byAct = (a, b) => a.act - b.act || a.quest.localeCompare(b.quest);
for (const routes of questRewardsByGem.values()) routes.sort(byAct);
for (const routes of vendorRewardsByGem.values()) routes.sort(byAct);
const sortMap = (map) => Object.fromEntries([...map.entries()].sort(([a], [b]) => a.localeCompare(b)));
const support = {
  season: {
    league: league.league,
    patch: league.patch,
    startsAt: league.startsAt,
    seasons: league.seasons,
  },
  budgets: gearBudgets,
  gearProfiles: gearProfilesDoc.profiles ?? {},
  gemSources: {
    divineFont: [...(questRewards.divineFont ?? [])].sort(),
    questRewards: sortMap(questRewardsByGem),
    vendorRewards: sortMap(vendorRewardsByGem),
  },
  wickermanProfiles,
};

const outputs = [
  [OUT, `${JSON.stringify(output, null, 2)}\n`],
  [resolve(ROOT, 'src/generated/poe1/pantheon.json'), `${JSON.stringify(pantheon, null, 2)}\n`],
  [resolve(ROOT, 'src/generated/poe1/ascendancies-full.json'), `${JSON.stringify(ascendanciesFull, null, 2)}\n`],
  [resolve(ROOT, 'src/generated/poe1/build-support.json'), `${JSON.stringify(support, null, 2)}\n`],
];
const results = [];
for (const [path, content] of outputs) {
  results.push(await writeGenerated(path, content, { check }));
}
failWhenStale(results);

console.log(
  `Compiled ${output.families.length} families and ${output.ascendancies.length} ascendancies to src/generated/poe1/presets.json`,
);
console.log(`Preset version ${version}`);
