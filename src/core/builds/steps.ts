/**
 * Guide steps: three roots over authored, ordered sub-steps.
 *
 * A sub-step is written by hand, never generated from a trigger. Generating it
 * would mean that moving a gem swap renames the URL, the PoB paste key and the
 * stable step id, so the compiler validates the trigger instead: it proves the
 * declared step is one the game can actually be at.
 *
 * `level` is the level the step is read and measured at; it covers up to the
 * next sub-step's level minus one. That is what removes the empty 69–79 stretch
 * the old `until` brackets left behind.
 */
import type { ItemSlot } from '../archetypes/types.ts';
import type { FlaskChoice, SkillGroup } from './types.ts';

/** The three roots a guide is read in. */
export const STEP_ROOTS = ['leveling', 'maps', 'endgame'] as const;
export type StepRootId = (typeof STEP_ROOTS)[number];

/**
 * The six things that may start a sub-step. `level` is not one of them: every
 * step has a level, so it is the boundary, not the reason.
 */
export const STEP_TRIGGERS = ['skill', 'support', 'link', 'jewel', 'slot', 'budget'] as const;
export type StepTriggerKind = (typeof STEP_TRIGGERS)[number];

/** Item slots a `slot` trigger may name. Mirrors RePoE's equip slots. */
export const STEP_SLOTS: readonly ItemSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'body',
  'gloves',
  'boots',
  'belt',
  'amulet',
  'ring',
  'quiver',
  'jewel',
  'flask',
];

/**
 * Why a sub-step opens. `from` is the character level it starts at and must be
 * the previous sub-step's level; at most one trigger kind may be named.
 */
export interface StepTrigger {
  from: number;
  /** The main skill that takes over. */
  skill?: string;
  /** A support swap that changes the link. */
  support?: string;
  /** A socket count the step assumes, 3-6. */
  link?: number;
  /** A passive-tree jewel, by the label the tree view uses. */
  jewel?: string;
  /** A gear slot whose swap changes the build. */
  slot?: ItemSlot;
  /** A gear budget band, e.g. ssf-week1. */
  budget?: string;
}

/** A gear or crafting entry authored on a guide step. */
export interface StepPlanEntry {
  slot: string;
  mods: string[];
  note?: string;
}

/** One authored sub-step, as written in the guide. */
export interface SeedSubStep {
  id: string;
  /** The level the step describes; a measurement is optional. */
  level: number;
  /** The campaign act this checkpoint plays in, 1..10. */
  act?: number;
  /** The reviewed checkpoint band this step belongs to, e.g. maps-red. */
  band?: string;
  /** Optional display label for compact guides. */
  label?: string;
  /** Optional one-line summary for compact guides. */
  summary?: string;
  /** What to work on at this step, in priority order. */
  goals?: string[];
  /** Gear bases, links and modifiers worth looking for at this step. */
  lookFor?: StepPlanEntry[];
  /** Crafting advice for this step. */
  crafting?: StepPlanEntry[];
  /** Measured-checkpoint inputs; every measured step authors these. */
  budget?: string;
  gemLevelCap?: number;
  gemQuality?: number;
  labs?: number;
  points?: number;
  enemyLevel?: number;
  /** The skill the step is built around; it must be usable at `level`. */
  main: string;
  /** Gem groups by equipment slot for the authored snapshot. */
  gems?: SkillGroup[];
  flasks?: FlaskChoice[];
  /** What changes here, in the guide's own words. Optional: a step that only
   * continues the same setup has nothing to add. */
  watch?: string;
  /** True when the step gets a pinned PoB measurement. */
  measure?: boolean;
  /** Explicit additional PoE 1 nodes for a measured level-100 Endgame endpoint. */
  treeExtensionNodeIds?: number[];
  /** Why this step is editorial only. Required when `measure` is not true. */
  reason?: string;
  trigger?: StepTrigger;
}

/** One root's authored steps. */
export interface SeedStepRoot {
  sub: SeedSubStep[];
}

/** The `steps` block of a build seed. */
export type SeedSteps = Partial<Record<StepRootId, SeedStepRoot>>;

/** One sub-step as published: authored fields plus the resolved window. */
export interface BuildSubStep extends SeedSubStep {
  root: StepRootId;
  /** First level the step covers; 1 for the first leveling step. */
  from: number;
  measure: boolean;
  /**
   * The reviewed checkpoint band the step names, e.g. maps-red. The page and
   * the tests read it instead of hard-coding ids.
   */
  band?: string;
}

/** One root as published, in STEP_ROOTS order. */
export interface BuildStepRoot {
  id: StepRootId;
  sub: BuildSubStep[];
}

export interface ResolveStepsOptions {
  /** Character level a gem becomes usable at, from gem-levels.json. */
  requiredLevel: (gem: string) => number | undefined;
  /** Budget ids the pipeline can gear from, from gear/budgets.yaml. */
  knownBudgets?: readonly string[];
  /** Real guides author a checkpoint band and every measured input. */
  requireCheckpoint?: boolean;
}

export interface ResolvedSteps {
  roots: BuildStepRoot[];
  errors: string[];
}

function gemLevel(name: string, options: ResolveStepsOptions): number | undefined {
  return options.requiredLevel(name);
}

/**
 * Validate and resolve a seed's `steps`. Returns every error at once rather
 * than throwing, so a seed author sees the whole list.
 */
export function resolveSteps(steps: SeedSteps, options: ResolveStepsOptions): ResolvedSteps {
  const errors: string[] = [];
  const roots: BuildStepRoot[] = [];
  const ids = new Set<string>();
  let previousRootLevel: number | undefined;

  for (const rootId of STEP_ROOTS) {
    const root = steps[rootId];
    if (!root) continue;
    if (!Array.isArray(root.sub) || root.sub.length === 0) {
      errors.push(`steps.${rootId}: needs at least one sub-step`);
      continue;
    }

    let previousLevel: number | undefined;
    const sub: BuildSubStep[] = [];
    for (const [index, step] of root.sub.entries()) {
      const where = `steps.${rootId}.sub[${index}] (${step.id ?? 'no id'})`;

      if (!step.id) {
        errors.push(`${where}: needs an id`);
        continue;
      }
      if (ids.has(step.id)) errors.push(`${where}: duplicate id "${step.id}"`);
      ids.add(step.id);

      if (!Number.isInteger(step.level) || step.level < 2 || step.level > 100) {
        errors.push(`${where}: level must be an integer between 2 and 100`);
        continue;
      }

      // Only the first leveling step opens the character and takes no trigger;
      // every other step, including the first of Maps and Endgame, says what
      // made it start. A level-only boundary is allowed and carries `from`.
      const floor = previousLevel ?? previousRootLevel;
      if (floor !== undefined && step.level <= floor) {
        errors.push(`${where}: level ${step.level} must be after ${floor}`);
      }

      if (index === 0 && rootId === 'leveling') {
        if (step.trigger) {
          errors.push(`${where}: the first leveling step opens the character and takes no trigger`);
        }
      } else if (!step.trigger) {
        errors.push(`${where}: needs a trigger; only the first leveling step takes none`);
      } else if (step.trigger.from !== floor) {
        errors.push(
          `${where}: trigger.from must be the previous step's level (${floor}), not ${step.trigger.from}`,
        );
      } else {
        errors.push(...checkTrigger(step.trigger, step.level, where, options));
      }

      const required = gemLevel(step.main, options);
      if (required === undefined) {
        errors.push(`${where}: unknown main skill "${step.main}"`);
      } else if (required > step.level) {
        errors.push(
          `${where}: main skill ${step.main} needs level ${required}, but the step is read at ${step.level}`,
        );
      }

      for (const group of step.gems ?? []) {
        for (const gem of group.gems) {
          const name = typeof gem === 'string' ? gem : gem.name;
          const gemRequired = gemLevel(name, options);
          if (gemRequired === undefined) {
            errors.push(`${where}: unknown gem "${name}" in ${group.slot}`);
          } else if (gemRequired > step.level) {
            errors.push(
              `${where}: ${name} needs level ${gemRequired}, but the step is read at ${step.level}`,
            );
          }
        }
      }

      // A checkpoint band is a promise about the step's level: the Lv-38
      // checkpoint cannot still be labelled `until-28`.
      const bandLevel = /^until-(\d+)$/.exec(step.band ?? '');
      if (bandLevel && Number(bandLevel[1]) < step.level) {
        errors.push(
          `${where}: band "${step.band}" ends at ${bandLevel[1]}, before the step's level ${step.level}`,
        );
      }

      if (step.measure !== true && !step.reason?.trim()) {
        errors.push(
          `${where}: a step without a snapshot needs a reason (set measure: true to record one)`,
        );
      }
      if (step.treeExtensionNodeIds !== undefined) {
        if (rootId !== 'endgame' || step.level !== 100 || step.measure !== true) {
          errors.push(`${where}: treeExtensionNodeIds is only valid on a measured level-100 Endgame step`);
        }
        if (!Array.isArray(step.treeExtensionNodeIds) || step.treeExtensionNodeIds.length === 0 ||
            step.treeExtensionNodeIds.some((id) => !Number.isInteger(id) || id < 1) ||
            new Set(step.treeExtensionNodeIds).size !== step.treeExtensionNodeIds.length) {
          errors.push(`${where}: treeExtensionNodeIds must be unique positive node ids`);
        }
      }

      if (options.requireCheckpoint && !step.band?.trim()) {
        errors.push(`${where}: needs a checkpoint band, e.g. maps-red`);
      }
      if (options.requireCheckpoint && step.measure === true) {
        if (step.budget === undefined) errors.push(`${where}: a measured step needs budget`);
        if (step.points === undefined) errors.push(`${where}: a measured step needs points`);
        if (step.labs === undefined) errors.push(`${where}: a measured step needs labs`);
        if (step.enemyLevel === undefined) errors.push(`${where}: a measured step needs enemyLevel`);
      }
      if (step.budget && options.knownBudgets && !options.knownBudgets.includes(step.budget)) {
        errors.push(`${where}: unknown budget "${step.budget}"`);
      }

      sub.push({
        ...step,
        root: rootId,
        from: (previousLevel ?? previousRootLevel ?? 0) + 1,
        measure: step.measure === true,
      });
      previousLevel = step.level;
    }

    if (sub.length > 0) {
      if (rootId === 'leveling' && sub[0]!.from !== 1) {
        // The first leveling step always opens the character.
        sub[0] = { ...sub[0]!, from: 1 };
      }
      roots.push({ id: rootId, sub });
      previousRootLevel = sub[sub.length - 1]!.level;
    }
  }

  if (roots.length === 0 && errors.length === 0) {
    errors.push('steps: at least one root is required');
  }

  return { roots, errors };
}

function checkTrigger(
  trigger: StepTrigger,
  level: number,
  where: string,
  options: ResolveStepsOptions,
): string[] {
  const errors: string[] = [];
  const kinds = STEP_TRIGGERS.filter((kind) => trigger[kind] !== undefined);
  if (kinds.length > 1) {
    errors.push(
      `${where}: a trigger names at most one of ${STEP_TRIGGERS.join(', ')} (found ${kinds.length})`,
    );
    return errors;
  }
  // No kind named is a level boundary: the guide has something to say here and
  // nothing else fired. That is allowed; two kinds at once is not.
  if (kinds.length === 0) return errors;

  const kind = kinds[0]!;
  switch (kind) {
    case 'skill':
    case 'support': {
      const name = trigger[kind]!;
      const required = gemLevel(name, options);
      if (required === undefined) {
        errors.push(`${where}: unknown ${kind} "${name}"`);
      } else if (required > level) {
        errors.push(`${where}: ${name} needs level ${required}, but the step is read at ${level}`);
      }
      break;
    }
    case 'link': {
      const links = trigger.link!;
      if (!Number.isInteger(links) || links < 3 || links > 6) {
        errors.push(`${where}: link must be an integer between 3 and 6`);
      }
      break;
    }
    case 'slot': {
      if (!STEP_SLOTS.includes(trigger.slot!)) {
        errors.push(`${where}: unknown slot "${trigger.slot}"`);
      }
      break;
    }
    case 'jewel': {
      if (!trigger.jewel!.trim()) errors.push(`${where}: jewel needs a tree label`);
      break;
    }
    case 'budget': {
      const budget = trigger.budget!;
      if (!budget.trim()) errors.push(`${where}: budget needs a name`);
      else if (options.knownBudgets && !options.knownBudgets.includes(budget)) {
        errors.push(`${where}: unknown budget "${budget}"`);
      }
      break;
    }
  }
  return errors;
}

/** The measured sub-steps, in reading order. */
export function measuredSteps(roots: BuildStepRoot[]): BuildSubStep[] {
  return roots.flatMap((root) => root.sub.filter((step) => step.measure));
}

/**
 * A measured step as the oracle reads it. The guide authors every input on the
 * step itself; there is no shared checkpoint table to inherit from.
 */
export interface ResolvedStep {
  id: string;
  /** The reviewed checkpoint band the step names. */
  band: string;
  level: number;
  budget: string;
  points: number;
  labs: number;
  gemLevelCap: number;
  gemQuality: number;
  enemyLevel: number;
  treeExtensionNodeIds?: number[];
  gems: SkillGroup[];
  flasks: FlaskChoice[];
}

/** Resolve one measured sub-step from its authored values. */
export function resolveMeasuredStep(step: BuildSubStep): ResolvedStep {
  return {
    id: step.id,
    band: step.band ?? step.id,
    level: step.level,
    budget: step.budget ?? 'starting',
    points: step.points ?? step.level,
    labs: step.labs ?? 0,
    gemLevelCap: step.gemLevelCap ?? 20,
    gemQuality: step.gemQuality ?? 0,
    enemyLevel: step.enemyLevel ?? 83,
    ...(step.treeExtensionNodeIds ? { treeExtensionNodeIds: [...step.treeExtensionNodeIds] } : {}),
    gems: step.gems ?? [],
    flasks: step.flasks ?? [],
  };
}
