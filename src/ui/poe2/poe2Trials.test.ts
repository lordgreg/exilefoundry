import { describe, expect, it } from 'vitest';
import { POE2_TRIAL_POINTS, poe2TrialMilestone } from './poe2Trials.ts';

describe('PoE 2 trial awards', () => {
  it('maps the four two-point awards in order', () => {
    expect(POE2_TRIAL_POINTS.map((milestone) => milestone.award)).toEqual([1, 2, 3, 4]);
    expect(POE2_TRIAL_POINTS.map((milestone) => milestone.points)).toEqual([
      'Points 1–2',
      'Points 3–4',
      'Points 5–6',
      'Points 7–8',
    ]);
    expect(poe2TrialMilestone(2)?.trial).toBe('Trial of Chaos');
    expect(poe2TrialMilestone(5)).toBeUndefined();
  });

  it('names the campaign trial and encounter for each early award', () => {
    expect(poe2TrialMilestone(1)).toMatchObject({
      trial: 'Trial of the Sekhemas',
      when: 'Act 2',
    });
    expect(poe2TrialMilestone(1)?.requirement).toContain('Balbala');
    expect(poe2TrialMilestone(2)?.requirement).toContain('Xyclucian');
  });

  it('lets either trial grant the endgame awards', () => {
    for (const award of [3, 4]) {
      const milestone = poe2TrialMilestone(award);
      expect(milestone?.trial).toBe('Endgame trial');
      expect(milestone?.requirement).toContain('Djinn Barya');
      expect(milestone?.requirement).toContain('Inscribed Ultimatum');
    }
    expect(poe2TrialMilestone(4)?.requirement).toContain('Trialmaster');
  });
});
