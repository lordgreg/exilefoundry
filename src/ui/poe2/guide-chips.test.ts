import { describe, expect, it } from 'vitest';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { guideChips, poe2RequiredUniques } from './guide-chips.ts';

describe('PoE 2 guide chips', () => {
  it('tags guides with no required unique as SSF', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'whirling-assault-martial-artist')!;
    expect(poe2RequiredUniques(guide)).toEqual([]);
    expect(guideChips(guide).some((chip) => chip.kind === 'ssf' && chip.label === 'SSF')).toBe(true);
  });

  it('ignores optional unique upgrades when claiming SSF', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'eviscerate-master-at-arms')!;
    expect(poe2RequiredUniques(guide)).toEqual([]);
    expect(guideChips(guide).some((chip) => chip.kind === 'ssf' && chip.label === 'SSF')).toBe(true);
  });

  it('does not tag guides with required uniques as SSF', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'sunder-titan')!;
    expect(poe2RequiredUniques(guide).length).toBeGreaterThan(0);
    expect(guideChips(guide).some((chip) => chip.kind === 'ssf')).toBe(false);
  });
});
