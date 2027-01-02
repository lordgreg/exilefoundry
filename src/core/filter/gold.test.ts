import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { generateFilter } from './generate.ts';
import type { Phase, Strictness } from './presets.ts';
import { COLORS, type Rule } from './types.ts';

const selection = { mode: 'family' as const, familyId: 'minion' as const };
const settings = [
  ['leveling', 'soft'],
  ['leveling', 'strict'],
  ['leveling', 'uber'],
  ['endgame', 'soft'],
  ['endgame', 'strict'],
  ['endgame', 'uber'],
] as const satisfies readonly (readonly [Phase, Strictness])[];

function gold(areaLevel: number, stackSize: number): PreviewItem {
  return {
    id: `gold-${areaLevel}-${stackSize}`,
    name: 'Gold',
    itemClass: 'Stackable Currency',
    baseType: 'Gold',
    rarity: 'Currency',
    itemLevel: 1,
    areaLevel,
    stackSize,
  };
}

function expectedGold(areaLevel: number, stackSize: number): boolean {
  const threshold =
    areaLevel <= 10 ? 1 :
      areaLevel <= 30 ? 11 :
        areaLevel <= 60 ? 21 :
          areaLevel <= 75 ? 51 :
            areaLevel <= 81 ? 251 : 1000;
  return stackSize >= threshold;
}

describe('PoE1 gold area thresholds', () => {
  for (const [phase, strictness] of settings) {
    it(`uses area and stack boundaries in ${phase} ${strictness}`, () => {
      const generated = generateFilter({ selection, phase, strictness });
      const { rules, text } = generated;
      expect(generated.warnings).toEqual([]);
      expect(generateFilter({ selection, phase, strictness }).text).toBe(text);
      const goldRules = rules.filter((rule) => rule.section === 'currency' && rule.baseTypes?.includes('Gold'));
      const fallbackIndex = rules.findIndex((rule) =>
        rule.section === 'currency' && rule.action === 'Hide' &&
        rule.comment === 'Gold - small stacks',
      );
      const genericCurrencyIndex = rules.findIndex((rule) =>
        rule.section === 'currency' && rule.comment === 'Currency - tier 1',
      );

      expect(goldRules.at(-1)?.action).toBe('Hide');
      expect(fallbackIndex).toBeGreaterThanOrEqual(0);
      expect(fallbackIndex).toBeLessThan(genericCurrencyIndex);
      expect(text).toContain('AreaLevel >= 11');
      expect(text).toContain('StackSize >= 11');
      expect(text).toContain('AreaLevel >= 76');
      expect(text).toContain('AreaLevel <= 81');
      expect(text).toContain('StackSize >= 251');
      expect(text).toContain('AreaLevel >= 82');
      expect(text).toContain('StackSize >= 1000');
      const goldShow = goldRules.find(
        (rule, index) => index === 0 && rule.action === 'Show',
      );
      expect(goldShow?.style).toMatchObject({
        borderColor: COLORS.white,
        fontSize: 34,
      });
      expect(goldShow?.style?.textColor).toBeUndefined();
      expect(goldShow?.style?.backgroundColor).toBeUndefined();

      // Both sides of every AreaLevel boundary and every minimum StackSize.
      const cases = [
        [1, 1], [10, 1], [10, 10], [11, 10], [11, 11],
        [30, 11], [31, 11], [31, 20], [31, 21],
        [60, 21], [61, 21], [61, 50], [61, 51],
        [75, 51], [76, 51], [76, 250], [76, 251],
        [81, 251], [82, 251], [82, 999], [82, 1000],
      ] as const;
      for (const [areaLevel, stackSize] of cases) {
        expect(
          evaluateRules(rules, gold(areaLevel, stackSize)).shown,
          `area ${areaLevel}, stack ${stackSize}`,
        ).toBe(expectedGold(areaLevel, stackSize));
      }

      const unrelated = gold(76, 1);
      const otherCurrency: PreviewItem = { ...unrelated, id: 'divine', baseType: 'Divine Orb', name: 'Divine Orb', stackSize: 1 };
      expect(evaluateRules(rules, otherCurrency).shown).toBe(true);
    });
  }
});

describe('gold rule conditions are combined without broadening', () => {
  it('requires AreaLevel and StackSize together in the emitted client rules', () => {
    const { rules, text } = generateFilter({ selection, phase: 'endgame', strictness: 'strict' });
    const areaEleven = rules.find((rule: Rule) =>
      rule.section === 'currency' && rule.baseTypes?.includes('Gold') &&
      rule.areaLevel?.min === 11,
    );
    expect(areaEleven).toMatchObject({
      action: 'Show',
      baseTypes: ['Gold'],
      areaLevel: { min: 11, max: 30 },
      stackSize: { min: 11 },
    });
    expect(text).toMatch(/BaseType == "Gold"\n {4}AreaLevel >= 11\n {4}AreaLevel <= 30\n {4}StackSize >= 11/);
  });

  it('shows Gold with a neutral white border in every theme', () => {
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      const { rules } = generateFilter({
        selection,
        phase: 'endgame',
        strictness,
        theme: 'dracula',
      });
      const goldShow = rules.find(
        (rule) =>
          rule.action === 'Show' &&
          rule.section === 'currency' &&
          rule.baseTypes?.includes('Gold'),
      );
      expect(goldShow?.style).toMatchObject({
        borderColor: COLORS.white,
        fontSize: 34,
      });
      expect(goldShow?.style?.textColor).toBeUndefined();
      expect(goldShow?.style?.backgroundColor).toBeUndefined();
    }
  });
});
