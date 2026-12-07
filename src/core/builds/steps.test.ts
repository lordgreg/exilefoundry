import { describe, expect, it } from 'vitest';
import { measuredSteps, resolveMeasuredStep, resolveSteps } from './steps.ts';
import type { SeedSteps } from './steps.ts';

const gemLevels: Record<string, number> = {
  Cleave: 1,
  Sunder: 12,
  Boneshatter: 28,
  Brutality: 1,
  Pulverise: 31,
  'Added Fire Damage': 1,
};

const requiredLevel = (gem: string) => gemLevels[gem];

const leveling = (overrides: Partial<SeedSteps['leveling']> = {}): SeedSteps => ({
  leveling: {
    sub: [
      { id: 'leveling-1-12', level: 12, main: 'Cleave', watch: 'Cleave carries the first acts.', measure: true },
      {
        id: 'leveling-12-28',
        level: 28,
        main: 'Sunder',
        watch: 'Sunder hits harder than Cleave.',
        trigger: { from: 12, skill: 'Sunder' },
        measure: true,
      },
    ],
    ...overrides,
  },
});

const resolve = (steps: SeedSteps) => resolveSteps(steps, { requiredLevel });

describe('step roots', () => {
  it('publishes roots in reading order with a contiguous window', () => {
    const { roots, errors } = resolve({
      ...leveling(),
      maps: {
        sub: [
          {
            id: 'maps-white',
            level: 80,
            main: 'Boneshatter',
            watch: 'White maps.',
            trigger: { from: 28 },
            measure: true,
          },
        ],
      },
    });
    expect(errors).toEqual([]);
    expect(roots.map((root) => root.id)).toEqual(['leveling', 'maps']);
    expect(roots[0]!.sub.map((step) => [step.from, step.level])).toEqual([
      [1, 12],
      [13, 28],
    ]);
    expect(roots[1]!.sub[0]).toMatchObject({ root: 'maps', from: 29, level: 80 });
  });

  it('opens the first step at level 1 even when it is authored later', () => {
    const { roots } = resolve({
      leveling: {
        sub: [{ id: 'leveling-1-20', level: 20, main: 'Cleave', watch: 'Early acts.', measure: true }],
      },
    });
    expect(roots[0]!.sub[0]!.from).toBe(1);
  });

  it('rejects a root with no sub-steps', () => {
    const { errors } = resolve({ leveling: { sub: [] } });
    expect(errors).toContain('steps.leveling: needs at least one sub-step');
  });

  it('rejects a level that does not ascend', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 28, main: 'Boneshatter', watch: 'Late.', measure: true },
          { id: 'b', level: 28, main: 'Boneshatter', watch: 'Same level.', trigger: { from: 28 }, measure: true },
        ],
      }),
    );
    expect(errors).toContain('steps.leveling.sub[1] (b): level 28 must be after 28');
  });
});

describe('step triggers', () => {
  it('requires a trigger after the first step of a root', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 28, main: 'Sunder', watch: 'Later.', measure: true },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[1] (b): needs a trigger; only the first leveling step takes none',
    );
  });

  it('refuses a trigger on the first leveling step', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', trigger: { from: 1, skill: 'Cleave' }, measure: true },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[0] (a): the first leveling step opens the character and takes no trigger',
    );
  });

  it('rejects a gap between the previous level and the trigger', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 30, main: 'Sunder', watch: 'Later.', trigger: { from: 20 }, measure: true },
        ],
      }),
    );
    expect(errors).toContain(
      "steps.leveling.sub[1] (b): trigger.from must be the previous step's level (12), not 20",
    );
  });

  it('names at most one trigger kind, and allows a level-only boundary', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          {
            id: 'b',
            level: 28,
            main: 'Sunder',
            watch: 'Later.',
            trigger: { from: 12, skill: 'Sunder', link: 4 },
            measure: true,
          },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[1] (b): a trigger names at most one of skill, support, link, jewel, slot, budget (found 2)',
    );
  });

  it('accepts a level-only boundary with no trigger kind', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 28, main: 'Sunder', watch: 'Later.', trigger: { from: 12 }, measure: true },
        ],
      }),
    );
    expect(errors).toEqual([]);
  });

  it('refuses a trigger gem the character cannot hold yet', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 20, main: 'Sunder', watch: 'Later.', trigger: { from: 12, skill: 'Boneshatter' }, measure: true },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[1] (b): Boneshatter needs level 28, but the step is read at 20',
    );
  });

  it('rejects an unknown slot or budget', () => {
    const { errors } = resolve({
      ...leveling(),
      maps: {
        sub: [
          {
            id: 'maps-white',
            level: 80,
            main: 'Boneshatter',
            watch: 'White maps.',
            trigger: { from: 28, slot: 'weapon' },
            measure: true,
          },
        ],
      },
    });
    expect(errors).toEqual([]);

    const bad = resolveSteps(
      {
        maps: {
          sub: [
            { id: 'm', level: 80, main: 'Boneshatter', watch: 'White maps.', budget: 'nope', measure: true },
          ],
        },
      },
      { requiredLevel, knownBudgets: ['starting', 'early'] },
    );
    expect(bad.errors).toContain('steps.maps.sub[0] (m): unknown budget "nope"');
  });
});

describe('measurement', () => {
  it('requires a reason when a step has no snapshot', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.' },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[0] (a): a step without a snapshot needs a reason (set measure: true to record one)',
    );
  });

  it('accepts an editorial step that says why it has no snapshot', () => {
    const { roots, errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 28, main: 'Sunder', watch: 'Later.', trigger: { from: 12 }, reason: 'Same gear as the last step.' },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(roots[0]!.sub.map((step) => step.measure)).toEqual([true, false]);
    expect(measuredSteps(roots).map((step) => step.id)).toEqual(['a']);
  });

  it('rejects a main skill the step cannot hold', () => {
    const { errors } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 20, main: 'Boneshatter', watch: 'Too early for Boneshatter.', measure: true },
        ],
      }),
    );
    expect(errors).toContain(
      'steps.leveling.sub[0] (a): main skill Boneshatter needs level 28, but the step is read at 20',
    );
  });

  it('returns only the measured steps', () => {
    const { roots } = resolve(
      leveling({
        sub: [
          { id: 'a', level: 12, main: 'Cleave', watch: 'Early.', measure: true },
          { id: 'b', level: 28, main: 'Sunder', watch: 'Later.', trigger: { from: 12 }, reason: 'No gear changes.' },
          {
            id: 'c',
            level: 38,
            main: 'Sunder',
            watch: 'Brutality.',
            trigger: { from: 28, support: 'Brutality' },
            measure: true,
          },
        ],
      }),
    );
    expect(measuredSteps(roots).map((step) => step.id)).toEqual(['a', 'c']);
  });
});

describe('checkpoint band', () => {
  const resolveOne = (sub: Record<string, unknown>) =>
    resolveSteps(
      {
        leveling: {
          sub: [
            {
              id: 'leveling-1-12',
              level: 12,
              main: 'Cleave',
              watch: 'Cleave.',
              band: 'until-12',
              budget: 'starting',
              points: 12,
              labs: 0,
              enemyLevel: 13,
              measure: true,
            },
            sub as never,
          ],
        },
      },
      { requiredLevel, requireCheckpoint: true },
    );

  const step = (band: string) => ({
    id: 'leveling-28-38',
    level: 38,
    main: 'Sunder',
    watch: 'Sunder.',
    band,
    trigger: { from: 12 },
    measure: true,
    budget: 'early',
    points: 42,
    labs: 0,
    enemyLevel: 28,
  });

  it('rejects a band that ends before the step level', () => {
    const { errors } = resolveOne(step('until-28'));
    expect(errors.join('\n')).toContain('band "until-28" ends at 28');
  });

  it('accepts a band that matches the step level', () => {
    expect(resolveOne(step('until-38')).errors).toEqual([]);
  });
});

describe('measured step inputs', () => {
  it('reads every measurement input from the step itself', () => {
    const step = resolveSteps(
      {
        leveling: {
          sub: [
            {
              id: 'b',
              level: 38,
              main: 'Sunder',
              watch: 'Brutality.',
              band: 'until-28',
              budget: 'early',
              points: 30,
              labs: 0,
              enemyLevel: 28,
              trigger: { from: 12 },
              measure: true,
            },
          ],
        },
      },
      { requiredLevel },
    ).roots[0]!.sub[0]!;
    expect(resolveMeasuredStep(step)).toMatchObject({
      id: 'b',
      band: 'until-28',
      level: 38,
      budget: 'early',
      points: 30,
      labs: 0,
      enemyLevel: 28,
      gemQuality: 0,
    });
  });

  it('keeps the authored overrides instead of a shared band default', () => {
    const step = {
      root: 'maps' as const,
      id: 'maps-red',
      from: 91,
      level: 92,
      main: 'Boneshatter',
      band: 'maps-red',
      watch: 'Red maps with the six-link.',
      measure: true,
      budget: 'trade',
      points: 112,
      labs: 4,
      gemQuality: 20,
      enemyLevel: 83,
    };
    expect(resolveMeasuredStep(step)).toMatchObject({
      band: 'maps-red',
      budget: 'trade',
      points: 112,
      labs: 4,
      gemQuality: 20,
      enemyLevel: 83,
    });
  });

  it('carries the authored gems and flasks into the spec', () => {
    const step = {
      root: 'leveling' as const,
      id: 'leveling-1-12',
      from: 1,
      level: 12,
      main: 'Cleave',
      watch: 'Early acts.',
      measure: true,
      gems: [{ slot: 'Body Armour', gems: ['Cleave', 'Added Fire Damage'] }],
      flasks: [{ slot: 'life' as const, name: 'Small Life Flask' }],
    };
    const resolved = resolveMeasuredStep(step);
    expect(resolved.gems).toHaveLength(1);
    expect(resolved.flasks).toEqual([{ slot: 'life', name: 'Small Life Flask' }]);
  });
});
