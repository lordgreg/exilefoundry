import { describe, expect, it } from 'vitest';
import { compileFilter, generateFilter } from './generate.ts';

const rules = compileFilter({
  selection: { mode: 'family', familyId: 'caster' },
  phase: 'endgame',
  strictness: 'uber',
}).rules;

function rule(comment: string) {
  return rules.find((entry) => entry.comment === comment);
}

describe('signature currency', () => {
  it('gives Mirror a deep pink label with white text', () => {
    const mirror = rule('Mirror of Kalandra - alert');
    expect(mirror?.styleKind).toBe('chase');
    expect(mirror?.style?.backgroundColor).toEqual([138, 10, 74, 255]);
    expect(mirror?.style?.textColor).toEqual([255, 255, 255, 255]);
    expect(mirror?.style?.borderColor).toEqual([255, 110, 199, 255]);
    expect(mirror?.style?.playEffect).toBe('Pink');
  });

  it('gives Divine its own bright label and yellow beam', () => {
    const divine = rule('Divine Orb - alert');
    expect(divine?.styleKind).toBe('divine');
    expect(divine?.style?.backgroundColor).toEqual([255, 223, 0, 255]);
    expect(divine?.style?.textColor).toEqual([9, 9, 0, 255]);
    expect(divine?.style?.borderColor).toEqual([255, 48, 48, 255]);
    expect(divine?.style?.fontSize).toBe(45);
    expect(divine?.style?.alertSound).toBe(6);
    expect(divine?.style?.alertVolume).toBe(300);
    expect(divine?.style?.playEffect).toBe('Yellow');
    expect(divine?.style?.minimapIcon).toEqual({
      size: 2,
      color: 'Yellow',
      shape: 'Star',
    });
  });

  it('emits the approved Divine sound and high-contrast colors', () => {
    const filter = generateFilter({
      selection: { mode: 'family', familyId: 'caster' },
      phase: 'endgame',
      strictness: 'soft',
    });
    const divine = filter.rules.find(
      (entry) => entry.comment === 'Divine Orb - alert',
    );
    expect(divine).toBeDefined();
    expect(filter).toMatchObject({ theme: 'rarity' });
    expect(filter.text).toContain('SetTextColor 9 9 0 255');
    expect(filter.text).toContain('SetBorderColor 255 48 48 255');
    expect(filter.text).toContain('SetBackgroundColor 255 223 0 255');
    expect(filter.text).toContain('PlayAlertSound 6 300');
    expect(filter.text).toContain('PlayEffect Yellow');
    expect(filter.text).toContain('MinimapIcon 2 Yellow Star');
  });

  it('keeps the other tier-1 orbs on the darker shared label', () => {
    const exalted = rule('Exalted Orb - alert');
    expect(exalted?.styleKind).toBe('currency-top');
    expect(exalted?.style?.backgroundColor).toEqual([58, 38, 0, 255]);
    expect(exalted?.style?.textColor).toEqual([217, 178, 106, 255]);
    expect(exalted?.style?.playEffect).toBeUndefined();
  });
});
