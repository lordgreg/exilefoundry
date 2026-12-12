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
  });

  it('validates known classes', () => {
    expect(isValidPoe2Class('Waystones')).toBe(true);
    expect(isValidPoe2Class('Crossbows')).toBe(true);
    expect(isValidPoe2Class('InvalidClass')).toBe(false);
  });

  it('validates known base types', () => {
    expect(isValidPoe2BaseType('Gold')).toBe(true);
    expect(isValidPoe2BaseType('Divine Orb')).toBe(true);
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

    it('allows only the exact reviewed offline Hide Waystones block', () => {
      const rule = { action: 'Hide', Class: 'Waystones' };
      expect(validatePoe2MyRule(rule)).toEqual({ ok: true });
      expect(validatePoe2MyRule({ action: 'Hide', Class: 'Crossbows' }).ok).toBe(false);
      expect(validatePoe2MyRule({ action: 'Hide', BaseType: 'Gold' }).ok).toBe(false);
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
      expect(result.message).toContain('must have a Class or BaseType condition');
    });

    it('rejects both Class and BaseType', () => {
      const rule = { action: 'Show', Class: 'Waystones', BaseType: 'Gold' };
      const result = validatePoe2MyRule(rule);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('cannot have both Class and BaseType');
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

    it('rejects extra keys', () => {
      const rule = { action: 'Show', Class: 'Waystones', Rarity: 'Unique' };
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
        { action: 'Hide' as const, Class: 'Crossbows' },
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
        { action: 'Hide' as const, Class: 'Crossbows' },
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
