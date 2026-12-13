import { poe2OrderedSteps, type Poe2Guide } from '../../compiled-data/poe2-guides.ts';

/** The three facts the guide top can state without measuring anything. */
export interface Poe2QuickStart {
  /** The first authored leveling step: what the character actually plays. */
  now: {
    stepId: string;
    level: number;
    skill: string;
    label?: string;
  };
  /** The first checkpoint using the guide's main skill, when it starts later. */
  online?: {
    level: number;
    skill: string;
  };
  /** The first authored checkpoint with passive points to spend. */
  tree: {
    stepId: string;
    level: number;
    points: number;
  };
}

export function poe2QuickStart(guide: Poe2Guide): Poe2QuickStart | undefined {
  const leveling = guide.steps.leveling?.sub ?? [];
  const first = leveling[0];
  if (!first?.main) return undefined;

  const treeStep = leveling.find(
    (step) => (guide.tree.checkpoints?.[step.id]?.length ?? 0) > 0,
  );
  if (!treeStep) return undefined;

  const online = first.main === guide.mainSkill
    ? undefined
    : poe2OrderedSteps(guide).find((step) => step.main === guide.mainSkill);

  return {
    now: {
      stepId: first.id,
      level: first.level,
      skill: first.main,
      ...(first.label ? { label: first.label } : {}),
    },
    ...(online && { online: { level: online.level, skill: guide.mainSkill } }),
    tree: {
      stepId: treeStep.id,
      level: treeStep.level,
      points: guide.tree.checkpoints![treeStep.id]!.length,
    },
  };
}
