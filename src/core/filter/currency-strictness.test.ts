import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { compileFilter } from './generate.ts';
import type { Phase, Strictness } from './presets.ts';

const selection = { mode: 'family', familyId: 'caster' } as const;

function currency(baseType: string): PreviewItem {
  return {
    id: baseType,
    name: baseType,
    itemClass: 'Stackable Currency',
    baseType,
    rarity: 'Currency',
    itemLevel: 83,
    areaLevel: 83,
    stackSize: 1,
  };
}

function rules(phase: Phase, strictness: Strictness) {
  return compileFilter({ selection, phase, strictness }).rules;
}

describe('PoE 1 currency strictness', () => {
  it('always shows Elder Exalted and Tainted Chaos variants', () => {
    for (const phase of ['leveling', 'endgame'] as const) {
      for (const strictness of ['soft', 'strict', 'uber'] as const) {
        const compiled = rules(phase, strictness);
        for (const baseType of ["Elder's Exalted Orb", 'Tainted Chaos Orb']) {
          const result = evaluateRules(compiled, currency(baseType));
          expect(result.shown, `${phase}/${strictness} ${baseType}`).toBe(true);
        }
      }
    }
  });

  it('keeps base Exalted, Chaos and Alchemy visible at strict', () => {
    const strict = rules('endgame', 'strict');
    for (const baseType of ['Exalted Orb', 'Chaos Orb', 'Orb of Alchemy']) {
      expect(evaluateRules(strict, currency(baseType)).shown, baseType).toBe(true);
    }
  });

  it('shows low orbs quietly at strict and hides them at uber', () => {
    const strict = rules('endgame', 'strict');
    for (const baseType of [
      'Orb of Transmutation',
      'Orb of Augmentation',
      'Regal Orb',
    ]) {
      const result = evaluateRules(strict, currency(baseType));
      expect(result.shown, baseType).toBe(true);
      expect(result.rule?.style?.fontSize, baseType).toBe(32);
      expect(result.rule?.style?.alertSound, baseType).toBeUndefined();
      expect(result.rule?.style?.minimapIcon, baseType).toBeUndefined();
      expect(result.rule?.style?.playEffect, baseType).toBeUndefined();
    }

    const uber = rules('endgame', 'uber');
    for (const baseType of [
      'Orb of Transmutation',
      'Orb of Augmentation',
      'Regal Orb',
    ]) {
      expect(evaluateRules(uber, currency(baseType)).shown, baseType).toBe(false);
    }
  });
});
