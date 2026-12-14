import type { Build, GemSource } from '../../core/builds/types.ts';
import { stepView, type StepViewStep } from '../../core/builds/step-view.ts';
import type { GuideQuickStart } from '../build/QuickStart.tsx';

/**
 * PoE 1's Quick Start answers the same three questions as the PoE 2 panel:
 * what the guide starts on, when its main skill arrives, and where the first
 * passive checkpoint is. Every value is authored or measured; a gem's minimum
 * level and a step's opening window are never treated as the planned hand-off.
 */

function orderedSteps(build: Build): StepViewStep[] {
  return stepView(build).flatMap((root) => root.steps);
}

/** The level a step is actually snapshotted at, not the level its window opens. */
function snapshotLevel(build: Build, step: StepViewStep): number {
  const key = step.measurementKey ?? step.id;
  return build.measurements?.[key]?.level ?? step.level;
}

/** Allocated passives at a checkpoint: authored tree first, measured tree second. */
function checkpointPoints(build: Build, step: StepViewStep): number {
  return (
    build.tree?.checkpoints?.[step.id]?.length ??
    build.measurements?.[step.measurementKey ?? step.id]?.tree?.nodes.length ??
    0
  );
}

function sourceLabel(source: GemSource | undefined): string | undefined {
  if (!source) return undefined;
  switch (source.kind) {
    case 'siosa':
      return source.act ? `From Siosa, Act ${source.act}` : 'From Siosa';
    case 'lilly':
      return source.act ? `From Lilly, Act ${source.act}` : 'From Lilly';
    case 'divine-font':
      return 'From the Divine Font';
    case 'level':
      return undefined;
    case 'reward':
    case 'vendor': {
      if (source.quest) {
        return source.act ? `From ${source.quest}, Act ${source.act}` : `From ${source.quest}`;
      }
      return source.act ? `From Act ${source.act}` : undefined;
    }
  }
}

/**
 * A later quest or vendor has no acquisition level in the data. Show its
 * source rather than combining its name with the first snapshot's level.
 */
function openerLevel(
  build: Build,
  skill: string,
): { level?: number; label?: string } {
  const info = build.gemInfo?.[skill];
  if (!info) return {};
  const { source, requiredLevel } = info;
  const actOne =
    source.kind === 'level' ||
    ((source.kind === 'reward' || source.kind === 'vendor') && source.act === 1);
  if (actOne && requiredLevel !== undefined) return { level: requiredLevel };
  const label = sourceLabel(source);
  return { label };
}

export function poe1QuickStart(build: Build): GuideQuickStart | undefined {
  const roots = stepView(build);
  const leveling = roots.find((root) => root.id === 'leveling');
  const first = leveling?.steps[0];
  const opener = first?.milestone;
  if (!first || !opener) return undefined;

  const treeStep = leveling.steps.find((step) => checkpointPoints(build, step) > 0);
  if (!treeStep) return undefined;

  const onlineStep =
    opener === build.mainSkill
      ? undefined
      : orderedSteps(build).find((step) => step.milestone === build.mainSkill);

  const opening = openerLevel(build, opener);
  const authoredLabel = build.steps
    ?.find((root) => root.id === 'leveling')
    ?.sub[0]?.label;
  const label = authoredLabel ?? opening.label;

  return {
    now: {
      stepId: first.id,
      level: opening.level,
      skill: opener,
      ...(label ? { label } : {}),
    },
    ...(onlineStep && {
      online: {
        level: snapshotLevel(build, onlineStep),
        skill: build.mainSkill,
      },
    }),
    tree: {
      stepId: treeStep.id,
      level: snapshotLevel(build, treeStep),
      points: checkpointPoints(build, treeStep),
    },
  };
}

/**
 * The main-skill cue for one step. A cue exists only when the authored step's
 * main skill differs from the previous authored step's, so support swaps, link
 * changes and repeated skills stay quiet.
 *
 * The detail names the authored checkpoint, never the step window or the gem's
 * minimum level: both can disagree with the guide's actual hand-off. A
 * transfigured gem is called out only when the compiled availability says so;
 * the variant name is still shown exactly as authored.
 */
export function poe1SkillSwitch(
  build: Build,
  stepId: string,
): { skill: string; detail: string } | undefined {
  const steps = orderedSteps(build);
  const index = steps.findIndex((step) => step.id === stepId);
  if (index <= 0) return undefined;

  const step = steps[index]!;
  const previous = steps[index - 1]!;
  if (!step.milestone || !previous.milestone || step.milestone === previous.milestone) {
    return undefined;
  }

  const authored = build.steps
    ?.flatMap((root) => root.sub)
    ?.find((entry) => entry.id === stepId);
  if (authored?.trigger?.support) return undefined;

  const transfigured = build.gemInfo?.[step.milestone]?.source.kind === 'divine-font';
  const detail = transfigured
    ? 'Switch once you have the transfigured gem from the Divine Font or trade and can equip it.'
    : 'Switch once you have the gem and can use it with this checkpoint’s setup.';

  return { skill: step.milestone, detail };
}
