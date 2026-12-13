import { poe2OrderedSteps, type Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import type { GuideQuickStart } from '../build/QuickStart.tsx';

export function poe2QuickStart(guide: Poe2Guide): GuideQuickStart | undefined {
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
