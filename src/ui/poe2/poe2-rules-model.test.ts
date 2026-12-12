import { describe, expect, it } from 'vitest';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import { validatePoe2MyRule } from './poe2-registry.ts';
import { poe2PresetRuleToMyRule, poe2RuleSignature } from './poe2-rules-model.ts';

const rule = (overrides: Partial<Poe2Rule> = {}): Poe2Rule => ({
  action: 'Show',
  conditions: [{ condition: 'Class', operator: '==', value: 'Crossbows' }],
  styles: [],
  ...overrides,
});

describe('PoE 2 shared advanced rules model', () => {
  it('copies exact reviewed class and appearance rules', () => {
    const plain = poe2PresetRuleToMyRule(rule());
    expect(plain).toEqual({ ok: true, rule: { action: 'Show', Class: 'Crossbows' } });
    if (plain.ok) expect(validatePoe2MyRule(plain.rule).ok).toBe(true);

    const styled = poe2PresetRuleToMyRule(rule({
      styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
    }));
    expect(styled).toEqual({
      ok: true,
      rule: { action: 'Show', Class: 'Crossbows', appearance: 'teal-border' },
    });
  });

  it.each([
    ['unsupported Hide', rule({ action: 'Hide' })],
    ['tier condition', rule({ conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }] })],
    ['unconditional', rule({ conditions: [] })],
    ['multiple conditions', rule({ conditions: [
      { condition: 'Class', operator: '==', value: 'Crossbows' },
      { condition: 'BaseType', operator: '==', value: 'Advanced Crossbow' },
    ] })],
    ['continue', rule({ continue: true })],
    ['unregistered name', rule({ conditions: [{ condition: 'Class', operator: '==', value: 'Unknown' }] })],
    ['compound appearance', rule({ styles: [
      { action: 'SetTextColor', values: [0, 255, 0, 255] },
      { action: 'SetBorderColor', values: [0, 240, 190, 255] },
    ] })],
  ])('refuses to approximate %s', (_name, value) => {
    expect(poe2PresetRuleToMyRule(value)).toMatchObject({ ok: false });
  });

  it('treats identical conditions as duplicates even when appearances differ', () => {
    expect(poe2RuleSignature({ action: 'Show', Class: 'Crossbows', appearance: 'teal-border' }))
      .toBe(poe2RuleSignature({ action: 'Show', Class: 'Crossbows', appearance: 'blue-border' }));
  });

  it('distinguishes Show and Hide rules with the same condition', () => {
    expect(poe2RuleSignature({ action: 'Show', Class: 'Waystones' }))
      .not.toBe(poe2RuleSignature({ action: 'Hide', Class: 'Waystones' }));
  });

  it('copies the exact reviewed Hide Waystones block without inventing styles', () => {
    expect(poe2PresetRuleToMyRule(rule({
      action: 'Hide',
      conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
    }))).toEqual({
      ok: true,
      rule: { action: 'Hide', Class: 'Waystones' },
    });
  });
});
