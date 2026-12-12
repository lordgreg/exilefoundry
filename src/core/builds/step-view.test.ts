import { describe, expect, it } from 'vitest';
import {
  currentStep,
  measuredFallback,
  resolveStepId,
  stepRangeLabel,
  stepView,
  type StepViewSource,
  type StepViewStep,
} from './step-view.ts';
import type { BuildStepRoot } from './steps.ts';

const legacy: StepViewSource = {
  measurements: {
    'until-12': { level: 12 },
    'until-28': { level: 28 },
    'until-68': { level: 68 },
    'maps-early': { level: 80 },
    'maps-red': { level: 90 },
    pinnacle: { level: 96 },
  },
};

const levelingWindow: StepViewStep = {
  id: 'until-12',
  root: 'leveling',
  level: 12,
  from: 7,
  measured: true,
};

const authored: BuildStepRoot[] = [
  {
    id: 'leveling',
    sub: [
      {
        root: 'leveling',
        id: 'leveling-1-12',
        from: 1,
        level: 12,
        main: 'Cleave',
        watch: 'Cleave carries the first acts.',
        measure: true,
      },
      {
        root: 'leveling',
        id: 'leveling-12-28',
        from: 13,
        level: 28,
        main: 'Sunder',
        watch: 'Sunder hits harder than Cleave.',
        trigger: { from: 12, skill: 'Sunder' },
        reason: 'No gear change; the swap is the only news.',
        measure: false,
      },
    ],
  },
  {
    id: 'maps',
    sub: [
      {
        root: 'maps',
        id: 'maps-white',
        from: 29,
        level: 80,
        main: 'Boneshatter',
        watch: 'White maps on the five-link.',
        measure: true,
        trigger: { from: 28 },
      },
    ],
  },
];

describe('step view of an unmigrated build', () => {
  it('projects the six checkpoints onto three roots, in reading order', () => {
    const roots = stepView(legacy);
    expect(roots.map((root) => [root.id, root.label])).toEqual([
      ['leveling', 'Leveling'],
      ['maps', 'Maps'],
      ['endgame', 'Endgame'],
    ]);
    expect(roots.map((root) => root.steps.map((step) => step.id))).toEqual([
      ['until-12', 'until-28', 'until-68'],
      ['maps-early', 'maps-red'],
      ['pinnacle'],
    ]);
  });

  it('keeps the measurement key and level window from a legacy checkpoint', () => {
    const [leveling] = stepView(legacy);
    expect(leveling!.steps[1]).toMatchObject({
      id: 'until-28',
      level: 28,
      from: 13,
      measured: true,
      measurementKey: 'until-28',
    });
    // A projected build has no authored `main`, so it cannot name a milestone.
    expect(leveling!.steps[1]!.milestone).toBeUndefined();
  });

  it('has no roots when the build has not been verified', () => {
    expect(stepView({})).toEqual([]);
  });
});

describe('step view of a migrated build', () => {
  it('reads the authored roots and their watch lines', () => {
    const roots = stepView({ steps: authored });
    expect(roots.map((root) => root.id)).toEqual(['leveling', 'maps']);
    expect(roots[0]!.steps[0]).toMatchObject({
      id: 'leveling-1-12',
      from: 1,
      level: 12,
      measured: true,
      measurementKey: 'leveling-1-12',
      milestone: 'Cleave',
      watch: 'Cleave carries the first acts.',
    });
  });

  it('marks an editorial step and keeps its reason', () => {
    const step = stepView({ steps: authored })[0]!.steps[1]!;
    expect(step).toMatchObject({ id: 'leveling-12-28', measured: false });
    expect(step.measurementKey).toBeUndefined();
    expect(step.reason).toBe('No gear change; the swap is the only news.');
  });
});

describe('choosing the step to open', () => {
  const roots = stepView({ steps: authored });

  it('opens the requested step when it exists', () => {
    expect(resolveStepId(roots, 'maps-white')).toBe('maps-white');
  });

  it('falls back to the first measured step for an unknown id', () => {
    expect(resolveStepId(roots, 'until-99')).toBe('leveling-1-12');
  });

  it('falls back to the first step when nothing is measured', () => {
    const editorial = stepView({
      steps: [{ id: 'leveling', sub: authored[0]!.sub.map((step) => ({ ...step, measure: false })) }],
    });
    expect(resolveStepId(editorial, null)).toBe('leveling-1-12');
  });

  it('resolves the current step from the roots', () => {
    expect(currentStep(roots, 'leveling-12-28')?.level).toBe(28);
    expect(currentStep(roots, 'nope')).toBeUndefined();
  });

  it('falls back to the nearest measured step at or before an editorial one', () => {
    expect(measuredFallback(roots, 'leveling-12-28')?.id).toBe('leveling-1-12');
    expect(measuredFallback(roots, 'maps-white')?.id).toBe('maps-white');
  });

  it('falls forward when nothing before the editorial step was measured', () => {
    const editorialHead = stepView({
      steps: [
        {
          id: 'leveling',
          sub: [
            { ...authored[0]!.sub[0]!, measure: false, reason: 'No measurement yet.' },
            { ...authored[0]!.sub[1]!, measure: true },
          ],
        },
      ],
    });
    expect(measuredFallback(editorialHead, 'leveling-1-12')?.id).toBe('leveling-12-28');
  });

  it('returns nothing when no step in the build is measured', () => {
    const none = stepView({
      steps: [{ id: 'leveling', sub: authored[0]!.sub.map((step) => ({ ...step, measure: false })) }],
    });
    expect(measuredFallback(none, 'leveling-1-12')).toBeUndefined();
  });
});

describe('step range label', () => {
  it('prints the level first and the authored milestone when there is one', () => {
    const roots = stepView({ steps: authored });
    expect(stepRangeLabel(roots[0]!.steps[1]!)).toBe('Lv 28 — Sunder');
    expect(stepRangeLabel(roots[1]!.steps[0]!)).toBe('Lv 80 — Boneshatter');
  });

  it('keeps the window and single-level wording for steps without a milestone', () => {
    const roots = stepView(legacy);
    expect(stepRangeLabel(roots[0]!.steps[2]!)).toBe('Lv 29–68');
    expect(stepRangeLabel(roots[2]!.steps[0]!)).toBe('Lv 96');
    expect(stepRangeLabel({ ...levelingWindow, milestone: undefined })).toBe('Lv 7–12');
    expect(stepRangeLabel({ ...levelingWindow, root: 'endgame', from: 12 })).toBe('Lv 12');
  });
});
