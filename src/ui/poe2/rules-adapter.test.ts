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
});
