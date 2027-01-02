import { describe, expect, it } from 'vitest';
import registry from '../../data/poe2-registry.json';
import catalogue from '../../../generated/poe2/presets.json';
import economy from '../../../generated/poe2/economy.json';
import generatedBuilds from '../../../generated/poe2/filter-builds.json';
import { poe2BaseItemNames } from '../../data/poe2-items.ts';
import {
  compilePoe2StarterCandidate,
  matchPoe2StarterCandidate,
  validatePoe2StarterCandidate,
} from './candidate.ts';
import {
  buildPoe2Preset,
  buildPoe2PresetWithMeta,
  type Poe2PresetProfile,
} from './presets.ts';
import { THEMES, themeColors } from '../themes.ts';
import type { Poe2Condition, Poe2Rule } from './types.ts';

const selections: Poe2PresetProfile[] = [
  { mode: 'from-scratch' },
  ...catalogue.families.map(({ id }) => ({ mode: 'family' as const, familyId: id })),
  ...catalogue.ascendancies.map(({ id }) => ({ mode: 'ascendancy' as const, ascendancyId: id })),
];

function conditionValues(rules: readonly Poe2Rule[], name: Poe2Condition['condition']) {
  return rules.flatMap((rule) =>
    rule.conditions
      .filter((condition) => condition.condition === name && typeof condition.value === 'string')
      .map((condition) => condition.value as string),
  );
}

function findRule(
  rules: readonly Poe2Rule[],
  predicate: (rule: Poe2Rule) => boolean,
): number {
  return rules.findIndex(predicate);
}

function hideRuleFor(
  rules: readonly Poe2Rule[],
  baseType: string,
  rarity: string,
): Poe2Rule | undefined {
  return rules.find(
    (rule) =>
      rule.action === 'Hide' &&
      rule.conditions.some(
        (condition) => condition.condition === 'BaseType' && condition.value === baseType,
      ) &&
      rule.conditions.some(
        (condition) => condition.condition === 'Rarity' && condition.value === rarity,
      ),
  );
}

describe('PoE 2 preset rule composition', () => {
  it('labels every generated preset rule for the locked list', () => {
    const preset = buildPoe2PresetWithMeta({
      mode: 'from-scratch',
      phase: 'campaign',
      strictness: 'soft',
    });
    expect(preset.ruleMeta).toHaveLength(preset.rules.length);
    expect(
      preset.ruleMeta.every(
        ({ comment, section }) => comment.trim().length > 0 && section.length > 0,
      ),
    ).toBe(true);
  });

  it('builds a full show/hide matrix that keeps the fallback visible', () => {
    for (const selection of selections) {
      const variants = new Set<string>();
      for (const phase of ['campaign', 'maps', 'endgame'] as const) {
        for (const strictness of ['soft', 'strict', 'uber'] as const) {
          const filter = buildPoe2Preset({ ...selection, phase, strictness });
          const { rules } = filter;
          expect(rules.length).toBeGreaterThan(20);
          expect(rules.at(-1)).toMatchObject({ action: 'Show', conditions: [] });
          const specific = rules.slice(0, -1);
          expect(specific.every((rule) => rule.conditions.length > 0)).toBe(true);

          const classes = conditionValues(specific, 'Class');
          const bases = conditionValues(specific, 'BaseType');
          expect(classes.every((name) => registry.classes.includes(name))).toBe(true);
          expect(
            bases.every((name) =>
              registry.bases.includes(name) || poe2BaseItemNames().includes(name),
            ),
          ).toBe(true);
          expect(classes).toEqual(expect.arrayContaining([
            'Stackable Currency', 'Uncut Skill Gems', 'Uncut Support Gems',
            'Uncut Spirit Gems', 'Quest Items', 'Augment', 'Waystones',
          ]));
          expect(bases).toEqual(expect.arrayContaining(['Gold', 'Divine Orb']));

          expect(
            findRule(specific, (rule) =>
              rule.conditions.some((condition) => condition.value === 'Divine Orb'),
            ),
          ).toBeLessThan(
            findRule(specific, (rule) =>
              rule.conditions.some(
                (condition) =>
                  condition.condition === 'Class' && condition.value === 'Stackable Currency',
              ),
            ),
          );

          if (selection.mode !== 'from-scratch') {
            const familyId = selection.mode === 'family'
              ? selection.familyId
              : selection.mode === 'ascendancy'
                ? catalogue.ascendancies.find((entry) => entry.id === selection.ascendancyId)
                  ?.defaultFamily
                : undefined;
            const equipment = catalogue.families.find((family) => family.id === familyId)?.gearFocus;
            expect(equipment).toBeDefined();
            const familyClasses = [
              ...(equipment?.weaponClasses ?? []),
              ...(equipment?.offhandClasses ?? []),
            ];
            for (const className of familyClasses) {
              expect(
                findRule(specific, (rule) =>
                  rule.conditions.some(
                    (condition) => condition.condition === 'Class' && condition.value === className,
                  ) && rule.conditions.some((condition) => condition.condition === 'Rarity'),
                ),
                className,
              ).toBeGreaterThanOrEqual(0);
            }
          }

          const compiled = compilePoe2StarterCandidate(filter);
          expect(compiled.ok, compiled.diagnostics[0]?.message).toBe(true);
          expect(validatePoe2StarterCandidate(compiled.value).value).toEqual(filter);

          const currency = matchPoe2StarterCandidate(filter, {
            className: 'Stackable Currency',
            baseType: 'Divine Orb',
          });
          expect(currency.match?.ruleIndex).toBe(
            findRule(specific, (rule) =>
              rule.conditions.some((condition) => condition.value === 'Divine Orb'),
            ),
          );
          const gold = matchPoe2StarterCandidate(filter, {
            className: 'Stackable Currency',
            baseType: 'Gold',
            areaLevel: 5,
            stackSize: 1,
          });
          expect(gold.match?.action).toBe('Show');
          const waystone = matchPoe2StarterCandidate(filter, {
            className: 'Waystones',
            baseType: 'Waystone',
            waystoneTier: 20,
          });
          expect(waystone.match?.action).toBe('Show');
          const unlisted = matchPoe2StarterCandidate(filter, {
            className: 'Synthetic class',
            baseType: 'Synthetic unlisted item',
          });
          expect(unlisted.match).toMatchObject({ action: 'Show', ruleIndex: rules.length - 1 });
          variants.add(compiled.value!);
        }
      }
      expect(variants.size).toBeGreaterThan(1);
    }
  }, 120_000);

  it('hides normal and magic Iron Rings for caster, minion and ranged families', () => {
    for (const familyId of [
      'caster',
      'minion',
      'wand-focus',
      'staff',
      'bow-quiver',
      'bow',
      'crossbow',
    ]) {
      const filter = buildPoe2Preset({
        mode: 'family',
        familyId,
        phase: 'endgame',
        strictness: 'soft',
      });
      const { rules } = filter;
      for (const rarity of ['Normal', 'Magic']) {
        expect(
          hideRuleFor(rules, 'Iron Ring', rarity),
          `${familyId} ${rarity}`,
        ).toBeDefined();
        const match = matchPoe2StarterCandidate(filter, {
          className: 'Rings',
          baseType: 'Iron Ring',
          rarity,
        });
        expect(match.match?.action, `${familyId} ${rarity}`).toBe('Hide');
      }
      expect(hideRuleFor(rules, 'Iron Ring', 'Rare')).toBeUndefined();
      const rare = matchPoe2StarterCandidate(filter, {
        className: 'Rings',
        baseType: 'Iron Ring',
        rarity: 'Rare',
      });
      expect(rare.match?.action).toBe('Show');
    }
  });

  it('hides non-minion wand bases for minions but leaves them for casters', () => {
    // Every wand base that grants a skill grants a non-minion one; Runic Fork
    // grants none, so it is not listed.
    const skillWands = [
      'Acrid Wand',
      'Attuned Wand',
      'Bone Wand',
      'Critical Wand',
      'Dueling Wand',
      'Frigid Wand',
      'Galvanic Wand',
      'Offering Wand',
      'Primordial Wand',
      'Searing Wand',
      'Siphoning Wand',
      'Torture Wand',
      'Twisted Wand',
      'Volatile Wand',
      'Withered Wand',
    ];
    const minion = buildPoe2Preset({
      mode: 'family',
      familyId: 'minion',
      phase: 'endgame',
      strictness: 'soft',
    });
    for (const baseType of skillWands) {
      for (const rarity of ['Normal', 'Magic']) {
        expect(
          hideRuleFor(minion.rules, baseType, rarity),
          `${baseType} ${rarity}`,
        ).toBeDefined();
        const match = matchPoe2StarterCandidate(minion, {
          className: 'Wands',
          baseType,
          rarity,
        });
        expect(match.match?.action, `minion ${baseType} ${rarity}`).toBe('Hide');
      }
      expect(hideRuleFor(minion.rules, baseType, 'Rare')).toBeUndefined();
      const minionRare = matchPoe2StarterCandidate(minion, {
        className: 'Wands',
        baseType,
        rarity: 'Rare',
      });
      expect(minionRare.match?.action, `minion ${baseType} rare`).toBe('Show');
    }

    const caster = buildPoe2Preset({
      mode: 'family',
      familyId: 'caster',
      phase: 'endgame',
      strictness: 'soft',
    });
    for (const baseType of skillWands) {
      for (const rarity of ['Normal', 'Magic']) {
        expect(
          hideRuleFor(caster.rules, baseType, rarity),
          `${baseType} ${rarity}`,
        ).toBeUndefined();
        const match = matchPoe2StarterCandidate(caster, {
          className: 'Wands',
          baseType,
          rarity,
        });
        expect(match.match?.action, `caster ${baseType} ${rarity}`).toBe('Show');
      }
    }
  });

  it('uses Minion Army Spirit Walker Inventory per phase for sceptres and armour', () => {
    const generated = generatedBuilds.builds.find(
      (build) => build.id === 'minion-army-spirit-walker',
    )!;
    const focus = {
      id: generated.id,
      familyId: generated.familyId,
      focus: generated.focus,
    };
    const evaluate = (
      phase: 'campaign' | 'maps' | 'endgame',
      strictness: 'soft' | 'strict' | 'uber',
      item: Record<string, unknown>,
    ) => {
      const filter = buildPoe2Preset(
        { mode: 'build', buildId: focus.id, phase, strictness },
        focus,
      );
      return matchPoe2StarterCandidate(filter, item).match?.action;
    };
    for (const strictness of ['soft', 'strict', 'uber'] as const) {
      for (const rarity of ['Normal', 'Magic', 'Rare'] as const) {
        for (const baseType of [
          'Rattling Sceptre',
          'Omen Sceptre',
          'Shrine Sceptre',
          'Stoic Sceptre',
        ]) {
          const item = {
            className: 'Sceptres', baseType, rarity,
            itemLevel: 90, areaLevel: 90,
          };
          expect(evaluate('campaign', strictness, item), `campaign ${baseType} ${rarity}`).toBe('Show');
          expect(evaluate('maps', strictness, item), `maps ${baseType} ${rarity}`).toBe('Show');
          expect(evaluate('endgame', strictness, item), `endgame ${baseType} ${rarity}`).toBe('Show');
        }
      }
      expect(evaluate('endgame', strictness, {
        className: 'Sceptres', baseType: 'Omen Sceptre', rarity: 'Unique',
        itemLevel: 90, areaLevel: 90,
      })).toBe('Show');
    }
    expect(evaluate('campaign', 'soft', {
      className: 'Bows', baseType: 'Recurve Bow', rarity: 'Rare',
      itemLevel: 16, areaLevel: 16,
    })).toBe('Show');
    expect(evaluate('campaign', 'soft', {
      className: 'Body Armours', baseType: 'Pathfinder Coat', rarity: 'Rare',
      itemLevel: 40, areaLevel: 40,
    })).toBe('Show');
    expect(evaluate('campaign', 'soft', {
      className: 'Body Armours', baseType: 'Vaal Regalia', rarity: 'Rare',
      itemLevel: 40, areaLevel: 40,
    })).toBe('Hide');
    expect(evaluate('endgame', 'soft', {
      className: 'Two Hand Maces', baseType: 'Giant Maul', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toBe('Show');
    expect(evaluate('endgame', 'soft', {
      className: 'Bucklers', baseType: 'Spiked Buckler', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toBe('Show');
  });

  it('hides shapeshift talismans as off-focus weapons in every family preset', () => {
    for (const { id } of catalogue.families) {
      for (const phase of ['campaign', 'maps', 'endgame'] as const) {
        const filter = buildPoe2Preset({
          mode: 'family',
          familyId: id,
          phase,
          strictness: 'soft',
        });
        for (const rarity of ['Normal', 'Magic', 'Rare']) {
          const match = matchPoe2StarterCandidate(filter, {
            className: 'Talismans',
            baseType: 'Familial Talisman',
            rarity,
          });
          expect(match.match?.action, `${id} ${phase} ${rarity}`).toBe('Hide');
        }
        const unique = matchPoe2StarterCandidate(filter, {
          className: 'Talismans',
          baseType: 'Familial Talisman',
          rarity: 'Unique',
        });
        expect(unique.match?.action, `${id} ${phase} unique`).toBe('Show');
      }
    }
  });

  it('filters armour bases by the family defence type', () => {
    const bodyArmourRules = (familyId: string) =>
      buildPoe2Preset({
        mode: 'family',
        familyId,
        phase: 'endgame',
        strictness: 'strict',
      }).rules.filter((rule) =>
        rule.conditions.some(
          (condition) => condition.condition === 'Class' && condition.value === 'Body Armours',
        ),
      );
    const melee = bodyArmourRules('melee');
    const meleeShows = melee.filter((rule) => rule.action === 'Show');
    expect(meleeShows.length).toBeGreaterThan(0);
    expect(meleeShows.every((rule) =>
      rule.conditions.some(
        (condition) => condition.condition === 'BaseArmour' && condition.operator === '>=',
      ) && rule.conditions.some(
        (condition) => condition.condition === 'BaseEnergyShield' && condition.operator === '<=',
      ),
    )).toBe(true);
    expect(melee.some((rule) => rule.action === 'Hide')).toBe(true);

    const bow = bodyArmourRules('bow');
    const bowShows = bow.filter((rule) => rule.action === 'Show');
    expect(bowShows.every((rule) =>
      rule.conditions.some(
        (condition) => condition.condition === 'BaseEvasion' && condition.operator === '>=',
      ) && rule.conditions.some(
        (condition) => condition.condition === 'BaseArmour' && condition.operator === '<=',
      ),
    )).toBe(true);

    const caster = bodyArmourRules('caster').filter((rule) => rule.action === 'Show');
    expect(caster.some((rule) =>
      rule.conditions.some(
        (condition) => condition.condition === 'BaseEnergyShield' && condition.operator === '>=',
      ),
    )).toBe(true);
  });

  it('shows early-campaign used-slot gear and hides off-focus gear', () => {
    const phase = {
      slots: {
        weapon: { itemClasses: ['Wand'] },
        offhand: { itemClasses: ['Sceptre', 'Focus'] },
        helmet: { itemClasses: ['Helmet'], tags: ['int_armour'] },
        body: { itemClasses: ['Body Armour'], tags: ['int_armour'] },
        gloves: { itemClasses: ['Gloves'], tags: ['int_armour'] },
        boots: { itemClasses: ['Boots'], tags: ['int_armour'] },
      },
      fallbackGroups: [],
      excludedBases: [],
      excludedMagicBases: [],
      excludedClasses: ['Traps'],
    };
    const focus = {
      id: 'oracle',
      familyId: 'caster',
      focus: { phases: { campaign: phase, maps: phase, endgame: phase } },
    };
    const evaluate = (
      filter: ReturnType<typeof buildPoe2Preset>,
      item: Record<string, unknown>,
    ) => matchPoe2StarterCandidate(filter, item).match?.action;

    const soft = buildPoe2Preset(
      { mode: 'build', buildId: focus.id, phase: 'campaign', strictness: 'soft' },
      focus,
    );
    const intHelmet = {
      className: 'Helmets', rarity: 'Magic', itemLevel: 3, areaLevel: 3,
      baseArmour: 0, baseEvasion: 0, baseEnergyShield: 20,
    };
    const strHelmet = {
      className: 'Helmets', rarity: 'Magic', itemLevel: 3, areaLevel: 3,
      baseArmour: 29, baseEvasion: 0, baseEnergyShield: 0,
    };
    expect(evaluate(soft, intHelmet)).toBe('Show');
    expect(evaluate(soft, strHelmet)).toBe('Hide');
    expect(evaluate(soft, {
      className: 'Bows', rarity: 'Magic', itemLevel: 3, areaLevel: 3,
    })).toBe('Hide');
    expect(evaluate(soft, {
      className: 'Rings', rarity: 'Magic', itemLevel: 3, areaLevel: 3,
    })).toBe('Show');

    const strict = buildPoe2Preset(
      { mode: 'build', buildId: focus.id, phase: 'campaign', strictness: 'strict' },
      focus,
    );
    expect(evaluate(strict, {
      ...intHelmet, rarity: 'Normal', itemLevel: 5, areaLevel: 5,
    })).toBe('Show');
    expect(evaluate(strict, {
      ...intHelmet, rarity: 'Normal', itemLevel: 15, areaLevel: 15,
    })).toBe('Hide');
    expect(evaluate(strict, {
      ...intHelmet, itemLevel: 15, areaLevel: 15,
    })).toBe('Show');
    expect(evaluate(strict, {
      ...intHelmet, itemLevel: 25, areaLevel: 25,
    })).toBe('Hide');
  });

  it('falls back to the build family when a phase has no Inventory focus', () => {
    const focus = {
      id: 'minion-army-spirit-walker',
      familyId: 'minion',
      focus: { phases: { campaign: null, maps: null, endgame: null } },
    };
    const filter = buildPoe2Preset(
      { mode: 'build', buildId: focus.id, phase: 'campaign', strictness: 'soft' },
      focus,
    );
    expect(matchPoe2StarterCandidate(filter, {
      className: 'Sceptres', baseType: 'Rattling Sceptre', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    }).match?.action).toBe('Show');
    expect(matchPoe2StarterCandidate(filter, {
      className: 'Bows', baseType: 'Recurve Bow', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    }).match?.action).toBe('Hide');
  });

  it('styles magic life and mana flasks as magic, not rare', () => {
    const filter = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'campaign',
      strictness: 'soft',
      theme: 'rarity',
    });
    const expected = themeColors('rarity', 'magic');
    for (const className of ['Life Flasks', 'Mana Flasks']) {
      const rule = filter.rules.find((entry) =>
        entry.action === 'Show' &&
        entry.conditions.some(
          (condition) => condition.condition === 'Class' && condition.value === className,
        ) &&
        entry.conditions.some(
          (condition) => condition.condition === 'Rarity' && condition.value === 'Magic',
        ),
      );
      expect(rule, className).toBeDefined();
      expect(rule?.styles).toContainEqual({
        action: 'SetTextColor',
        values: expected.textColor,
      });
      expect(rule?.styles).toContainEqual({
        action: 'SetBorderColor',
        values: expected.borderColor,
      });
      expect(rule?.styles).toContainEqual({
        action: 'SetBackgroundColor',
        values: expected.backgroundColor,
      });
      expect(rule?.styles).toContainEqual({
        action: 'MinimapIcon',
        values: [1, 'Blue', 'Triangle'],
      });
      expect(rule?.styles.some((style) => style.action === 'PlayAlertSound')).toBe(false);
    }
  });

  it('adds sounds, effects and minimap icons, and strips them for the muted theme', () => {
    const settings = {
      mode: 'family' as const,
      familyId: 'crossbow',
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    const styles = buildPoe2Preset({ ...settings, theme: 'rarity' }).rules.flatMap(
      (rule) => rule.styles,
    );
    expect(styles.some((style) => style.action === 'PlayAlertSound')).toBe(true);
    expect(styles.some((style) => style.action === 'PlayEffect')).toBe(true);
    expect(styles.some((style) => style.action === 'MinimapIcon')).toBe(true);

    const muted = buildPoe2Preset({ ...settings, theme: 'muted' }).rules.flatMap(
      (rule) => rule.styles,
    );
    expect(
      muted.some((style) =>
        ['PlayAlertSound', 'PlayEffect', 'MinimapIcon'].includes(style.action),
      ),
    ).toBe(false);
  });

  it('uses the selected family for gear focus instead of guessing', () => {
    const settings = { phase: 'campaign', strictness: 'soft' } as const;
    const amazon = buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'amazon' });
    const spears = buildPoe2Preset({ ...settings, mode: 'family', familyId: 'spear-shield' });
    expect(amazon).toEqual(spears);
    expect(spears.rules.flatMap(({ conditions }) => conditions.map(({ value }) => value)))
      .toEqual(expect.arrayContaining(['Spears', 'Bucklers', 'Crest Shields', 'Targes', 'Tower Shields']));
    expect(() => buildPoe2Preset({ ...settings, mode: 'family', familyId: 'unknown' }))
      .toThrow('Unknown PoE 2 preset family');
    expect(() => buildPoe2Preset({ ...settings, mode: 'ascendancy', ascendancyId: 'unknown' }))
      .toThrow('Unknown PoE 2 ascendancy');
  });

  it('filters waystones by tier in the maps phase strictness', () => {
    const generated = generatedBuilds.builds.find(
      (build) => build.id === 'minion-army-spirit-walker',
    )!;
    const focus = {
      id: generated.id,
      familyId: generated.familyId,
      focus: generated.focus,
    };
    const matches = (
      strictness: 'soft' | 'strict' | 'uber',
      waystoneTier: number,
      rarity = 'Magic',
    ) => {
      const filter = buildPoe2Preset(
        {
          mode: 'build',
          buildId: focus.id,
          phase: 'maps',
          strictness,
        },
        focus,
      );
      return matchPoe2StarterCandidate(filter, {
        className: 'Waystones',
        baseType: 'Waystone',
        rarity,
        waystoneTier,
      }).match?.action;
    };
    for (const waystoneTier of [1, 4, 5, 15]) {
      expect(matches('soft', waystoneTier), `soft T${waystoneTier}`).toBe('Show');
    }
    for (const rarity of ['Normal', 'Magic', 'Rare'] as const) {
      expect(matches('strict', 8, rarity), `strict T8 ${rarity}`).toBe('Hide');
      expect(matches('strict', 9, rarity), `strict T9 ${rarity}`).toBe('Show');
      expect(matches('strict', 15, rarity), `strict T15 ${rarity}`).toBe('Show');
    }
    expect(matches('uber', 14), 'uber T14').toBe('Hide');
    expect(matches('uber', 15), 'uber T15').toBe('Show');
  });

  it('keeps the Exalted Orb visible at every phase and strictness', () => {
    for (const phase of ['campaign', 'maps', 'endgame'] as const) {
      for (const strictness of ['soft', 'strict', 'uber'] as const) {
        const filter = buildPoe2Preset({
          mode: 'from-scratch',
          phase,
          strictness,
        });
        const match = matchPoe2StarterCandidate(filter, {
          className: 'Stackable Currency',
          baseType: 'Exalted Orb',
        });
        expect(match.match?.action, `${phase}/${strictness}`).toBe('Show');
      }
    }
  });

  it('hides only currency both reviews agreed on and shows conflicts', () => {
    const hiddenAt = (strictness: 'soft' | 'strict' | 'uber') => {
      const filter = buildPoe2Preset({
        mode: 'from-scratch',
        phase: 'endgame',
        strictness,
      });
      return Object.keys(economy.tiers.currency)
        .filter((baseType) =>
          matchPoe2StarterCandidate(filter, {
            className: 'Stackable Currency',
            baseType,
          }).match?.action === 'Hide',
        )
        .sort();
    };
    expect(hiddenAt('soft')).toEqual([
      'Artificer\'s Shard',
      'Chance Shard',
      'Regal Shard',
      'Scroll of Wisdom',
      'Transmutation Shard',
    ]);
    expect(hiddenAt('strict')).toEqual([
      'Artificer\'s Shard',
      'Chance Shard',
      'Lesser Jeweller\'s Orb',
      'Regal Shard',
      'Scroll of Wisdom',
      'Transmutation Shard',
    ]);
    expect(hiddenAt('uber')).toEqual([
      'Arcanist\'s Etcher',
      'Artificer\'s Orb',
      'Artificer\'s Shard',
      'Chance Shard',
      'Greater Orb of Augmentation',
      'Greater Orb of Transmutation',
      'Lesser Jeweller\'s Orb',
      'Orb of Alchemy',
      'Orb of Augmentation',
      'Orb of Transmutation',
      'Regal Orb',
      'Regal Shard',
      'Scroll of Wisdom',
      'Transmutation Shard',
    ]);
  });

  it('shows essences with a distinct style and hides low shards outside campaign soft', () => {
    const campaign = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'campaign',
      strictness: 'soft',
      theme: 'rarity',
    });
    const essence = matchPoe2StarterCandidate(campaign, {
      className: 'Stackable Currency',
      baseType: 'Essence of the Body',
    });
    expect(essence.match?.action).toBe('Show');
    expect(campaign.rules[essence.match!.ruleIndex]?.styles).toContainEqual({
      action: 'SetTextColor',
      values: themeColors('rarity', 'essence').textColor,
    });
    const lowShard = matchPoe2StarterCandidate(campaign, {
      className: 'Stackable Currency',
      baseType: 'Alchemy Shard',
    });
    expect(lowShard.match?.action).toBe('Show');

    for (const phase of ['maps', 'endgame'] as const) {
      for (const strictness of ['soft', 'strict', 'uber'] as const) {
        const filter = buildPoe2Preset({
          mode: 'from-scratch',
          phase,
          strictness,
        });
        for (const baseType of ['Alchemy Shard', 'Scroll of Wisdom']) {
          expect(
            matchPoe2StarterCandidate(filter, {
              className: 'Stackable Currency',
              baseType,
            }).match?.action,
            `${phase}/${strictness} ${baseType}`,
          ).toBe('Hide');
        }
      }
    }
  });

  it('shows T9+ waystones and hides T8 and below in strict maps', () => {
    const filter = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'maps',
      strictness: 'strict',
      theme: 'rarity',
    });
    for (const rarity of ['Normal', 'Magic', 'Rare'] as const) {
      expect(
        matchPoe2StarterCandidate(filter, {
          className: 'Waystones',
          baseType: 'Waystone',
          rarity,
          waystoneTier: 8,
        }).match?.action,
        `T8 ${rarity}`,
      ).toBe('Hide');
      expect(
        matchPoe2StarterCandidate(filter, {
          className: 'Waystones',
          baseType: 'Waystone',
          rarity,
          waystoneTier: 9,
        }).match?.action,
        `T9 ${rarity}`,
      ).toBe('Show');
    }

    const rareT10 = matchPoe2StarterCandidate(filter, {
      className: 'Waystones',
      baseType: 'Waystone',
      rarity: 'Rare',
      waystoneTier: 10,
    });
    expect(rareT10.match?.action).toBe('Show');
    expect(filter.rules[rareT10.match!.ruleIndex]?.styles).toContainEqual({
      action: 'SetFontSize',
      values: [34],
    });
  });

  it('keeps Transmutation, Augmentation and Regal quiet at strict', () => {
    const strict = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'maps',
      strictness: 'strict',
      theme: 'rarity',
    });
    for (const baseType of [
      'Orb of Transmutation',
      'Orb of Augmentation',
      'Regal Orb',
    ]) {
      const match = matchPoe2StarterCandidate(strict, {
        className: 'Stackable Currency',
        baseType,
      });
      expect(match.match?.action, baseType).toBe('Show');
      const styles = strict.rules[match.match!.ruleIndex]?.styles ?? [];
      expect(styles, baseType).toContainEqual({
        action: 'SetFontSize',
        values: [32],
      });
      for (const style of styles) {
        expect(style.action, baseType).not.toBe('PlayAlertSound');
        expect(style.action, baseType).not.toBe('MinimapIcon');
        expect(style.action, baseType).not.toBe('PlayEffect');
      }
    }

    const uber = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'endgame',
      strictness: 'uber',
      theme: 'rarity',
    });
    for (const baseType of [
      'Orb of Transmutation',
      'Orb of Augmentation',
      'Regal Orb',
    ]) {
      expect(
        matchPoe2StarterCandidate(uber, {
          className: 'Stackable Currency',
          baseType,
        }).match?.action,
        `uber ${baseType}`,
      ).toBe('Hide');
    }
  });

  it('quiets uncut skill gems below level 18 in strict maps', () => {
    const filter = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'maps',
      strictness: 'strict',
      theme: 'rarity',
    });
    const evaluate = (className: string, gemLevel: number) =>
      matchPoe2StarterCandidate(filter, {
        className,
        baseType: 'Uncut Skill Gem',
        gemLevel,
      });
    const quiet = evaluate('Uncut Skill Gems', 17);
    expect(quiet.match?.action).toBe('Show');
    const quietStyles = filter.rules[quiet.match!.ruleIndex]?.styles ?? [];
    expect(quietStyles).toContainEqual({
      action: 'SetFontSize',
      values: [32],
    });
    for (const style of quietStyles) {
      expect(style.action).not.toBe('PlayAlertSound');
      expect(style.action).not.toBe('MinimapIcon');
      expect(style.action).not.toBe('PlayEffect');
    }
    expect(evaluate('Uncut Skill Gems', 9).match?.action).toBe('Hide');

    const loud = evaluate('Uncut Skill Gems', 18);
    expect(loud.match?.action).toBe('Show');
    expect(filter.rules[loud.match!.ruleIndex]?.styles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: 'PlayAlertSound' }),
        expect.objectContaining({ action: 'MinimapIcon' }),
        { action: 'SetFontSize', values: [38] },
      ]),
    );
    expect(filter.rules[evaluate('Uncut Skill Gems', 20).match!.ruleIndex]?.styles)
      .toEqual(expect.arrayContaining([{ action: 'PlayEffect', values: ['Cyan'] }]));

    const support = evaluate('Uncut Support Gems', 17);
    expect(support.match?.action).toBe('Show');
    expect(filter.rules[support.match!.ruleIndex]?.styles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: 'PlayAlertSound' }),
        expect.objectContaining({ action: 'MinimapIcon' }),
      ]),
    );
  });

  it('shows Omens with Ritual market tier styling', () => {
    const filter = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'maps',
      strictness: 'strict',
      theme: 'rarity',
    });
    const valuables = matchPoe2StarterCandidate(filter, {
      className: 'Omen',
      baseType: 'Omen of Abyssal Echoes',
    });
    expect(valuables.match?.action).toBe('Show');
    expect(filter.rules[valuables.match!.ruleIndex]?.styles).toEqual(
      expect.arrayContaining([
        { action: 'SetFontSize', values: [45] },
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'MinimapIcon', values: [2, 'Yellow', 'Star'] },
      ]),
    );
    const unpriced = matchPoe2StarterCandidate(filter, {
      className: 'Omen',
      baseType: 'Omen of Corruption',
    });
    expect(unpriced.match?.action).toBe('Show');
    const styles = filter.rules[unpriced.match!.ruleIndex]?.styles ?? [];
    expect(styles).toContainEqual({ action: 'SetFontSize', values: [32] });
    for (const style of styles) {
      expect(style.action).not.toBe('PlayAlertSound');
      expect(style.action).not.toBe('MinimapIcon');
      expect(style.action).not.toBe('PlayEffect');
    }

    const marketItems: [string, string, number, number | undefined][] = [
      ['Abyss', "Tecrod's Gaze", 45, 6],
      ['Breach', 'Refined Necrotic Catalyst', 45, 6],
      ['Breach', 'Breach Splinter', 32, undefined],
      ['Delirium', 'Potent Liquid Ferocity', 45, 6],
      ['Expedition', 'Perfect Flux', 45, 6],
      ['Expedition', 'Expedition Logbook', 32, undefined],
    ];
    for (const [label, baseType, fontSize, alert] of marketItems) {
      const match = matchPoe2StarterCandidate(filter, { baseType });
      expect(match.match?.action, `${label} ${baseType}`).toBe('Show');
      const itemStyles = filter.rules[match.match!.ruleIndex]?.styles ?? [];
      expect(itemStyles, baseType).toContainEqual({
        action: 'SetFontSize',
        values: [fontSize],
      });
      if (alert === undefined) {
        expect(
          itemStyles.some((style) =>
            style.action === 'PlayAlertSound' ||
            style.action === 'MinimapIcon' ||
            style.action === 'PlayEffect',
          ),
          baseType,
        ).toBe(false);
      } else {
        expect(itemStyles, baseType).toContainEqual({
          action: 'PlayAlertSound',
          values: [alert, 300],
        });
        expect(itemStyles, baseType).toContainEqual({
          action: 'MinimapIcon',
          values: [2, 'Yellow', 'Star'],
        });
      }
    }
  });

  it('draws Gold with white text and border at 22px and an area 75 stack floor', () => {
    const filter = buildPoe2Preset({
      mode: 'from-scratch',
      phase: 'maps',
      strictness: 'strict',
      theme: 'dracula',
    });
    const goldShows = filter.rules.filter(
      (rule) =>
        rule.action === 'Show' &&
        rule.conditions.some(
          (condition) =>
            condition.condition === 'BaseType' && condition.value === 'Gold',
        ),
    );
    expect(goldShows).toHaveLength(5);
    for (const rule of goldShows) {
      expect(rule.styles).toEqual([
        { action: 'SetTextColor', values: [255, 255, 255, 255] },
        { action: 'SetBorderColor', values: [255, 255, 255, 255] },
        { action: 'SetFontSize', values: [22] },
      ]);
    }
    const shownAt = (areaLevel: number, stackSize: number) =>
      matchPoe2StarterCandidate(filter, {
        className: 'Stackable Currency',
        baseType: 'Gold',
        areaLevel,
        stackSize,
      }).match?.action;
    expect(shownAt(74, 50)).toBe('Hide');
    expect(shownAt(74, 51)).toBe('Show');
    expect(shownAt(74, 999)).toBe('Show');
    expect(shownAt(75, 999)).toBe('Hide');
    expect(shownAt(75, 1000)).toBe('Show');
  });

  it('uses the selected league economy order and applies the selected theme', () => {
    const shared = {
      mode: 'from-scratch' as const,
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    const current = buildPoe2Preset({ ...shared, league: 'current', theme: 'rarity' });
    const standard = buildPoe2Preset({ ...shared, league: 'standard', theme: 'tokyo-night' });
    const currentCurrency = conditionValues(current.rules, 'BaseType');
    const standardCurrency = conditionValues(standard.rules, 'BaseType');
    const lowShards = [
      'Alchemy Shard',
      'Alteration Shard',
      'Artificer\'s Shard',
      'Binding Shard',
      'Chance Shard',
      'Chaos Shard',
      'Engineer\'s Shard',
      'Regal Shard',
      'Transmutation Shard',
      'Scroll of Wisdom',
    ];
    const currencyTiers = Object.keys(economy.tiers.currency).filter(
      (name) => !lowShards.includes(name),
    );
    // Five Gold bands plus their Gold-only fallback precede the currency tiers.
    expect(currentCurrency.slice(0, 6).every((name) => name === 'Gold')).toBe(true);
    const afterGold = currentCurrency.slice(6);
    expect(afterGold).toEqual(
      expect.arrayContaining(['Chance Shard', 'Scroll of Wisdom']),
    );
    const tierPositions = currencyTiers.map((name) => afterGold.indexOf(name));
    expect(tierPositions.every((index) => index >= 0)).toBe(true);
    expect(tierPositions).toEqual([...tierPositions].sort((a, b) => a - b));
    // The abyss desecration bases follow the currency/essence/league rules with the green role.
    const abyssBases = [
      'Gnawed Collarbone',
      'Gnawed Jawbone',
      'Gnawed Rib',
      'Preserved Collarbone',
      'Preserved Cranium',
      'Preserved Jawbone',
      'Preserved Rib',
      'Preserved Vertebrae',
      'Ancient Collarbone',
      'Ancient Jawbone',
      'Ancient Rib',
    ];
    const abyssPositions = abyssBases.map((name) => afterGold.indexOf(name));
    expect(abyssPositions.every((index) => index >= 0)).toBe(true);
    expect(abyssPositions).toEqual([...abyssPositions].sort((a, b) => a - b));
    expect(standardCurrency).toEqual(currentCurrency);
    for (const { id } of THEMES) {
      const filter = buildPoe2Preset({ ...shared, theme: id });
      const currency = filter.rules.find(({ conditions }) =>
        conditions.some(({ condition, value }) =>
          condition === 'BaseType' && value === 'Divine Orb',
        ),
      );
      const expected = themeColors(id, 'divine');
      expect(currency?.styles).toContainEqual({
        action: 'SetTextColor',
        values: expected.textColor,
      });
      expect(currency?.styles).toContainEqual({
        action: 'SetBorderColor',
        values: expected.borderColor,
      });
      expect(currency?.styles).toContainEqual({
        action: 'SetBackgroundColor',
        values: expected.backgroundColor,
      });
    }
  });
});
