import { describe, expect, it } from 'vitest';
import type { GameId } from '../../core/games/types.ts';
import { TIER_LIST_CATEGORIES, rankTierList } from '../../core/tier-list/tier-list.ts';
import { getBuildEntry } from '../../compiled-data/builds.ts';
import { poe1TierBuild, tierListBuilds } from './tier-list-data.ts';

const GAMES: GameId[] = ['poe1', 'poe2'];

describe('tier list game data', () => {
  it.each(GAMES)('ranks every category for %s from the shared shape', (game) => {
    const builds = tierListBuilds(game);
    expect(builds.length).toBeGreaterThan(0);
    for (const category of TIER_LIST_CATEGORIES) {
      expect(rankTierList(builds, category.id).length, `${game} ${category.id}`).toBeGreaterThan(0);
    }
  });

  it('ranks every published guide on Endgame and only eligible builds on gated boards', () => {
    for (const game of GAMES) {
      const builds = tierListBuilds(game);
      expect(rankTierList(builds, 'endgame'), `${game} endgame`).toHaveLength(builds.length);
      for (const categoryId of ['league-start', 'ssf'] as const) {
        const ranked = rankTierList(builds, categoryId);
        expect(ranked.length, `${game} ${categoryId}`).toBeLessThan(builds.length);
        for (const { build } of ranked) {
          expect(build.tags, `${game} ${build.id} ${categoryId}`).toContain(categoryId);
        }
      }
    }
  });

  it('keeps trade-required builds off the League start and SSF boards', () => {
    for (const game of GAMES) {
      const builds = tierListBuilds(game);
      const tradeBuilds = builds.filter((build) => build.uniqueRequirement === 'trade');
      expect(tradeBuilds.length, `${game} trade builds`).toBeGreaterThan(0);
      for (const categoryId of ['league-start', 'ssf'] as const) {
        const rankedIds = new Set(rankTierList(builds, categoryId).map(({ build }) => build.id));
        for (const build of tradeBuilds) {
          expect(rankedIds.has(build.id), `${game} ${build.id} ${categoryId}`).toBe(false);
        }
      }
    }
  });

  it.each(GAMES)('keeps %s role tags aligned with unique requirements', (game) => {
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
    const guide = getBuildEntry('penance-brand-elementalist')!;
    const cheapUnique = poe1TierBuild({ ...guide, chips: [{ label: 'SSF', kind: 'ssf', title: 'The required uniques are cheap drops.' }] });
    expect(cheapUnique.uniqueRequirement).toBe('common');
    expect(cheapUnique.tags).toContain('ssf');
    expect(cheapUnique.tags).not.toContain('league-start');
  });
});
