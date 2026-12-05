import { describe, expect, it } from 'vitest';
import { evaluateRules, type PreviewItem } from '../preview/match.ts';
import { compileFilter, generateFilter } from './generate.ts';

function mapItem(extra: Partial<PreviewItem> = {}): PreviewItem {
  return {
    id: 'strand',
    name: 'Strand Map',
    itemClass: 'Maps',
    baseType: 'Strand Map',
    rarity: 'Normal',
    itemLevel: 83,
    areaLevel: 83,
    mapTier: 16,
    ...extra,
  };
}

const NIGHTMARE: PreviewItem = {
  id: 'nightmare',
  name: 'Stained Choice',
  itemClass: 'Maps',
  baseType: 'Nightmare Map',
  rarity: 'Rare',
  itemLevel: 84,
  areaLevel: 83,
};

function rules(
  strictness: 'soft' | 'strict' | 'uber',
  phase: 'leveling' | 'endgame' = 'endgame',
  theme: 'rarity' | 'muted' = 'rarity',
) {
  return compileFilter({
    selection: { mode: 'family', familyId: 'caster' },
    phase,
    strictness,
    theme,
  }).rules;
}

describe('map tiers', () => {
  it('shows a Nightmare Map at every strictness', () => {
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      const result = evaluateRules(rules(strictness), NIGHTMARE);
      expect(result.shown, strictness).toBe(true);
      expect(result.rule?.comment, strictness).toBe('Nightmare Map');
    }
  });

  it('gives a normal tier 16 map the largest label and a red star', () => {
    const result = evaluateRules(rules('strict'), mapItem());
    expect(result.rule?.comment).toBe('Maps - tier 16+');
    expect(result.rule?.styleKind).toBe('map-t16');
    expect(result.rule?.style?.fontSize).toBe(45);
    expect(result.rule?.style?.minimapIcon).toEqual({
      size: 2,
      color: 'Red',
      shape: 'Star',
    });
    expect(result.rule?.style?.playEffect).toBeUndefined();
  });

  it('adds a red beam to rare tier 16 maps only', () => {
    const rare = evaluateRules(rules('strict'), mapItem({ rarity: 'Rare' }));
    expect(rare.rule?.comment).toBe('Maps - tier 16+ rare');
    expect(rare.rule?.style?.playEffect).toBe('Red');
    expect(rare.rule?.style?.fontSize).toBe(45);

    const normal = evaluateRules(rules('strict'), mapItem());
    expect(normal.rule?.style?.playEffect).toBeUndefined();
  });

  it('keeps tier 15 on the smaller red moon band', () => {
    const result = evaluateRules(rules('strict'), mapItem({ mapTier: 15 }));
    expect(result.rule?.comment).toBe('Maps - tier 15+');
    expect(result.rule?.style?.fontSize).toBe(40);
    expect(result.rule?.style?.minimapIcon).toEqual({
      size: 1,
      color: 'Red',
      shape: 'Moon',
    });
  });

  it('highlights ordinary leveling maps across strictness and rarity', () => {
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      for (const rarity of ['Normal', 'Magic', 'Rare'] as const) {
        const result = evaluateRules(
          rules(strictness, 'leveling'),
          mapItem({ mapTier: 1, areaLevel: 66, rarity }),
        );

        expect(result.shown, `${strictness} ${rarity}`).toBe(true);
        expect(result.rule?.comment, `${strictness} ${rarity}`).toBe(
          'Maps - tier 1-5',
        );
        expect(result.rule?.style?.fontSize, `${strictness} ${rarity}`).toBe(45);
        expect(result.rule?.style?.alertSound, `${strictness} ${rarity}`).toBe(2);
        expect(result.rule?.style?.alertVolume, `${strictness} ${rarity}`).toBe(
          180,
        );
        expect(result.rule?.style?.minimapIcon, `${strictness} ${rarity}`).toEqual(
          { size: 1, color: 'White', shape: 'Moon' },
        );
      }
    }

    const text = generateFilter({
      selection: { mode: 'family', familyId: 'caster' },
      phase: 'leveling',
      strictness: 'soft',
    }).text;
    expect(text).toContain('PlayAlertSound 2 180');
    expect(text).toContain('MinimapIcon 1 White Moon');
  });

  it('uses the matching tier icon and alert for leveling maps', () => {
    const expected = [
      [5, 'map-white', 'White'],
      [6, 'map-yellow', 'Yellow'],
      [10, 'map-yellow', 'Yellow'],
      [11, 'map-red', 'Red'],
      [15, 'map-red', 'Red'],
      [16, 'map-red', 'Red'],
    ] as const;

    for (const [mapTier, styleKind, color] of expected) {
      const result = evaluateRules(
        rules('soft', 'leveling'),
        mapItem({ mapTier }),
      );
      expect(result.rule?.styleKind, `tier ${mapTier}`).toBe(styleKind);
      expect(result.rule?.style?.fontSize, `tier ${mapTier}`).toBe(45);
      expect(result.rule?.style?.alertSound, `tier ${mapTier}`).toBe(2);
      expect(result.rule?.style?.alertVolume, `tier ${mapTier}`).toBe(180);
      expect(result.rule?.style?.minimapIcon?.color, `tier ${mapTier}`).toBe(
        color,
      );
    }
  });

  it('keeps unique and Nightmare map precedence and strips media in muted', () => {
    const leveling = rules('soft', 'leveling');
    const unique = evaluateRules(
      leveling,
      mapItem({ rarity: 'Unique', mapTier: 1 }),
    );
    expect(unique.rule?.comment).toBe('Unique maps');

    const nightmare = evaluateRules(leveling, NIGHTMARE);
    expect(nightmare.rule?.comment).toBe('Nightmare Map');

    const muted = evaluateRules(
      rules('soft', 'leveling', 'muted'),
      mapItem({ mapTier: 1, areaLevel: 66 }),
    );
    expect(muted.rule?.style?.fontSize).toBe(32);
    expect(muted.rule?.style?.alertSound).toBeUndefined();
    expect(muted.rule?.style?.minimapIcon).toBeUndefined();
  });
});
