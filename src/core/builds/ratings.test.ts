import { describe, expect, it } from 'vitest';
import { canonicalRatings, endgameRatingFor, medalFor } from './ratings.ts';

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
  it('derives the medal from the weighted Endgame tier grade', () => {
    const perfect = { tankiness: 10, singleTarget: 10, clear: 10, cost: 10 };
    expect(medalFor(perfect)).toBe('S+');
    expect(endgameRatingFor(perfect)).toEqual({ medal: 'S+', score: 10 });

    const strong = { tankiness: 8, singleTarget: 8, clear: 8, cost: 7 };
    expect(medalFor(strong)).toBe('S');

    const solid = { tankiness: 7, singleTarget: 7, clear: 7, cost: 7 };
    expect(medalFor(solid)).toBe('A');

    const steady = { tankiness: 6, singleTarget: 7, clear: 7, cost: 6 };
    expect(medalFor(steady)).toBe('B');

    const weak = { tankiness: 4, singleTarget: 5, clear: 6, cost: 3 };
    expect(medalFor(weak)).toBe('C');
  });

  it('ignores campaign leveling and requires all four endgame axes', () => {
    const ratings = { tankiness: 8, singleTarget: 8, clear: 8, cost: 7 };
    expect(medalFor({ ...ratings, leveling: 1 })).toBe(medalFor(ratings));
    expect(medalFor({ ...ratings, leveling: 10 })).toBe(medalFor(ratings));
    expect(medalFor({ tankiness: 8, cost: 8 })).toBeUndefined();
  });
});
