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
  it('shows every wisdom and portal scroll stack in soft without map icons or alerts', () => {
    const filter = compiled('leveling', 'soft');
    for (const name of ['Scroll of Wisdom', 'Portal Scroll']) {
      for (const stackSize of [1, 3, 20]) {
        const result = evaluateRules(filter.rules, scroll(name, stackSize));
        expect(result.shown, `${name} x${stackSize}`).toBe(true);
        expect(result.rule?.comment, `${name} x${stackSize}`).toBe(
          'Scrolls - all stacks',
        );
        expect(result.rule?.style?.minimapIcon).toBeUndefined();
        expect(result.rule?.style?.alertSound).toBeUndefined();
        expect(emitRules([result.rule!])).not.toMatch(
          /MinimapIcon|PlayAlertSound/,
        );
      }
    }
  });

  it('preserves strict and uber stack cutoffs and styles qualifying stacks icon-free', () => {
    for (const strictness of ['strict', 'uber'] as const) {
      const filter = compiled('leveling', strictness);
      for (const name of ['Scroll of Wisdom', 'Portal Scroll']) {
        for (const stackSize of [1, 2]) {
          expect(
            evaluateRules(filter.rules, scroll(name, stackSize)).shown,
            `${strictness}: ${name} x${stackSize}`,
          ).toBe(false);
        }
        for (const stackSize of [3, 10]) {
          const result = evaluateRules(filter.rules, scroll(name, stackSize));
          expect(result.shown, `${strictness}: ${name} x${stackSize}`).toBe(
            true,
          );
          expect(result.rule?.style?.minimapIcon).toBeUndefined();
          expect(result.rule?.style?.alertSound).toBeUndefined();
        }
      }
    }
  });

  it('leaves endgame scroll visibility on its existing strictness rules', () => {
    for (const name of ['Scroll of Wisdom', 'Portal Scroll']) {
      expect(
        evaluateRules(compiled('endgame', 'soft').rules, scroll(name, 1)).shown,
      ).toBe(true);
      expect(
        evaluateRules(compiled('endgame', 'strict').rules, scroll(name, 1))
          .shown,
      ).toBe(false);
    }
  });
});
