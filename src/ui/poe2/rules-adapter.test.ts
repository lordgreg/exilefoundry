import { describe, expect, it } from 'vitest';
import {
  poe2CustomRulesToRules,
  poe2PresetRulesToRules,
  rulesToPoe2CustomRules,
} from './rules-adapter.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';

describe('PoE 2 shared rules adapter', () => {
  it('round-trips Class and BaseType My rules', () => {
    const shared = poe2CustomRulesToRules([
      { action: 'Show', Class: 'Crossbows' },
      { action: 'Show', BaseType: 'Gold' },
    ]);
    expect(shared).toHaveLength(2);
    const back = rulesToPoe2CustomRules(shared);
    expect(back.error).toBeUndefined();
    expect(back.rules).toEqual([
      { action: 'Show', Class: 'Crossbows' },
      { action: 'Show', BaseType: 'Gold' },
    ]);
  });

  it('round-trips the exact candidate appearance styles', () => {
    const shared = poe2CustomRulesToRules([
      { action: 'Show', BaseType: 'Gold', appearance: 'green-background' },
    ]);
    expect(shared[0]?.style?.backgroundColor).toEqual([0, 75, 30, 255]);
    const back = rulesToPoe2CustomRules(shared);
    expect(back.error).toBeUndefined();
    expect(back.rules[0]).toMatchObject({
      action: 'Show',
      BaseType: 'Gold',
      appearance: 'green-background',
    });
  });

  it('round-trips a custom theme style outside candidate appearances', () => {
    const style = {
      textColor: [255, 255, 119, 255] as [number, number, number, number],
      borderColor: [255, 255, 119, 255] as [number, number, number, number],
      backgroundColor: [0, 0, 0, 255] as [number, number, number, number],
      fontSize: 44,
    };
    const converted = rulesToPoe2CustomRules([
      {
        action: 'Show',
        classNames: ['Body Armours'],
        rarity: 'Rare',
        style,
      },
    ]);
    expect(converted.error).toBeUndefined();
    expect(converted.rules[0]).toMatchObject({
      action: 'Show',
      Class: 'Body Armours',
      rarity: 'Rare',
      style,
    });
    expect(poe2CustomRulesToRules(converted.rules)[0]?.style).toEqual(style);
  });

  it('combines one Class with each BaseType as PoE 2 My rules', () => {
    const converted = rulesToPoe2CustomRules([
      {
        action: 'Show',
        comment: 'Sceptres',
        classNames: ['Sceptres'],
        baseTypes: ['Rattling Sceptre', 'Shrine Sceptre'],
      },
    ]);
    expect(converted.error).toBeUndefined();
    expect(converted.rules).toEqual([
      {
        action: 'Show',
        Class: 'Sceptres',
        BaseType: 'Rattling Sceptre',
        comment: 'Sceptres',
      },
      {
        action: 'Show',
        Class: 'Sceptres',
        BaseType: 'Shrine Sceptre',
        comment: 'Sceptres',
      },
    ]);
    expect(poe2CustomRulesToRules(converted.rules)[0]).toMatchObject({
      action: 'Show',
      classNames: ['Sceptres'],
      baseTypes: ['Rattling Sceptre'],
      comment: 'Sceptres',
    });
  });

  it('round-trips Hide Gold below 1000 stack and disabled rules', () => {
    const converted = rulesToPoe2CustomRules([
      {
        action: 'Hide',
        baseTypes: ['Gold'],
        stackSize: { max: 999 },
        comment: 'Hide small Gold',
      },
      {
        action: 'Show',
        baseTypes: ['Rattling Sceptre'],
        disabled: true,
      },
    ]);
    expect(converted.error).toBeUndefined();
    expect(converted.rules).toEqual([
      {
        action: 'Hide',
        BaseType: 'Gold',
        stackSize: { max: 999 },
        comment: 'Hide small Gold',
      },
      {
        action: 'Show',
        BaseType: 'Rattling Sceptre',
        disabled: true,
      },
    ]);
    const back = poe2CustomRulesToRules(converted.rules);
    expect(back[0]).toMatchObject({
      action: 'Hide',
      baseTypes: ['Gold'],
      stackSize: { max: 999 },
    });
    expect(back[1]?.disabled).toBe(true);
  });

  it('keeps My rule comments across the shared editor and selector split', () => {
    const shared = poe2CustomRulesToRules([
      { action: 'Show', BaseType: 'Shrine Sceptre', comment: 'Sceptres' },
    ]);
    expect(shared[0]?.comment).toBe('Sceptres');
    const split = rulesToPoe2CustomRules([
      {
        action: 'Show',
        comment: 'Sceptres',
        baseTypes: ['Rattling Sceptre', 'Shrine Sceptre'],
      },
    ]);
    expect(split.error).toBeUndefined();
    expect(split.rules).toEqual([
      { action: 'Show', BaseType: 'Rattling Sceptre', comment: 'Sceptres' },
      { action: 'Show', BaseType: 'Shrine Sceptre', comment: 'Sceptres' },
    ]);
  });

  it('refuses a shared rule PoE 2 cannot compile', () => {
    const result = rulesToPoe2CustomRules([
      { action: 'Show', chips: ['attr:int'] as never },
    ]);
    expect(result.error).toContain('quick chips');
  });

  it('maps preset conditions into the shared editor model', () => {
    const presets: Poe2Rule[] = [
      {
        action: 'Show',
        conditions: [
          { condition: 'Class', operator: '==', value: 'Waystones' },
          { condition: 'WaystoneTier', operator: '>=', value: 15 },
        ],
        styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
      },
    ];
    const [rule] = poe2PresetRulesToRules(presets);
    expect(rule?.classNames).toEqual(['Waystones']);
    expect(rule?.mapTier).toEqual({ min: 15 });
    expect(rule?.style?.borderColor).toEqual([0, 240, 190, 255]);
  });

  it('uses preset metadata for the locked list name and section', () => {
    const presets: Poe2Rule[] = [
      {
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
        styles: [],
      },
    ];
    const [rule] = poe2PresetRulesToRules(presets, [{
      comment: 'Waystones - tier 15+',
      section: 'maps',
    }]);
    expect(rule?.comment).toBe('Waystones - tier 15+');
    expect(rule?.section).toBe('maps');
  });
});
