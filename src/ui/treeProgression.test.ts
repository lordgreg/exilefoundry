import { describe, expect, it } from 'vitest';
import type { StepViewStep } from '../core/builds/stepView.ts';
import type { CheckpointMeasurement, TreeView } from '../core/builds/types.ts';
import {
  checkpointTreeLabel,
  checkpointTreeOptions,
  resolveCheckpointTree,
  treeProgression,
} from './treeProgression.ts';

function tree(...ids: number[]): TreeView {
  return {
    nodes: ids.map((id) => ({ id, x: id, y: id, notable: false, name: `Node ${id}` })),
    edges: [],
    notables: [],
  };
}

function measurement(level: number, options: { tree?: TreeView } = {}): CheckpointMeasurement {
  return {
    level,
    budget: 'test',
    metrics: {
      dps: 0,
      dpsSource: 'player',
      life: 0,
      energyShield: 0,
      ehp: 0,
      chaosResist: 0,
      nodes: 0,
      ascendancy: 0,
      maxHit: 0,
      resists: [0, 0, 0],
    },
    ...(options.tree ? { tree: options.tree } : {}),
  };
}

function step(
  id: string,
  level: number,
  from: number,
  measured = true,
): StepViewStep {
  return {
    id,
    root: 'leveling',
    level,
    from,
    measured,
    ...(measured ? { measurementKey: id } : {}),
  };
}

describe('treeProgression', () => {
  it('does not mark nodes at the first checkpoint when no prior allocation exists', () => {
    expect([...treeProgression(tree(1, 2))]).toEqual([]);
  });

  it('marks allocations as retained, new, or refunded between checkpoints', () => {
    expect([...treeProgression(tree(2, 3), tree(1, 2))]).toEqual([
      [2, 'retained'],
      [3, 'new'],
      [1, 'refunded'],
    ]);
  });

  it('treats a missing prior allocation as the first checkpoint', () => {
    expect([...treeProgression(tree(4), undefined)]).toEqual([]);
  });
});

describe('checkpointTreeOptions', () => {
  it('offers every earlier measured checkpoint, nearest first, and keeps a nonadjacent choice', () => {
    const steps = [step('a', 12, 1), step('b', 28, 13), step('c', 38, 29)];
    const gates = { a: measurement(12, { tree: tree(1) }), b: measurement(28, { tree: tree(1, 2) }), c: measurement(38, { tree: tree(1, 2, 3) }) };

    const options = checkpointTreeOptions(steps, 'c', gates);

    expect(options.map((option) => option.measurementKey)).toEqual(['b', 'a']);
    expect(resolveCheckpointTree(options, 'a')).toMatchObject({ measurementKey: 'a', tree: tree(1) });
  });

  it('keeps reading order across roots, nearest first', () => {
    const steps: StepViewStep[] = [
      { ...step('leveling-68', 68, 39), root: 'leveling' },
      { ...step('maps-white', 80, 69), root: 'maps' },
      { ...step('maps-red', 90, 81), root: 'maps' },
      { ...step('pinnacle', 96, 91), root: 'endgame' },
    ];
    const gates = {
      'leveling-68': measurement(68, { tree: tree(1) }),
      'maps-white': measurement(80, { tree: tree(1, 2) }),
      'maps-red': measurement(90, { tree: tree(1, 2, 3) }),
      pinnacle: measurement(96, { tree: tree(1, 2, 3, 4) }),
    };

    const options = checkpointTreeOptions(steps, 'pinnacle', gates);

    expect(options.map((option) => option.measurementKey)).toEqual([
      'maps-red',
      'maps-white',
      'leveling-68',
    ]);
    expect(options.map((option) => option.label)).toEqual([
      'Maps · Lv 90',
      'Maps · Lv 80',
      'Leveling · Lv 39–68',
    ]);
  });

  it('defaults to the nearest earlier checkpoint when nothing is selected or the choice is stale', () => {
    const steps = [step('a', 12, 1), step('b', 28, 13), step('c', 38, 29)];
    const gates = { a: measurement(12, { tree: tree(1) }), b: measurement(28, { tree: tree(1, 2) }), c: measurement(38, { tree: tree(1, 2, 3) }) };
    const options = checkpointTreeOptions(steps, 'c', gates);

    expect(resolveCheckpointTree(options, null)).toMatchObject({ measurementKey: 'b' });
    expect(resolveCheckpointTree(options, 'gone')).toMatchObject({ measurementKey: 'b' });
  });

  it('offers no comparison when the displayed measurement is missing, tree-less or unknown', () => {
    const steps = [step('a', 12, 1), step('b', 28, 13)];

    expect(checkpointTreeOptions(steps, 'b', { a: measurement(12, { tree: tree(1) }) })).toEqual([]);
    expect(checkpointTreeOptions(steps, 'b', { a: measurement(12, { tree: tree(1) }), b: measurement(28) })).toEqual([]);
    expect(checkpointTreeOptions(steps, 'nope', { a: measurement(12, { tree: tree(1) }) })).toEqual([]);
  });

  it('offers no comparison when the displayed measurement is present but not a build step', () => {
    const steps = [step('a', 12, 1)];
    const gates = {
      a: measurement(12, { tree: tree(1) }),
      orphan: measurement(28, { tree: tree(1, 2) }),
    };

    expect(checkpointTreeOptions(steps, 'orphan', gates)).toEqual([]);
  });

  it('skips tree-less earlier measurements instead of showing an empty comparison', () => {
    const steps = [step('a', 12, 1), step('b', 28, 13), step('c', 38, 29), step('d', 68, 39)];
    const gates = {
      a: measurement(12, { tree: tree(1) }),
      b: measurement(28, { tree: tree(1) }),
      c: measurement(38),
      d: measurement(68, { tree: tree(1, 2) }),
    };

    expect(checkpointTreeOptions(steps, 'd', gates).map((option) => option.measurementKey)).toEqual(['b', 'a']);
  });

  it('anchors on the displayed measured checkpoint so an editorial fallback cannot compare a gate to itself', () => {
    const steps = [step('a', 12, 1), step('b', 28, 13), step('editorial', 38, 29, false)];
    const gates = { a: measurement(12, { tree: tree(1) }), b: measurement(28, { tree: tree(1, 2) }) };

    // The editorial step fell back to b, so b is the current tree and must not
    // be offered as its own comparison; only a remains earlier.
    expect(checkpointTreeOptions(steps, 'b', gates).map((option) => option.measurementKey)).toEqual(['a']);
    // A fallback to the first measured checkpoint has nothing earlier at all.
    expect(checkpointTreeOptions([step('editorial', 28, 1, false), step('a', 12, 1)], 'a', gates)).toEqual([]);
  });

  it('deduplicates steps that share a measurement key', () => {
    const steps = [
      step('a', 12, 1),
      { ...step('alias', 20, 13), measurementKey: 'a' },
      step('c', 38, 29),
    ];
    const gates = { a: measurement(12, { tree: tree(1) }), c: measurement(38, { tree: tree(1, 2) }) };

    expect(checkpointTreeOptions(steps, 'c', gates).map((option) => option.measurementKey)).toEqual(['a']);
  });
});

describe('checkpointTreeLabel', () => {
  it('uses the authored root and the measured level, not an inferred step level', () => {
    expect(checkpointTreeLabel(step('a', 12, 1), 12)).toBe('Leveling · Lv 1–12');
    expect(checkpointTreeLabel(step('b', 38, 13), 40)).toBe('Leveling · Lv 13–40');
    expect(checkpointTreeLabel({ ...step('maps', 90, 68), root: 'maps' }, 90)).toBe('Maps · Lv 90');
  });
});
