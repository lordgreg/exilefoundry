import { describe, expect, it } from 'vitest';
import { ascendancyPathIds } from './ascendancy-paths.ts';

describe('ascendancyPathIds', () => {
  const edges = [
    [1, 2],
    [2, 3],
    [1, 4],
    [4, 5],
    [5, 6],
  ] as const;

  it('lights the start and every node between it and the selected notables', () => {
    expect([...ascendancyPathIds(edges, 1, [3, 6])].sort((a, b) => a - b))
      .toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps the start lit even when a target is not in the component', () => {
    expect([...ascendancyPathIds(edges, 1, [99])]).toEqual([1]);
  });

  it('does not mark sibling branches that lead to unselected notables', () => {
    expect([...ascendancyPathIds(edges, 1, [3])].sort((a, b) => a - b))
      .toEqual([1, 2, 3]);
  });
});
