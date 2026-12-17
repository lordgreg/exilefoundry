import { describe, expect, it } from 'vitest';
import type { GameId } from '../../core/games/types.ts';
import { TIER_LIST_CATEGORIES, rankTierList } from '../../core/tier-list/tier-list.ts';
import { getBuildEntry } from '../../compiled-data/builds.ts';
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

  it('ranks every published guide on every category board for both games', () => {
    for (const game of GAMES) {
      const builds = tierListBuilds(game);
      for (const category of TIER_LIST_CATEGORIES) {
        expect(rankTierList(builds, category.id), `${game} ${category.id}`).toHaveLength(
          builds.length,
        );
      }
    }
  });

  it('keeps the SSF tag on PoE 1 guides and omits META and Dad chips', () => {
    const builds = tierListBuilds('poe1');
    for (const build of builds) {
      const labels = build.chips.map((chip) => chip.label);
      expect(labels, build.id).not.toContain('META');
      expect(labels, build.id).not.toContain('Dad');
      expect(labels.includes('SSF'), build.id).toBe(
        Boolean(getBuildEntry(build.id)?.chips?.some((chip) => chip.kind === 'ssf')),
      );
    }
  });
});
