/**
 * Browser-safe derivation of PoE 1 presentation fields from the committed guide.
 *
 * The JSON files under `src/builds-poe1/` contain authored guide data plus the
 * frozen PoE 1 snapshot/provenance blocks. Derived fields (gem availability,
 * step plans, Wickerman picks, guide facts hashes, medal and publication
 * status) are computed here at import time instead of being stored or rewritten
 * by a build script. Both games are therefore verify-only.
 */
import type {
  Build,
  BuildWickerman,
  BuildStepPlans,
  GemAvailability,
  GemSource,
  SkillGroup,
} from './types.ts';
import type { PatchFacts } from './staleness.ts';
import { canonicalRatings, medalFor } from './ratings.ts';
import { seedHashFor } from './seed-identity.ts';
import { resolveSteps } from './steps.ts';
import { buildPublishStatus } from './publish.ts';
import { evaluateStaleness, leagueWindowOpen } from './staleness.ts';
import {
  GUIDE_SECTIONS,
  guideFactsHash,
  resolveProse,
  validateFacts,
  validateProseDigits,
  type GuideSection,
} from './guide.ts';

export interface Poe1GemData {
  levels: Record<string, number>;
  quest?: { act?: number | null; quest?: string | null; classes?: string[] } | null;
  color?: 'r' | 'g' | 'b' | 'w' | null;
  support?: boolean;
  description?: string | null;
  effect?: string[];
  tags?: string[];
  qualityEffect?: string;
  qualityWorth?: 'recommended' | 'optional' | 'none';
}

export interface GemRoute {
  act: number;
  quest: string;
  classes: string[];
  npc?: string;
}

export interface Poe1GemSources {
  divineFont: string[];
  questRewards: Record<string, GemRoute[]>;
  vendorRewards: Record<string, GemRoute[]>;
}

export interface Poe1BuildSupport {
  season: {
    league: string;
    patch: string;
    startsAt: string;
    seasons: Record<string, string>;
  };
  budgets: Record<string, unknown>;
  gearProfiles: Record<string, unknown>;
  gemSources: Poe1GemSources;
  wickermanProfiles: Record<string, BuildWickerman>;
}

export interface Poe1GuideData {
  gemLevels: Record<string, Poe1GemData>;
  support: Poe1BuildSupport;
  patchFacts?: PatchFacts;
  now?: Date | string | number;
}

export type Poe1RawGuide = Record<string, any>;

/** Per-step plans, read from each step's own authored goals and gear advice. */
export function resolveStepPlans(steps: Poe1RawGuide | undefined): BuildStepPlans {
  const plans: BuildStepPlans = {};
  if (!steps) return plans;
  for (const root of Object.values(steps) as { sub?: any[] }[]) {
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

function gemKey(item: string): string {
  return item.replace(/ Support$/, '');
}

function gemName(gem: string | { name: string }): string {
  return typeof gem === 'string' ? gem : gem.name;
}

/** Where each gem comes from for this class: reward, vendor, Siosa, Lilly or the Divine Font. */
export function sourceForGem(
  name: string,
  className: string,
  entry: Poe1GemData,
  sources: Poe1GemSources,
): GemSource {
  if (new Set(sources.divineFont).has(name)) {
    return { kind: 'divine-font', act: null, quest: null };
  }
  const reward = (sources.questRewards[gemKey(name)] ?? []).find(
    (route) => route.classes.length === 0 || route.classes.includes(className),
  );
  if (reward) {
    return { kind: 'reward', act: reward.act, quest: reward.quest };
  }
  const vendors = sources.vendorRewards[gemKey(name)] ?? [];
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
      kind: (quest.classes ?? []).includes(className) ? 'reward' : 'vendor',
      act: quest.act ?? null,
      quest: quest.quest ?? null,
    };
  }
  return { kind: 'level', act: null, quest: null };
}

/** Gem availability for every gem referenced by the guide's steps. */
export function describeGems(
  seed: Poe1RawGuide,
  gemLevels: Record<string, Poe1GemData>,
  sources: Poe1GemSources,
): Record<string, GemAvailability> {
  const names = new Set<string>();
  if (seed.leveling) {
    for (const bracket of seed.leveling.brackets ?? []) {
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
    for (const root of Object.values(seed.steps ?? {}) as { sub?: any[] }[]) {
      for (const step of root.sub ?? []) {
        names.add(step.main);
        for (const group of (step.gems ?? []) as SkillGroup[]) {
          for (const gem of group.gems) names.add(gemName(gem));
        }
      }
    }
  }
  const info: Record<string, GemAvailability> = {};
  for (const name of [...names].sort()) {
    if (!name) continue;
    const entry = gemLevels[name];
    if (!entry) continue;
    info[name] = {
      requiredLevel: entry.levels[1]!,
      source: sourceForGem(name, seed.class, entry, sources),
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

/** The authored seed view of a raw source guide, used for mechanics hashing. */
export function poe1SeedFromSource(source: Poe1RawGuide): Poe1RawGuide {
  const seed: Poe1RawGuide = { ...source };
  const tree = source.tree ?? {};
  const rawTree: Record<string, unknown> = {};
  for (const key of ['targets', 'keystones', 'planSwap']) {
    if (tree[key] !== undefined) rawTree[key] = tree[key];
  }
  seed.tree = rawTree;
  if (source.season && typeof source.season === 'object') seed.season = source.season.id;
  if (source.wickerman && typeof source.wickerman === 'object') {
    seed.wickerman = { profile: source.wickerman.profile };
  }
  delete seed.measurements;
  delete seed.gear;
  delete seed.patch;
  delete seed.pipeline;
  delete seed.status;
  return seed;
}

function resolveGuideSections(source: Poe1RawGuide, base: Poe1RawGuide) {
  const errors: string[] = [];
  const guide: Record<string, GuideSection> = {};
  const rawGuide = source.guide ?? {};
  for (const sectionId of GUIDE_SECTIONS) {
    const section = rawGuide[sectionId];
    if (!section) {
      errors.push(`guide.${sectionId}: missing section`);
      continue;
    }
    const digitFailures = validateProseDigits(section.text);
    const factFailures = validateFacts(base, section.facts ?? []);
    const resolved = resolveProse(section.text, base);
    errors.push(
      ...digitFailures.map((error) => `guide.${sectionId}: ${error}`),
      ...factFailures.map((error) => `guide.${sectionId}: ${error}`),
      ...resolved.errors.map((error) => `guide.${sectionId}: ${error}`),
    );
    const signed = section.signed
      ? { by: section.signed.by, at: section.signed.at }
      : null;
    guide[sectionId] = {
      text: resolved.text,
      status: signed ? 'signed' : 'auto-breadth',
      signed,
      facts: section.facts ?? [],
      factsHash: guideFactsHash(base, section.facts ?? []),
    };
  }
  if (errors.length > 0) throw new Error(errors.join('\n  '));
  return guide as Build['guide'];
}

/** Turn a committed PoE 1 source guide into the complete build the UI consumes. */
export function enrichPoe1Guide(source: Poe1RawGuide, data: Poe1GuideData): Build {
  const support = data.support;
  const seed = poe1SeedFromSource(source);
  const resolvedSteps = seed.steps
    ? resolveSteps(seed.steps, {
        requiredLevel: (name: string) => data.gemLevels[name]?.levels?.[1],
        knownBudgets: Object.keys(support.budgets),
        requireCheckpoint: true,
      })
    : null;
  if (resolvedSteps?.errors.length) {
    throw new Error(`${source.id}: ${resolvedSteps.errors.join('\n  ')}`);
  }

  const ratings = canonicalRatings(source.ratings);
  const funRatings = source.funRatings ? { ...source.funRatings } : undefined;
  const season = support.season.seasons[source.season]
    ? { id: source.season, name: support.season.seasons[source.season] }
    : undefined;
  const changelog = Array.isArray(source.changelog)
    ? source.changelog.map((entry: any) => ({
        ...entry,
        seasonName: support.season.seasons[entry.season] ?? entry.season,
      }))
    : undefined;
  const ascendancyAllocations = Object.fromEntries(
    Object.entries(source.measurements ?? {})
      .filter(([, measurement]: [string, any]) => Array.isArray(measurement.ascendancyNodeIds))
      .map(([stepId, measurement]: [string, any]) => [
        stepId,
        [...measurement.ascendancyNodeIds].sort((a, b) => a - b),
      ]),
  );
  const tree = source.tree
    ? {
        ...source.tree,
        ...(Object.keys(ascendancyAllocations).length ? { ascendancyAllocations } : {}),
      }
    : undefined;

  const base: Poe1RawGuide = {
    ...source,
    ...(season ? { season } : {}),
    ...(changelog ? { changelog } : {}),
    ...(resolvedSteps ? { steps: resolvedSteps.roots } : {}),
    ...(tree ? { tree } : {}),
    ...(source.wickerman?.profile && support.wickermanProfiles[source.wickerman.profile]
      ? { wickerman: support.wickermanProfiles[source.wickerman.profile] }
      : {}),
    ratings,
    ...(funRatings ? { funRatings } : {}),
    stepPlans: resolveStepPlans(seed.steps),
    gemInfo: describeGems(seed, data.gemLevels, support.gemSources),
    seedHash: seedHashFor(seed, support.gearProfiles as any, support.budgets),
  };

  const guide = resolveGuideSections(source, base);
  base.guide = guide;
  const medal = medalFor(ratings);
  if (medal) base.medal = medal;

  let status: Build['status'] = buildPublishStatus({ guideStatus: guide?.summary.status });
  if (source.pipeline) {
    const stale = evaluateStaleness(source.pipeline, data.patchFacts);
    if (stale.status === 'current') delete base.stale;
    else {
      base.stale = stale;
      status = 'stale';
    }
  }
  if (!leagueWindowOpen(data.now ?? Date.now(), support.season.startsAt)) {
    status = 'stale';
    base.stale = {
      status: 'waiting-for-pob',
      reason: 'The league is still inside its first 72 hours.',
    };
  }
  base.status = status;
  return base as Build;
}
