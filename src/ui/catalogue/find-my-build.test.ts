import { describe, expect, it } from 'vitest';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import {
  availablePlaystyles, availablePreferences, rankCandidates, surpriseCandidate, wizardCandidates,
} from './find-my-build.ts';

const candidates = wizardCandidates(POE2_GUIDES);

describe('Find my build catalogue', () => {
  it('includes every catalogued guide with a first leveling checkpoint in the questions and results', () => {
    const eligible = POE2_GUIDES.filter(guide => guide.steps.leveling?.sub[0]);
    expect(candidates.map(candidate => candidate.guide.id)).toEqual(eligible.map(guide => guide.id));
    const reachable = new Set(availablePlaystyles(candidates).flatMap(style =>
      rankCandidates(candidates, style).map(candidate => candidate.guide.id)));
    expect(reachable).toEqual(new Set(eligible.map(guide => guide.id)));
    for (const candidate of candidates) {
      expect(candidate.firstStepId).toBe(candidate.guide.steps.leveling?.sub[0]?.id);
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
      ['melee', 'Cyclone', 'trinity-cyclone-master-at-arms'],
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
    const pool = wizardCandidates([...POE2_GUIDES, future, { ...seed, id: 'no-leveling', steps: {} }]);
    expect(availablePlaystyles(pool)).toContain('other');
    expect(availablePreferences(pool, 'other')).toContain('New Skill');
    expect(rankCandidates(pool, 'other', 'New Skill')[0]?.guide.id).toBe(future.id);
    expect(pool.some(candidate => candidate.guide.id === 'no-leveling')).toBe(false);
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
