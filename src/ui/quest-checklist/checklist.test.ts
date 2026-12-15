import { describe, expect, it } from 'vitest';
import { CHECKLISTS, actsOf } from './checklist.ts';

describe('PoE 2 campaign rewards', () => {
  it('covers the six-act campaign without presenting removed Interlude objectives', () => {
    const rewards = CHECKLISTS.poe2;
    expect(actsOf(rewards)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rewards.find((entry) => entry.reward === '+40 to Spirit')).toMatchObject({
      act: 5,
      where: 'Blighted Crypt',
    });
    expect(rewards.map(({ objective, where }) => `${objective} ${where}`).join('\n'))
      .not.toMatch(/Interlude|Kriar Village|Qimah/i);
  });
});
