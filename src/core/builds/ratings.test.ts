import { describe, expect, it } from 'vitest';
import { canonicalRatings, medalFor } from './ratings.ts';

describe('canonical ratings', () => {
  it('keeps the authored numbers, including optional axes', () => {
    const ratings = {
      tankiness: 7,
      singleTarget: 8,
      clear: 6,
      cost: 8,
      leveling: 7,
    };
    expect(canonicalRatings(ratings)).toEqual(ratings);
  });

  it('accepts a build with only the two required axes', () => {
    expect(canonicalRatings({ tankiness: 5, cost: 5 })).toEqual({
      tankiness: 5,
      cost: 5,
    });
  });
});

describe('medal', () => {
  it('derives the medal from tankiness and cost', () => {
    expect(medalFor({ tankiness: 10, cost: 10 })).toBe('S+');
    expect(medalFor({ tankiness: 9, cost: 9 })).toBe('S');
    expect(medalFor({ tankiness: 10, cost: 4 })).toBe('B');
    expect(medalFor({ tankiness: 4, cost: 7 })).toBe('C');
  });

  it('ignores the optional editorial axes', () => {
    const ratings = { tankiness: 8, cost: 8 };
    expect(medalFor({ ...ratings, singleTarget: 1, clear: 10, leveling: 1 })).toBe(
      medalFor(ratings),
    );
  });
});
