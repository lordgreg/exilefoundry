import { describe, expect, it } from 'vitest';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { BUILDS, publishedBuilds } from '../../compiled-data/builds.ts';
import type { Build } from '../../core/builds/types.ts';
import { enrichPoe1 } from '../../compiled-data/poe1-guide.ts';
import { poe1WizardGuides, poe2WizardGuides, wizardGuides } from './find-my-build-data.ts';
import { findMyBuildGame, findMyBuildHref, gameSelectionDestination } from '../site-header-navigation.ts';
import {
  FUN_FACTORS, FUN_FACTOR_IDS, MIN_FUN_FACTORS, availablePlaystyles, availablePreferences,
  candidatesForPlaystyle, funMatchScore, rankCandidates, rankCandidatesByFun, surpriseCandidate, wizardCandidates,
  recommendationHref,
} from './find-my-build.ts';

const candidates = wizardCandidates(poe2WizardGuides(POE2_GUIDES));

describe('Find my build catalogue', () => {
  it('includes every catalogued guide with a first leveling checkpoint in the questions and results', () => {
    const eligible = POE2_GUIDES.filter(guide => guide.steps.leveling?.sub[0]);
    expect(candidates.map(candidate => candidate.guide.id)).toEqual(eligible.map(guide => guide.id));
    const reachable = new Set(availablePlaystyles(candidates).flatMap(style =>
      rankCandidates(candidates, style).map(candidate => candidate.guide.id)));
    expect(reachable).toEqual(new Set(eligible.map(guide => guide.id)));
    for (const candidate of candidates) {
      expect(candidate.firstStepId).toBe(POE2_GUIDES.find(guide => guide.id === candidate.guide.id)?.steps.leveling?.sub[0]?.id);
      for (const style of candidate.playstyles) {
        expect(availablePreferences(candidates, style)).toContain(candidate.guide.mainSkill);
        expect(rankCandidates(candidates, style, candidate.guide.mainSkill)).toContain(candidate);
      }
    }
  });

  it('finds the previously missing archetypes and puts the requested skill first', () => {
    for (const [style, skill, id] of [
      ['traps', 'Dart Traps', 'infiltrator-traps'],
      ['melee', 'Charged Slash', 'charged-slash-master-of-arms'],
      ['melee', 'Cyclone', 'cyclone-master-at-arms'],
      ['minions', 'Wild Protector', 'minion-army-spirit-walker'],
    ] as const) {
      expect(availablePreferences(candidates, style)).toContain(skill);
      expect(rankCandidates(candidates, style, skill)[0]?.guide.id).toBe(id);
    }
    const poison = candidates.find(candidate => candidate.guide.id === 'poisonburst-arrow-pathfinder')!;
    expect(poison.playstyles).toEqual(expect.arrayContaining(['ranged', 'dot']));
  });

  it('automatically includes a new guide and ignores one with no leveling entry', () => {
    const seed = POE2_GUIDES[0]!;
    const future = { ...seed, id: 'future-guide', mainSkill: 'New Skill', family: 'hybrid' };
    const pool = wizardCandidates(poe2WizardGuides([...POE2_GUIDES, future, { ...seed, id: 'no-leveling', steps: {} }]));
    expect(availablePlaystyles(pool)).toContain('other');
    expect(availablePreferences(pool, 'other')).toContain('New Skill');
    expect(rankCandidates(pool, 'other', 'New Skill')[0]?.guide.id).toBe(future.id);
    expect(pool.some(candidate => candidate.guide.id === 'no-leveling')).toBe(false);
  });

  it('detects single-guide playstyles that can skip the fun-factor picker', () => {
    expect(candidatesForPlaystyle(candidates, 'traps').map(candidate => candidate.guide.id))
      .toEqual(['infiltrator-traps']);
    expect(candidatesForPlaystyle(candidates, 'minions').length).toBeGreaterThan(1);
  });

  it('ranks guides by picked fun factors with an optional playstyle filter', () => {
    expect(MIN_FUN_FACTORS).toBe(3);
    expect(FUN_FACTORS).toHaveLength(10);
    expect(FUN_FACTORS.map(factor => factor.id)).toEqual([...FUN_FACTOR_IDS]);
    for (const candidate of candidates) {
      expect(candidate.guide.funRatings, candidate.guide.id).toBeDefined();
      for (const id of FUN_FACTOR_IDS) {
        const value = candidate.guide.funRatings?.[id];
        expect(value, `${candidate.guide.id} ${id}`).toBeGreaterThanOrEqual(1);
        expect(value, `${candidate.guide.id} ${id}`).toBeLessThanOrEqual(10);
      }
    }

    const minionPick = rankCandidatesByFun(candidates, 'minions', ['smash', 'spectacle', 'progression'])[0];
    expect(minionPick?.guide.id).toBe('minion-army-spirit-walker');
    expect(funMatchScore(minionPick!, ['smash', 'spectacle', 'progression'])).toBeGreaterThan(8);

    const comboPick = rankCandidatesByFun(candidates, undefined, ['combo', 'active', 'mastery'])[0];
    expect(comboPick?.guide.id).toBe('assassin-shroud');
    expect(rankCandidatesByFun(candidates, undefined, ['combo', 'active', 'mastery'])).toHaveLength(candidates.length);

    const poe1 = wizardCandidates(wizardGuides('poe1'));
    expect(poe1.length).toBeGreaterThan(0);
    for (const candidate of poe1) {
      expect(candidate.guide.funRatings, candidate.guide.id).toBeDefined();
      for (const id of FUN_FACTOR_IDS) {
        const value = candidate.guide.funRatings?.[id];
        expect(value, `${candidate.guide.id} ${id}`).toBeGreaterThanOrEqual(1);
        expect(value, `${candidate.guide.id} ${id}`).toBeLessThanOrEqual(10);
      }
    }
    expect(rankCandidatesByFun(poe1, 'melee', ['combo', 'active', 'mastery'])[0]?.guide.id)
      .toBe('meta-cyclone-of-tumult-slayer');
    expect(rankCandidatesByFun(poe1, undefined, ['combo', 'active', 'mastery'])).toHaveLength(poe1.length);
  });

  it('surprise can select every eligible build and avoids immediate repetition', () => {
    const surprised = candidates.map((_, index) =>
      surpriseCandidate(candidates, undefined, () => (index + 0.5) / candidates.length));
    expect(surprised).toEqual(candidates);
    expect(surpriseCandidate(candidates, candidates[0]?.guide.id, () => 0)).toBe(candidates[1]);
    expect(surpriseCandidate(candidates.slice(0, 1), candidates[0]?.guide.id)).toBe(candidates[0]);
    expect(surpriseCandidate([])).toBeUndefined();
  });
});

describe('Shared game wizard', () => {
  const poe1 = wizardCandidates(wizardGuides('poe1'));
  const details = import.meta.glob<Build>(
    '../../builds-poe1/*.json',
    { eager: true, import: 'default' },
  );

  it('uses the verified PoE1 catalogue and the actual authored checkpoint, tags and trade-off', () => {
    expect(poe1.map(candidate => candidate.guide.id)).toEqual(publishedBuilds().map(build => build.id));
    for (const candidate of poe1) {
      const build = enrichPoe1(details[`../../builds-poe1/${candidate.guide.id}.json`]!);
      expect(candidate.firstStepId).toBe(build.steps?.find(root => root.id === 'leveling')?.sub[0]?.id);
      expect(candidate.guide.tradeoff).toBe(build.cons[0]?.text);
      expect(candidate.guide.tags).toEqual(expect.arrayContaining(build.gemInfo?.[build.mainSkill]?.tags ?? []));
    }
  });

  it('makes every guide reachable through the shared questions, rankings and surprise in its own game', () => {
    for (const game of ['poe1', 'poe2'] as const) {
      const pool = wizardCandidates(wizardGuides(game));
      expect(pool.length).toBeGreaterThan(0);
      const reachable = new Set(availablePlaystyles(pool).flatMap(style => rankCandidates(pool, style)));
      expect(reachable).toEqual(new Set(pool));
      for (const [index, candidate] of pool.entries()) {
        expect(candidate.guide.game).toBe(game);
        expect(recommendationHref(candidate)).toBe(
          `/build/${game}/${candidate.guide.id}.html#build=${candidate.guide.id}&step=${candidate.firstStepId}`,
        );
        expect(surpriseCandidate(pool, undefined, () => (index + 0.5) / pool.length)).toBe(candidate);
        for (const style of candidate.playstyles) {
          expect(availablePreferences(pool, style)).toContain(candidate.guide.mainSkill);
          expect(rankCandidates(pool, style, candidate.guide.mainSkill)).toContain(candidate);
        }
      }
    }
  });

  it('shows only verified guides with checkpoints and automatically accepts a new verified entry', () => {
    const seed = BUILDS.find(build => build.status === 'verified' && build.wizard)!;
    const pool = wizardCandidates(poe1WizardGuides([
      { ...seed, id: 'future', mainSkill: 'Future Skill' },
      { ...seed, id: 'draft', status: 'draft' },
      { ...seed, id: 'stale', status: 'stale' },
      { ...seed, id: 'no-checkpoint', wizard: undefined },
    ]));
    expect(pool.map(candidate => candidate.guide.id)).toEqual(['future']);
    expect(pool[0]?.preferences).toContain('Future Skill');
  });

  it('uses game-specific skill facts and catalogue mechanics (including totems)', () => {
    expect(rankCandidates(poe1, 'melee', 'Cyclone of Tumult')[0]?.guide.id).toBe('meta-cyclone-of-tumult-slayer');
    expect(rankCandidates(poe1, 'totems').map(candidate => candidate.guide.id)).toContain('meta-storm-burst-repulsion-hierophant');
    expect(rankCandidates(poe1, 'dot').map(candidate => candidate.guide.id)).toContain('righteous-fire-chieftain');
    expect(availablePlaystyles(poe1)).not.toContain('traps');
    expect(availablePlaystyles(candidates)).toContain('traps');
  });

  it('preserves the original bare PoE2 route and switches games within the wizard', () => {
    expect(findMyBuildGame('')).toBe('poe2');
    for (const game of ['poe1', 'poe2'] as const) {
      expect(findMyBuildGame(`?game=${game}`)).toBe(game);
      expect(findMyBuildHref(game)).toBe(`/find-my-build.html?game=${game}`);
      expect(gameSelectionDestination(game, 'find-my-build')).toBe(findMyBuildHref(game));
    }
  });
});
