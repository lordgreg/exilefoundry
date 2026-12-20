import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { emitRules } from './emit.ts';
import { compileFilter } from './generate.ts';

const scroll = (name: string, stackSize: number): PreviewItem => ({
  id: `${name}-${stackSize}`,
  name,
  itemClass: 'Stackable Currency',
  baseType: name,
  rarity: 'Normal',
  itemLevel: 1,
  stackSize,
});

function compiled(
  phase: 'leveling' | 'endgame',
  strictness: 'soft' | 'strict' | 'uber',
) {
  return compileFilter({
    selection: { mode: 'family', familyId: 'minion' },
    phase,
    strictness,
  });
}

describe('leveling scroll visibility and styling', () => {
  it('shows every wisdom and portal scroll stack in leveling soft without icons or alerts', () => {
    const filter = compiled('leveling', 'soft');
    for (const name of ['Scroll of Wisdom', 'Portal Scroll']) {
      for (const stackSize of [1, 3, 20]) {
        const result = evaluateRules(filter.rules, scroll(name, stackSize));
        expect(result.shown, `${name} x${stackSize}`).toBe(true);
        expect(result.rule?.comment, `${name} x${stackSize}`).toBe(
          'Low shards and scrolls - campaign soft',
        );
        expect(result.rule?.style?.minimapIcon).toBeUndefined();
        expect(result.rule?.style?.alertSound).toBeUndefined();
        expect(emitRules([result.rule!])).not.toMatch(
          /MinimapIcon|PlayAlertSound/,
        );
      }
    }
  });

  it('shows low-level shards only in leveling soft', () => {
    const shard: PreviewItem = {
      id: 'alchemy-shard',
      name: 'Alchemy Shard',
      itemClass: 'Stackable Currency',
      baseType: 'Alchemy Shard',
      rarity: 'Normal',
      itemLevel: 1,
      stackSize: 1,
    };
    expect(evaluateRules(compiled('leveling', 'soft').rules, shard).shown).toBe(true);
    for (const [phase, strictness] of [
      ['leveling', 'strict'],
      ['leveling', 'uber'],
      ['endgame', 'soft'],
      ['endgame', 'strict'],
      ['endgame', 'uber'],
    ] as const) {
      expect(
        evaluateRules(compiled(phase, strictness).rules, shard).shown,
        `${phase} ${strictness}`,
      ).toBe(false);
    }
  });

  it('hides Scroll of Wisdom outside campaign soft and preserves Portal Scroll stack cutoffs', () => {
    for (const strictness of ['strict', 'uber'] as const) {
      const filter = compiled('leveling', strictness);
      for (const stackSize of [1, 2, 3, 10]) {
        expect(
          evaluateRules(filter.rules, scroll('Scroll of Wisdom', stackSize)).shown,
          `${strictness}: Scroll of Wisdom x${stackSize}`,
        ).toBe(false);
      }
      for (const stackSize of [1, 2]) {
        expect(
          evaluateRules(filter.rules, scroll('Portal Scroll', stackSize)).shown,
          `${strictness}: Portal Scroll x${stackSize}`,
        ).toBe(false);
      }
      for (const stackSize of [3, 10]) {
        const result = evaluateRules(filter.rules, scroll('Portal Scroll', stackSize));
        expect(result.shown, `${strictness}: Portal Scroll x${stackSize}`).toBe(true);
        expect(result.rule?.style?.minimapIcon).toBeUndefined();
        expect(result.rule?.style?.alertSound).toBeUndefined();
      }
    }
  });

  it('hides Scroll of Wisdom in endgame while Portal Scroll follows existing tiers', () => {
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      expect(
        evaluateRules(compiled('endgame', strictness).rules, scroll('Scroll of Wisdom', 1)).shown,
        `endgame ${strictness}`,
      ).toBe(false);
    }
    expect(
      evaluateRules(compiled('endgame', 'soft').rules, scroll('Portal Scroll', 1)).shown,
    ).toBe(true);
    expect(
      evaluateRules(compiled('endgame', 'strict').rules, scroll('Portal Scroll', 1)).shown,
    ).toBe(false);
  });
});
