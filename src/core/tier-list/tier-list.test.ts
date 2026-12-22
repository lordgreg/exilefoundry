import { describe, expect, it } from 'vitest';
import {
  TIER_LIST_CATEGORIES,
  TIER_GRADES,
  formatScore,
  groupTierList,
  rankTierList,
  scoreForCategory,
  tierForScore,
  type TierListBuild,
  type TierListTag,
  type UniqueRequirement,
} from './tier-list.ts';

function build(
  id: string,
  overrides: {
    game?: 'poe1' | 'poe2';
    ratings?: TierListBuild['ratings'];
    tags?: TierListTag[];
    uniqueRequirement?: UniqueRequirement;
  } = {},
): TierListBuild {
  return {
    id,
    game: overrides.game ?? 'poe1',
    name: id,
    className: 'Witch',
    ascendancy: 'Elementalist',
    mainSkill: 'Arc',
    summary: 'A sample build.',
    href: `./build.html#build=${id}`,
    ratings: overrides.ratings ?? { tankiness: 7, singleTarget: 8, clear: 7, cost: 7, leveling: 7 },
    uniqueRequirement: overrides.uniqueRequirement ?? 'none',
    requiredUniques: [],
    tags: overrides.tags ?? ['league-start', 'endgame', 'ssf'],
  };
}

describe('tier list categories', () => {
  it('defines the same three categories for both games with weights summing to 100', () => {
    expect(TIER_LIST_CATEGORIES.map((category) => category.id)).toEqual([
      'league-start',
      'endgame',
      'ssf',
    ]);
    for (const category of TIER_LIST_CATEGORIES) {
      expect(category.weights.reduce((sum, weight) => sum + weight.weight, 0)).toBe(100);
    }
  });

  it('gives identical scores and tiers to builds with identical inputs in either game', () => {
    const ratings = { tankiness: 6, singleTarget: 9, clear: 8, cost: 7, leveling: 8 };
    const poe1 = build('same-poe1', { game: 'poe1', ratings });
    const poe2 = build('same-poe2', { game: 'poe2', ratings });

    for (const category of TIER_LIST_CATEGORIES) {
      expect(scoreForCategory(poe2, category.id)).toBe(scoreForCategory(poe1, category.id));
    }
    for (const category of TIER_LIST_CATEGORIES) {
      const first = rankTierList([poe1], category.id)[0]!;
      const second = rankTierList([poe2], category.id)[0]!;
      expect(second.score).toBe(first.score);
      expect(second.tier).toBe(first.tier);
    }
  });

  it('ranks every eligible build on a gated board and every build on Endgame', () => {
    const tradeOnly = build('trade-only', {
      tags: ['endgame'],
      uniqueRequirement: 'trade',
    });
    const starter = build('starter', {
      tags: ['league-start', 'endgame', 'ssf'],
    });
    const commonUnique = build('common-unique', {
      tags: ['endgame', 'ssf'],
      uniqueRequirement: 'common',
    });

    expect(rankTierList([tradeOnly], 'endgame')).toHaveLength(1);
    expect(rankTierList([tradeOnly], 'league-start')).toHaveLength(0);
    expect(rankTierList([tradeOnly], 'ssf')).toHaveLength(0);
    expect(rankTierList([starter], 'league-start')).toHaveLength(1);
    expect(rankTierList([starter], 'ssf')).toHaveLength(1);
    expect(rankTierList([commonUnique], 'ssf')).toHaveLength(1);
    expect(rankTierList([commonUnique], 'league-start')).toHaveLength(0);
  });

  it('weights each category differently', () => {
    const ratings = { tankiness: 4, singleTarget: 10, clear: 8, cost: 5, leveling: 10 };
    const candidate = build('weighted', { ratings, tags: ['league-start', 'endgame', 'ssf'] });
    const start = scoreForCategory(candidate, 'league-start')!;
    const endgame = scoreForCategory(candidate, 'endgame')!;
    const ssf = scoreForCategory(candidate, 'ssf')!;

    expect(start).toBeCloseTo(7.5, 2);
    expect(endgame).toBeCloseTo(7.6, 2);
    expect(ssf).toBeCloseTo(6.35, 2);
  });

  it('leaves a build unranked when a weighted axis is missing', () => {
    const candidate = build('missing-axis', {
      ratings: { tankiness: 8, cost: 8 },
    });
    expect(scoreForCategory(candidate, 'league-start')).toBeUndefined();
  });
});

describe('tier boundaries and ordering', () => {
  it('maps exact thresholds to the shared grades', () => {
    expect(tierForScore(8)).toBe('S+');
    expect(tierForScore(7.99)).toBe('S');
    expect(tierForScore(7.5)).toBe('S');
    expect(tierForScore(7.49)).toBe('A');
    expect(tierForScore(7)).toBe('A');
    expect(tierForScore(6.99)).toBe('B');
    expect(tierForScore(6.5)).toBe('B');
    expect(tierForScore(6.49)).toBe('C');
    expect(formatScore(7.999)).toBe('8.0');
  });

  it('sorts by score, then tankiness, then name, and groups every grade', () => {
    const tall = build('beta', {
      ratings: { tankiness: 8, singleTarget: 8, clear: 7, cost: 8, leveling: 7 },
    });
    const fragile = build('alpha', {
      ratings: { tankiness: 6, singleTarget: 8, clear: 7, cost: 8, leveling: 7 },
    });
    const ranked = rankTierList([fragile, tall], 'endgame');

    expect(ranked.map((entry) => entry.build.id)).toEqual(['beta', 'alpha']);
    expect(ranked[0]!.score).toBeGreaterThan(ranked[1]!.score);

    const tiedA = build('alpha', {
      ratings: { tankiness: 8, singleTarget: 8, clear: 7, cost: 8, leveling: 7 },
    });
    const tiedB = build('beta', {
      ratings: { tankiness: 8, singleTarget: 8, clear: 7, cost: 8, leveling: 7 },
    });
    expect(rankTierList([tiedB, tiedA], 'endgame').map((entry) => entry.build.id)).toEqual([
      'alpha',
      'beta',
    ]);

    const groups = groupTierList(ranked);
    expect(groups.map((group) => group.tier)).toEqual([...TIER_GRADES]);
    expect(groups.reduce((sum, group) => sum + group.builds.length, 0)).toBe(ranked.length);
  });
});
