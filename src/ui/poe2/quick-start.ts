import type { Poe2Guide, Poe2GuideStep } from '../../compiled-data/poe2-guides.ts';

/** The three facts the guide top can state without measuring anything. */
export interface Poe2QuickStart {
  /** The first authored leveling step: what the character actually plays. */
  now: {
    stepId: string;
    level: number;
    skill: string;
    label?: string;
  };
  /** The authored step that switches the guide's main skill on. */
  online: {
    stepId: string;
    level: number;
    skill: string;
    switchWhen: string;
    previousMain?: string;
  };
  /** The first authored checkpoint with passive points to spend. */
  tree: {
    stepId: string;
    level: number;
    points: number;
  };
}

function levelingSteps(guide: Poe2Guide): Poe2GuideStep[] {
  return guide.steps.leveling?.sub ?? [];
}

/**
 * Derive the quick start from authored step data only.
 *
 * A guide opts in by writing `switchWhen` on the step that brings its main
 * skill online. Every other fact is read from the authored leveling steps and
 * tree checkpoints, so the panel cannot drift from the guide it summarises.
 */
export function poe2QuickStart(guide: Poe2Guide): Poe2QuickStart | undefined {
  const steps = levelingSteps(guide);
  const first = steps[0];
  if (!first?.main) return undefined;

  const onlineIndex = steps.findIndex(
    (step, index) =>
      index > 0 && step.main === guide.mainSkill && Boolean(step.switchWhen),
  );
  if (onlineIndex < 0) return undefined;
  const online = steps[onlineIndex]!;

  const treeIndex = steps.findIndex(
    (step) => (guide.tree.checkpoints?.[step.id]?.length ?? 0) > 0,
  );
  if (treeIndex < 0) return undefined;
  const treeStep = steps[treeIndex]!;

  return {
    now: {
      stepId: first.id,
      level: first.level,
      skill: first.main,
      ...(first.label ? { label: first.label } : {}),
    },
    online: {
      stepId: online.id,
      level: online.level,
      skill: online.main!,
      switchWhen: online.switchWhen!,
      ...(steps[onlineIndex - 1]?.main
        ? { previousMain: steps[onlineIndex - 1]!.main! }
        : {}),
    },
    tree: {
      stepId: treeStep.id,
      level: treeStep.level,
      points: guide.tree.checkpoints![treeStep.id]!.length,
    },
  };
}
