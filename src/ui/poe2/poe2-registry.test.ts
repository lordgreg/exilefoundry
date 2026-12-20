import { describe, expect, it } from 'vitest';
import {
  getPoe2Registry,
  isValidPoe2Class,
  isValidPoe2BaseType,
  validatePoe2MyRule,
  validatePoe2MyRules,
} from './poe2-registry.ts';

describe('PoE 2 registry', () => {
  it('returns the reviewed classes and bases', () => {
    const registry = getPoe2Registry();
    expect(registry.classes).toContain('Waystones');
    expect(registry.classes).toContain('Crossbows');
    expect(registry.bases).toContain('Gold');
    expect(registry.bases).toContain('Divine Orb');
    expect(registry.basesByClass.Sceptres).toEqual(expect.arrayContaining([
      'Rattling Sceptre',
      'Shrine Sceptre',
    ]));
    expect(registry.basesByClass.Sceptres).not.toContain('Gold');
    expect(registry.basesByClass['Stackable Currency']).toEqual(
      expect.arrayContaining(['Gold', 'Verisium', 'Core Destabiliser']),
    );
    expect(registry.basesByClass.Jewels).toEqual(
      expect.arrayContaining(['Ruby', 'Sapphire']),
    );
    expect(registry.basesByClass.Augment).toEqual(
      expect.arrayContaining(['Adept Rune']),
    );
    expect(registry.basesByClass['Uncut Skill Gems']).toEqual(
      expect.arrayContaining(['Uncut Skill Gem (Level 1)']),
    );
  });

  it('validates known classes', () => {
    expect(isValidPoe2Class('Waystones')).toBe(true);
    expect(isValidPoe2Class('Crossbows')).toBe(true);
    expect(isValidPoe2Class('InvalidClass')).toBe(false);
  });

  it('validates known base types', () => {
    expect(isValidPoe2BaseType('Gold')).toBe(true);
    expect(isValidPoe2BaseType('Divine Orb')).toBe(true);
    expect(isValidPoe2BaseType('Verisium')).toBe(true);
    expect(isValidPoe2BaseType('Ruby')).toBe(true);
    expect(isValidPoe2BaseType('Adept Rune')).toBe(true);
    expect(isValidPoe2BaseType('InvalidBase')).toBe(false);
  });

  describe('validatePoe2MyRule', () => {
    it('accepts a valid Class Show rule', () => {
      const rule = { action: 'Show', Class: 'Waystones' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
    });

    it('accepts a valid BaseType Show rule', () => {
      const rule = { action: 'Show', BaseType: 'Gold' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
    });

    it('accepts Hide rules without an appearance', () => {
      expect(validatePoe2MyRule({ action: 'Hide', Class: 'Waystones' })).toEqual({ ok: true });
      expect(validatePoe2MyRule({ action: 'Hide', Class: 'Crossbows' })).toEqual({ ok: true });
      expect(validatePoe2MyRule({ action: 'Hide', BaseType: 'Gold' })).toEqual({ ok: true });
      expect(validatePoe2MyRule({
        action: 'Hide',
        BaseType: 'Gold',
        stackSize: { max: 999 },
      })).toEqual({ ok: true });
      expect(validatePoe2MyRule({
        action: 'Hide',
        Class: 'Waystones',
        appearance: 'alert-sound-3',
      }).ok).toBe(false);
    });

    it('rejects missing condition', () => {
      const rule = { action: 'Show' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('must have a Class, BaseType, rarity or range');
    });

    it('accepts one Class with one BaseType', () => {
      const rule = { action: 'Show', Class: 'Sceptres', BaseType: 'Rattling Sceptre' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
    });

    it('rejects unknown Class', () => {
      const rule = { action: 'Show', Class: 'NotAClass' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('not in the reviewed PoE 2 registry');
    });

    it('rejects unknown BaseType', () => {
      const rule = { action: 'Show', BaseType: 'NotABase' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('not in the reviewed PoE 2 registry');
    });

    it('accepts an optional comment', () => {
      expect(validatePoe2MyRule({
        action: 'Show',
        BaseType: 'Shrine Sceptre',
        comment: 'Sceptres',
      })).toEqual({ ok: true });
      expect(validatePoe2MyRule({
        action: 'Show',
        BaseType: 'Shrine Sceptre',
        comment: 3,
      }).ok).toBe(false);
    });

    it('validates crafted conditions within their bounds', () => {
      expect(validatePoe2MyRule({
        action: 'Show',
        BaseType: 'Gold',
        rarity: 'Normal',
        stackSize: { min: 1, max: 999 },
        quality: { min: 20 },
      })).toEqual({ ok: true });
      expect(validatePoe2MyRule({
        action: 'Show',
        BaseType: 'Gold',
        stackSize: { max: 9999999 },
      }).ok).toBe(false);
      expect(validatePoe2MyRule({
        action: 'Show',
        BaseType: 'Gold',
        rarity: 'Legendary',
      }).ok).toBe(false);
    });

    it('rejects extra keys', () => {
      const rule = { action: 'Show', Class: 'Waystones', script: 'Show' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('Unsupported keys');
    });

    it('rejects non-object input', () => {
      expect(validatePoe2MyRule(null as unknown as Record<string, unknown>).ok).toBe(false);
      expect(validatePoe2MyRule([] as unknown as Record<string, unknown>).ok).toBe(false);
      expect(validatePoe2MyRule('string' as unknown as Record<string, unknown>).ok).toBe(false);
    });

    it('rejects empty Class value', () => {
      const rule = { action: 'Show', Class: '' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('non-empty string');
    });
  });

  describe('validatePoe2MyRules', () => {
    it('accepts a list of valid rules', () => {
      const rules = [
        { action: 'Show' as const, Class: 'Waystones' },
        { action: 'Show' as const, BaseType: 'Gold' },
      ];
      const result = validatePoe2MyRules(rules);
      expect(result.ok).toBe(true);
      expect(result.validRules).toEqual(rules);
      expect(result.errors).toEqual([]);
    });

    it('rejects a list with invalid rules and returns only valid ones', () => {
      const rules = [
        { action: 'Show' as const, Class: 'Waystones' },
        { action: 'Hide' as const, Class: 'NotAClass' },
        { action: 'Show' as const, BaseType: 'NotABase' },
        { action: 'Show' as const, Class: 'Spears' },
      ];
      const result = validatePoe2MyRules(rules);
      expect(result.ok).toBe(false);
      expect(result.validRules).toEqual([
        { action: 'Show', Class: 'Waystones' },
        { action: 'Show', Class: 'Spears' },
      ]);
      expect(result.errors).toHaveLength(2);
      expect(result.errors[0]).toContain('Rule 2:');
      expect(result.errors[1]).toContain('Rule 3:');
    });

    it('returns empty valid rules when all are invalid', () => {
      const rules = [
        { action: 'Hide' as const, Class: 'NotAClass' },
        { action: 'Show' as const, Class: 'InvalidClass' },
      ];
      const result = validatePoe2MyRules(rules);
      expect(result.ok).toBe(false);
      expect(result.validRules).toEqual([]);
      expect(result.errors).toHaveLength(2);
    });

    it('handles empty list', () => {
      const result = validatePoe2MyRules([]);
      expect(result.ok).toBe(true);
      expect(result.validRules).toEqual([]);
      expect(result.errors).toEqual([]);
    });
  });
});
