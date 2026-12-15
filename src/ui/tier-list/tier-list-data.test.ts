import { describe, expect, it } from 'vitest';
import type { GameId } from '../../core/games/types.ts';
import { TIER_LIST_CATEGORIES, rankTierList } from '../../core/tier-list/tier-list.ts';
import { tierListBuilds } from './tier-list-data.ts';

const GAMES: GameId[] = ['poe1', 'poe2'];

describe('tier list game data', () => {
  it.each(GAMES)('ranks every category for %s from the shared shape', (game) => {
    const builds = tierListBuilds(game);
    expect(builds.length).toBeGreaterThan(0);
    for (const category of TIER_LIST_CATEGORIES) {
      expect(rankTierList(builds, category.id).length, `${game} ${category.id}`).toBeGreaterThan(0);
    }
  });

  it.each(GAMES)('keeps %s eligibility tags aligned with unique requirements', (game) => {
    for (const build of tierListBuilds(game)) {
      if (build.tags.includes('league-start')) {
        expect(build.uniqueRequirement, `${game} ${build.id} league start`).toBe('none');
      }
      if (build.tags.includes('ssf')) {
        expect(build.uniqueRequirement, `${game} ${build.id} ssf`).not.toBe('trade');
      }
    }
  });

  it('allows cheap PoE 1 uniques in SSF without calling them league starters', () => {
    const arc = tierListBuilds('poe1').find((build) => build.id === 'arc-elementalist')!;
    expect(arc.uniqueRequirement).toBe('common');
    expect(arc.tags).toContain('ssf');
    expect(arc.tags).not.toContain('league-start');
  });
});
