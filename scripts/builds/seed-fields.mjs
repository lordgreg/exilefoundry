/**
 * Seed-derived build fields, shared by the compiler and the verifier.
 *
 * `builds:build` writes these fields; `builds:verify` re-derives them after a
 * mechanics edit so the normal edit → verify → sign order cannot sign or index
 * against stale seed data. PoB-measured fields (measurements, tree, PoB, pipeline) stay
 * owned by verify.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { canonicalRatings } from '../../src/core/builds/ratings.ts';
import { mechanicsOf } from '../../src/core/builds/seedHash.ts';
import { resolveSteps } from '../../src/core/builds/steps.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const presetsDir = resolve(root, 'src/presets/poe1');

const gemLevels = JSON.parse(
  readFileSync(resolve(root, 'src/generated/gem-levels.json'), 'utf8'),
).gems;
export const gearProfiles =
  parse(readFileSync(resolve(presetsDir, 'gear/profiles.yaml'), 'utf8')).profiles ?? {};
export const budgets = parse(readFileSync(resolve(presetsDir, 'gear/budgets.yaml'), 'utf8'));
const viscera = parse(readFileSync(resolve(presetsDir, '3_30-viscera.yaml'), 'utf8'));
const questRewards = parse(
  readFileSync(resolve(presetsDir, 'quest-rewards.yaml'), 'utf8'),
);
const divineFont = new Set(questRewards.divineFont ?? []);
const questRewardsByGem = new Map();
const vendorRewardsByGem = new Map();
const gemKey = (item) => item.replace(/ Support$/, '');
const addRoute = (map, name, route) => {
  const key = gemKey(name);
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(route);
};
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
const visceraByName = new Map((viscera.items ?? []).map((item) => [item.name, item]));
const WICKERMAN_STEPS = ['leveling', 'maps', 'bossing'];
const WICKERMAN_SLOTS = ['head', 'torso', 'upperLimb', 'lowerLimb'];
const groupBuilds = parse(
  readFileSync(resolve(root, 'src/presets/poe1/filter/group-builds.yaml'), 'utf8'),
);
const leaguesById = new Map(
  (groupBuilds.leagues ?? []).map((entry) => [
    entry.id,
    { id: entry.id, name: entry.name ?? entry.id },
  ]),
);
const gemLevel1 = (name) => gemLevels[name]?.levels?.[1];
const gemName = (gem) => (typeof gem === 'string' ? gem : gem.name);
const baseItems = new Map(
  JSON.parse(
    readFileSync(resolve(root, 'src/core/data/base-types.json'), 'utf8'),
  ).items.map((item) => [item.name, item]),
);


const ARMOUR_SLOTS = new Set(['helmet', 'body', 'gloves', 'boots']);
const DEFENCE_TAGS = new Set([
  'int_armour',
  'str_armour',
  'dex_armour',
  'str_int_armour',
  'str_dex_armour',
  'dex_int_armour',
]);

/**
 * A build's filter is generated from the gear the PoB measurements used, not from
 * the ascendancy default. The seed may still override a slot (D15), but a slot
 * the seed leaves out is derived from the same profiles and budgets the
 * verifier used, so a build can never publish a filter that hides its own gear.
 */
export function deriveGearFilter(seed) {
  const profile = gearProfiles[seed.gearProfile ?? 'caster'] ?? {};
  const collected = new Map();
  let offhandRemoved = false;
  const add = (slot, baseName) => {
    if (!baseName) return;
    if (!collected.has(slot)) collected.set(slot, new Set());
    collected.get(slot).add(baseName);
  };
  const budgetIds = new Set(
    Object.values(seed.steps ?? {})
      .flatMap((root) => root.sub ?? [])
      .map((step) => step.budget)
      .filter(Boolean),
  );
  for (const budgetId of budgetIds) {
    const budget = budgets[budgetId];
    if (!budget) continue;
    const override = profile[budgetId] ?? {};
    const slots = { ...(budget.slots ?? {}), ...(override.slots ?? {}) };
    for (const slot of ['weapon', 'helmet', 'body', 'gloves', 'boots', 'belt', 'amulet']) {
      const spec = slots[slot];
      if (spec) add(slot, spec.base);
    }
    for (const ring of ['ring1', 'ring2']) {
      const spec = slots[ring];
      if (spec) add('ring', spec.base);
    }
    if (slots.offhand === null) offhandRemoved = true;
    else if (slots.offhand) add('offhand', slots.offhand.base);
    const jewel = override.jewels ?? budget.jewels ?? {};
    if ((jewel.count ?? 0) > 0) add('jewel', jewel.base ?? 'Ghastly Eye Jewel');
  }
  const slots = {};
  for (const [slot, names] of collected) {
    const items = [...names].map((name) => baseItems.get(name)).filter(Boolean);
    if (items.length === 0) continue;
    const itemClasses = [...new Set(items.map((item) => item.itemClass))].sort();
    const tags = new Set();
    if (ARMOUR_SLOTS.has(slot) || slot === 'offhand') {
      for (const item of items) {
        for (const tag of item.tags) {
          if (DEFENCE_TAGS.has(tag)) tags.add(tag);
        }
      }
    }
    if (slot === 'jewel') {
      for (const item of items) {
        for (const tag of item.tags) {
          if (tag === 'abyss_jewel') continue;
          if (
            tag.startsWith('abyss_jewel_') ||
            ['strjewel', 'dexjewel', 'intjewel'].includes(tag)
          ) {
            tags.add(tag);
          }
        }
      }
    }
    slots[slot] = {
      itemClasses,
      ...(tags.size > 0 ? { tags: [...tags].sort() } : {}),
    };
  }
  if (offhandRemoved) slots.offhand = null;
  const explicit = seed.filter?.slots ?? {};
  return { slots: { ...slots, ...explicit } };
}

/** A bracket is a promise about what you can have at that level. */
function checkAvailability(seed) {
  if (!seed.leveling) return;
  for (const bracket of seed.leveling.brackets) {
    for (const group of bracket.skillGroups ?? []) {
      for (const gem of group.gems) {
        const name = gemName(gem);
        const required = gemLevel1(name);
        if (required === undefined) {
          throw new Error(`unknown gem "${name}" in ${bracket.until}/${group.slot}`);
        }
        if (required > bracket.until) {
          throw new Error(`${name} needs level ${required}, but ${bracket.until} lists it`);
        }
      }
    }
    for (const flask of bracket.flasks ?? []) {
      const base = baseItems.get(flask.name);
      if (!base) throw new Error(`unknown flask "${flask.name}" in ${bracket.until}`);
      if ((base.dropLevel ?? 1) > bracket.until) {
        throw new Error(
          `${flask.name} drops from level ${base.dropLevel}, but ${bracket.until} lists it`,
        );
      }
    }
  }
}

/** A swap may not name a gem the character cannot hold, or a gem never used. */
function checkSwaps(seed) {
  if (!seed.leveling) return;
  const swaps = seed.leveling.swaps ?? [];
  if (swaps.length === 0) return;
  const bracketGems = new Set();
  for (const bracket of seed.leveling.brackets) {
    for (const skill of bracket.skills ?? []) bracketGems.add(gemName(skill));
    for (const group of bracket.skillGroups ?? []) {
      for (const gem of group.gems) bracketGems.add(gemName(gem));
    }
  }
  for (const swap of swaps) {
    const required = gemLevel1(swap.gem);
    if (required === undefined) throw new Error(`unknown swap gem "${swap.gem}"`);
    if (required > swap.fromLevel) {
      throw new Error(
        `swap gem ${swap.gem} needs level ${required}, but fromLevel is ${swap.fromLevel}`,
      );
    }
    if (!seed.leveling.brackets.some((bracket) => bracket.until >= swap.fromLevel)) {
      throw new Error(`swap gem ${swap.gem} starts at ${swap.fromLevel}, after the last bracket`);
    }
    if (swap.untilLevel !== undefined && swap.untilLevel <= swap.fromLevel) {
      throw new Error(
        `swap gem ${swap.gem} must end after it starts (${swap.fromLevel}–${swap.untilLevel})`,
      );
    }
    if (swap.replaces !== undefined && !bracketGems.has(swap.replaces)) {
      throw new Error(
        `swap gem ${swap.gem} replaces "${swap.replaces}", which the build never lists`,
      );
    }
  }
}

/** Declared leveling brackets must be ordered, unique and end at 100. */
function checkBrackets(seed) {
  if (!seed.leveling) return;
  let previous = 0;
  for (const bracket of seed.leveling.brackets) {
    if (bracket.until <= previous) {
      throw new Error(`brackets must ascend; ${bracket.until} follows ${previous}`);
    }
    previous = bracket.until;
  }
  if (previous !== 100) {
    throw new Error(`the last bracket must end at 100, not ${previous}`);
  }
}

/** A guide season tag and its changelog are one promise. */
function checkSeason(seed) {
  const season = leaguesById.get(seed.season);
  if (!season) {
    throw new Error(
      `unknown season "${seed.season}" (see src/presets/poe1/filter/group-builds.yaml)`,
    );
  }
  if (!Array.isArray(seed.changelog) || seed.changelog.length === 0) {
    throw new Error('changelog must have at least one entry');
  }
  let previous = 0;
  for (const entry of seed.changelog) {
    if (!leaguesById.has(entry.season)) {
      throw new Error(`changelog names unknown season "${entry.season}"`);
    }
    const at = Date.parse(`${entry.date}T00:00:00Z`);
    if (!Number.isFinite(at)) throw new Error(`changelog date "${entry.date}" is invalid`);
    if (at < previous) throw new Error('changelog entries must be oldest first');
    previous = at;
  }
  const newest = seed.changelog.at(-1);
  if (newest.season !== seed.season) {
    throw new Error(
      `season "${seed.season}" does not match the newest changelog entry "${newest.season}"`,
    );
  }
}

/** Resolve the Covens Wickerman section. */
function resolveWickerman(seed) {
  const profileId = seed.wickerman?.profile;
  const profile = viscera.profiles?.[profileId];
  if (!profile) {
    throw new Error(`unknown wickerman profile "${profileId}" (see src/presets/poe1/3_30-viscera.yaml)`);
  }
  const steps = {};
  for (const step of WICKERMAN_STEPS) {
    const picks = profile[step];
    if (!picks) throw new Error(`wickerman profile "${profileId}" is missing ${step}`);
    const slotPicks = {};
    for (const slot of WICKERMAN_SLOTS) {
      const pick = picks[slot];
      if (!pick) throw new Error(`wickerman ${profileId}/${step} is missing ${slot}`);
      const item = visceraByName.get(pick.item);
      if (!item) {
        throw new Error(`wickerman item "${pick.item}" is not in src/presets/poe1/3_30-viscera.yaml`);
      }
      if (item.slot !== slot) {
        throw new Error(`wickerman item "${pick.item}" is ${item.slot}, not ${slot}`);
      }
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
  return { profile: profileId, steps };
}

/** Per-step plans, read from each step's own authored goals and gear advice. */
function resolveStepPlans(seed) {
  const plans = {};
  if (!seed.steps) return plans;
  for (const root of Object.values(seed.steps)) {
    for (const step of root.sub ?? []) {
      if (!Array.isArray(step.goals) || step.goals.length === 0) {
        throw new Error(`step ${step.id} has no goals`);
      }
      if (!Array.isArray(step.lookFor) || step.lookFor.length === 0) {
        throw new Error(`step ${step.id} has no lookFor`);
      }
      for (const entry of [...step.lookFor, ...(step.crafting ?? [])]) {
        if (!entry.slot || !Array.isArray(entry.mods) || entry.mods.length === 0) {
          throw new Error(`step ${step.id} has a slot without mods`);
        }
      }
      plans[step.id] = {
        goals: step.goals,
        lookFor: step.lookFor,
        ...(step.crafting?.length ? { crafting: step.crafting } : {}),
      };
    }
  }
  return plans;
}

/**
 * Where each gem comes from for this class: a free quest reward, the vendor
 * pool the quest opens, Siosa, or the Divine Font.
 */
function sourceForGem(name, className, entry) {
  if (divineFont.has(name)) return { kind: 'divine-font', act: null, quest: null };
  const reward = (questRewardsByGem.get(name) ?? []).find(
    (route) => route.classes.length === 0 || route.classes.includes(className),
  );
  if (reward) {
    return { kind: 'reward', act: reward.act, quest: reward.quest };
  }
  const vendors = vendorRewardsByGem.get(name) ?? [];
  const classVendor = vendors.find(
    (route) => route.classes.length > 0 && route.classes.includes(className),
  );
  if (classVendor) {
    return { kind: 'vendor', act: classVendor.act, quest: classVendor.quest };
  }
  if (vendors.some((route) => route.npc === 'Siosa')) {
    return { kind: 'siosa', act: 3, quest: 'A Fixture of Fate' };
  }
  if (vendors.some((route) => route.npc === 'Lilly Roth')) {
    return { kind: 'lilly', act: 6, quest: 'Fallen from Grace' };
  }
  if (vendors[0]) {
    return { kind: 'vendor', act: vendors[0].act, quest: vendors[0].quest };
  }
  const quest = entry.quest ?? null;
  if (quest) {
    return {
      kind: quest.classes.includes(className) ? 'reward' : 'vendor',
      act: quest.act ?? null,
      quest: quest.quest ?? null,
    };
  }
  return { kind: 'level', act: null, quest: null };
}

function describeGems(seed) {
  const names = new Set();
  if (seed.leveling) {
    for (const bracket of seed.leveling.brackets) {
      for (const group of bracket.skillGroups ?? []) {
        for (const gem of group.gems) names.add(gemName(gem));
      }
      for (const gem of bracket.skills ?? []) names.add(gemName(gem));
    }
    for (const swap of seed.leveling.swaps ?? []) {
      names.add(swap.gem);
      if (swap.replaces) names.add(swap.replaces);
    }
  } else {
    for (const root of Object.values(seed.steps ?? {})) {
      for (const step of root.sub ?? []) {
        names.add(step.main);
        for (const group of step.gems ?? []) {
          for (const gem of group.gems) names.add(gemName(gem));
        }
      }
    }
  }
  const info = {};
  for (const name of [...names].sort()) {
    const entry = gemLevels[name];
    if (!entry) continue;
    info[name] = {
      requiredLevel: entry.levels[1],
      source: sourceForGem(name, seed.class, entry),
      color: entry.color ?? null,
      support: entry.support === true,
      description: entry.description ?? null,
      effect: entry.effect ?? [],
      tags: entry.tags ?? [],
      qualityEffect: entry.qualityEffect ?? '',
      qualityWorth: entry.qualityWorth ?? 'none',
    };
  }
  return info;
}

/**
 * Everything a seed determines that is not measured by PoB. `mechanics` is the
 * exact object the compiler hashes; `output` is the subset verify may refresh on
 * an existing build without touching measured data/tree/PoB.
 */
export function compileSeedFields(seed, file = seed.id) {
  try {
    if (seed.gearProfile && !gearProfiles[seed.gearProfile]) {
      throw new Error(`unknown gear profile "${seed.gearProfile}" (see src/presets/poe1/gear/profiles.yaml)`);
    }
    checkBrackets(seed);
    checkAvailability(seed);
    checkSwaps(seed);
    checkSeason(seed);
    const steps = seed.steps
      ? resolveSteps(seed.steps, {
          requiredLevel: gemLevel1,
          knownBudgets: Object.keys(budgets),
          requireCheckpoint: true,
        })
      : null;
    if (steps?.errors.length) throw new Error(steps.errors.join('\n  '));
    const wickerman = resolveWickerman(seed);
    const stepPlans = resolveStepPlans(seed);
    const ratings = canonicalRatings(seed.ratings);
    const filter = deriveGearFilter(seed);
    const season = leaguesById.get(seed.season);
    const changelog = seed.changelog.map((entry) => ({
      ...entry,
      seasonName: leaguesById.get(entry.season)?.name ?? entry.season,
    }));
    const mechanics = mechanicsOf(seed);
    const stepped = steps ? steps.roots : undefined;
    const gemInfo = describeGems(seed);
    const { tree: _rawTree, ...outputBase } = mechanics;
    void _rawTree;
    return {
      mechanics,
      ratings,
      filter,
      season,
      changelog,
      wickerman,
      stepPlans,
      steps: stepped,
      gemInfo,
      output: {
        ...outputBase,
        ...(stepped ? { steps: stepped } : {}),
        ratings,
        filter,
        season,
        changelog,
        wickerman,
        stepPlans,
        gemInfo,
      },
    };
  } catch (error) {
    throw new Error(`build seed invalid: ${file}\n  ${error.message}`);
  }
}
