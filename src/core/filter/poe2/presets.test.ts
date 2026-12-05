import { describe, expect, it } from 'vitest';
import registry from '../../../../docs/poe2/filter-registry.json';
import catalogue from '../../../generated/poe2/presets.json';
import { compilePoe2StarterCandidate, matchPoe2StarterCandidate, validatePoe2StarterCandidate } from './candidate.ts';
import { buildPoe2Preset, type Poe2PresetProfile } from './presets.ts';

const selections: Poe2PresetProfile[] = [
  { mode: 'from-scratch' },
  ...catalogue.families.map(({ id }) => ({ mode: 'family' as const, familyId: id })),
  ...catalogue.ascendancies.map(({ id }) => ({ mode: 'ascendancy' as const, ascendancyId: id })),
];

describe('PoE 2 starter preset rule composition', () => {
  it('keeps valuable and unlisted items visible at every supported setting', () => {
    for (const selection of selections) {
      const variants = new Set<string>();
      for (const phase of ['campaign', 'maps', 'endgame'] as const) {
        for (const strictness of ['soft', 'strict', 'uber'] as const) {
          const filter = buildPoe2Preset({ ...selection, phase, strictness });
          const { rules } = filter;
          expect(rules.at(-1)).toMatchObject({ action: 'Show', conditions: [] });
          const specific = rules.slice(0, -1);
          expect(specific.every((rule) => rule.action === 'Show' && rule.conditions.length === 1)).toBe(true);

          const bases = specific.flatMap(({ conditions: [condition] }) =>
            condition.condition === 'BaseType' ? [condition.value] : [],
          );
          const classes = specific.flatMap(({ conditions: [condition] }) =>
            condition.condition === 'Class' ? [condition.value] : [],
          );
          expect(new Set(bases)).toEqual(new Set(registry.bases));
          expect(classes.every((name) => registry.classes.includes(name))).toBe(true);
          expect(classes).toEqual(expect.arrayContaining([
            'Stackable Currency', 'Uncut Skill Gems', 'Uncut Support Gems',
            'Uncut Spirit Gems', 'Quest Items', 'Augment', 'Waystones',
          ]));
          expect(specific.findIndex(({ conditions: [condition] }) => condition.value === 'Divine Orb'))
            .toBeLessThan(specific.findIndex(({ conditions: [condition] }) => condition.value === 'Stackable Currency'));
          const compiled = compilePoe2StarterCandidate(filter);
          expect(compiled.ok, compiled.diagnostics[0]?.message).toBe(true);
          expect(validatePoe2StarterCandidate(compiled.value).value).toEqual(filter);
          const currency = matchPoe2StarterCandidate(filter, {
            className: 'Stackable Currency',
            baseType: 'Divine Orb',
          });
          expect(currency.match?.ruleIndex).toBe(specific.findIndex(({ conditions: [condition] }) => condition.value === 'Divine Orb'));
          const unlisted = matchPoe2StarterCandidate(filter, {
            className: 'Synthetic class',
            baseType: 'Synthetic unlisted item',
          });
          expect(unlisted.match).toMatchObject({ action: 'Show', ruleIndex: rules.length - 1 });
          variants.add(compiled.value!);
        }
      }
      expect(variants.size).toBe(9);
    }
  });

  it('uses the selected family for gear focus instead of guessing', () => {
    const settings = { phase: 'campaign', strictness: 'soft' } as const;
    const amazon = buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'amazon' });
    const spears = buildPoe2Preset({ ...settings, mode: 'family', familyId: 'spear-shield' });
    expect(amazon).toEqual(spears);
    expect(spears.rules.flatMap(({ conditions }) => conditions.map(({ value }) => value)))
      .toEqual(expect.arrayContaining(['Spears', 'Bucklers', 'Shields']));
    expect(() => buildPoe2Preset({ ...settings, mode: 'family', familyId: 'unknown' }))
      .toThrow('Unknown PoE 2 preset family');
    expect(() => buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'unknown' }))
      .toThrow('Unknown PoE 2 ascendancy');
  });
});
