import { describe, expect, it } from 'vitest';
import { validateArchetype } from '../core/archetypes/validate.ts';
import { baseTypes } from '../core/data/base-types.ts';
import { resolveSlotBases } from '../core/data/resolve.ts';
import knownBaseTypes from '../core/data/known-base-types.json';
import { generateFilter } from '../core/filter/generate.ts';
import type { Phase, Strictness } from '../core/filter/presets.ts';
import { validateFilter } from '../core/filter/validate.ts';
import { ASCENDANCIES, getAscendancy } from './ascendancies.ts';
import { FAMILIES } from './families.ts';
import {
  coerceSelection,
  defaultSelection,
  getAscendanciesForSkill,
  getSkills,
  getSnapshot,
  groupSkillsByWeight,
  isValidSelection,
  LEAGUE_INDEX,
  legacySelection,
  skillWeightGroupKey,
} from './index.ts';
import { resolveSelection } from './resolve.ts';
import catalog from './skill-names.json';
import skillNamesExtra from './skill-names-extra.json';
import type { BuildSelection, FamilyId } from './types.ts';

const CLASSES = new Set([
  'Scion',
  'Marauder',
  'Ranger',
  'Duelist',
  'Witch',
  'Templar',
  'Shadow',
]);
const FAMILY_IDS = new Set<FamilyId>(FAMILIES.map((family) => family.id));
const SKILL_NAMES = new Set([
  ...catalog.skills.map((skill) => skill.name),
  ...skillNamesExtra,
]);
const allTags = new Set(baseTypes.flatMap((base) => base.tags));
const knownNames = new Set(knownBaseTypes.names);

describe('league snapshots', () => {
  it('lists the current league in the index', () => {
    expect(
      LEAGUE_INDEX.leagues.some((league) => league.id === LEAGUE_INDEX.current),
    ).toBe(true);
  });

  for (const league of LEAGUE_INDEX.leagues) {
    describe(league.id, () => {
      const snapshot = getSnapshot(league.id);

      it('matches the index metadata', () => {
        expect(snapshot.league.id).toBe(league.id);
        expect(snapshot.league.name).toBe(league.name);
        expect(snapshot.capturedAt).toBe(league.capturedAt);
        expect(snapshot.schemaVersion).toBe(1);
        expect(['seed', 'captured', 'mixed']).toContain(snapshot.provenance);
        for (const skill of snapshot.skills) {
          expect(['seed', 'captured']).toContain(skill.dataProvenance.kind);
          expect(skill.dataProvenance.source).toMatch(/^https:\/\//);
          if (skill.playShare !== undefined) {
            expect(skill.dataProvenance.kind, skill.id).toBe('captured');
            expect(skill.playShareCapturedAt, skill.id).toBeTypeOf('string');
          }
          if (skill.seedWeight !== undefined) {
            if (skill.dataProvenance.kind === 'seed') {
              expect(skill.playShare, skill.id).toBeUndefined();
            }
          }
        }
      });

      it('has unique skills with real gem names', () => {
        const ids = snapshot.skills.map((skill) => skill.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const skill of snapshot.skills) {
          expect(SKILL_NAMES.has(skill.name), skill.name).toBe(true);
          expect(FAMILY_IDS.has(skill.family), skill.id).toBe(true);
        }
      });

      it('has at least four skills per family', () => {
        for (const family of FAMILIES) {
          expect(getSkills(league.id, family.id).length, family.id).toBeGreaterThanOrEqual(4);
        }
      });

      it('uses valid classes and ascendancies', () => {
        for (const skill of snapshot.skills) {
          expect(skill.classes.length, skill.id).toBeGreaterThan(0);
          for (const className of skill.classes) {
            expect(CLASSES.has(className), `${skill.id}: ${className}`).toBe(true);
          }
          for (const ascendancyId of skill.topAscendancies ?? []) {
            const ascendancy = getAscendancy(ascendancyId);
            expect(
              skill.classes.includes(ascendancy.class),
              `${skill.id}: ${ascendancyId}`,
            ).toBe(true);
          }
        }
      });

      it('covers all seven classes', () => {
        const classes = new Set(snapshot.skills.flatMap((skill) => skill.classes));
        for (const className of CLASSES) {
          expect(classes.has(className as never), className).toBe(true);
        }
      });
    });
  }

  it('has a share for every top ascendancy', () => {
    for (const skill of getSnapshot(LEAGUE_INDEX.current).skills) {
      for (const ascendancyId of skill.topAscendancies ?? []) {
        expect(
          skill.ascendancyShares?.[ascendancyId] ??
            skill.seedAscendancyShares?.[ascendancyId],
          `${skill.id}/${ascendancyId}`,
        ).toBeTypeOf('number');
      }
    }
  });

  it('only exposes the ascendancies listed for each skill', () => {
    for (const skill of getSnapshot(LEAGUE_INDEX.current).skills) {
      const ascendancies = getAscendanciesForSkill(skill);
      expect(ascendancies.length, skill.id).toBeGreaterThan(0);
      for (const ascendancy of ascendancies) {
        expect(skill.topAscendancies, `${skill.id}/${ascendancy.id}`).toContain(
          ascendancy.id,
        );
      }
    }
  });
});

describe('skill weight grouping', () => {
  const groups = groupSkillsByWeight(LEAGUE_INDEX.current);
  const snapshot = getSnapshot(LEAGUE_INDEX.current);

  it('keeps every skill exactly once', () => {
    expect(groups.flatMap((group) => group.skills)).toHaveLength(
      snapshot.skills.length,
    );
    expect(new Set(groups.flatMap((group) => group.skills.map((s) => s.id))).size).toBe(
      snapshot.skills.length,
    );
  });

  it('orders measured shares before separate historical seed weights', () => {
    const kinds = groups.map((group) => group.kind);
    expect(kinds).toEqual([...kinds].sort((a, b) => {
      const order = { captured: 0, seed: 1, unweighted: 2 };
      return order[a] - order[b];
    }));
    for (const kind of ['captured', 'seed'] as const) {
      const weights = groups
        .filter((group) => group.kind === kind)
        .map((group) => group.weight);
      expect(weights).toEqual([...weights].sort((a, b) => (b ?? -1) - (a ?? -1)));
    }
    expect(
      new Set(groups.map((group) => `${group.kind}:${group.weight ?? 'none'}`)).size,
    ).toBe(groups.length);
  });

  it('groups measured shares separately from historical seed weights', () => {
    for (const group of groups) {
      for (const skill of group.skills) {
        if (group.kind === 'captured') expect(skill.playShare).toBe(group.weight);
        else if (group.kind === 'seed') expect(skill.seedWeight).toBe(group.weight);
        else {
          expect(skill.playShare).toBeUndefined();
          expect(skill.seedWeight).toBeUndefined();
        }
      }
      const names = group.skills.map((skill) => skill.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('keeps captured Covens shares ahead of historical seed weights', () => {
    const covens = getSnapshot('covens');
    expect(covens.provenance).toBe('mixed');
    const casters = getSkills('covens', 'caster');
    expect(casters[0]?.name).toBe('Ethereal Knives of the Massacre');
    expect(casters[0]?.playShare).toBe(7);
    expect(casters[0]?.seedWeight).toBeUndefined();
    const refreshedSeedEntry = casters.find(
      (skill) => skill.name === 'Righteous Fire',
    );
    expect(refreshedSeedEntry?.playShare).toBe(5);
    expect(refreshedSeedEntry?.seedWeight).toBe(7);
    const historical = casters.find((skill) => skill.name === 'Hexblast');
    expect(historical?.dataProvenance.kind).toBe('seed');
    expect(historical?.playShare).toBeUndefined();
    expect(historical?.seedWeight).toBe(6);
  });

  it('uses distinct keys when captured and seed groups have the same weight', () => {
    expect(
      skillWeightGroupKey({ kind: 'captured', weight: 7 }),
    ).not.toBe(skillWeightGroupKey({ kind: 'seed', weight: 7 }));
  });
});

describe('ascendancy data', () => {
  it('uses tags that exist in the base item data', () => {
    for (const ascendancy of ASCENDANCIES) {
      for (const tag of [
        ...ascendancy.defenceTags,
        ...ascendancy.shieldTags,
        ascendancy.jewelTag,
      ]) {
        expect(allTags.has(tag), `${ascendancy.id}: ${tag}`).toBe(true);
      }
    }
  });

  it('has unique ids and valid classes', () => {
    const ids = ASCENDANCIES.map((ascendancy) => ascendancy.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const ascendancy of ASCENDANCIES) {
      expect(CLASSES.has(ascendancy.class), ascendancy.id).toBe(true);
      expect(ascendancy.attributes.length, ascendancy.id).toBeGreaterThan(0);
    }
  });
});

describe('selection', () => {
  it('validates the default', () => {
    expect(isValidSelection(defaultSelection())).toBe(true);
  });

  it('coerces an impossible family/skill/ascendancy combination', () => {
    const selection = coerceSelection({
      mode: 'meta',
      leagueId: 'covens',
      familyId: 'bow',
      skillId: 'nope',
      ascendancyId: 'necromancer',
    });

    expect(selection.familyId).toBe('bow');
    expect(selection.skillId).toBe('lightning-arrow');
    expect(getAscendancy(selection.ascendancyId!).class).toBe('Ranger');
    expect(isValidSelection(selection)).toBe(true);
  });

  it('keeps a valid skill even when it belongs to another family', () => {
    const selection = coerceSelection({
      mode: 'meta',
      leagueId: 'covens',
      familyId: 'bow',
      skillId: 'summon-skeletons',
      ascendancyId: 'necromancer',
    });

    expect(selection.familyId).toBe('minion');
    expect(selection.skillId).toBe('summon-skeletons');
    expect(selection.ascendancyId).toBe('necromancer');
  });

  it('maps every interim archetype link', () => {
    for (const legacyId of [
      'necro-minions',
      'occultist-cold-dot',
      'inquisitor-rf',
      'hierophant-totems',
      'jugg-boneshatter',
      'slayer-cyclone',
      'champion-steel',
      'deadeye-lightning-arrow',
      'pathfinder-toxic-rain',
      'trickster-frost-blades',
      'saboteur-hexblast-mines',
      'ascendant-aurabot',
    ]) {
      const selection = legacySelection(legacyId);
      expect(selection, legacyId).not.toBeNull();
      expect(isValidSelection(selection!), legacyId).toBe(true);
    }
  });
});

describe('resolveSelection', () => {
  const resolve = (
    familyId: FamilyId,
    skillId: string,
    ascendancyId: string,
  ) =>
    resolveSelection({
      mode: 'meta',
      leagueId: LEAGUE_INDEX.current,
      familyId,
      skillId,
      ascendancyId,
    });

  it('gives minions a minion wand and minion shield', () => {
    const build = resolve('minion', 'summon-skeletons', 'necromancer');
    expect(build.slots.weapon?.tags).toContain(
      'weapon_can_roll_minion_modifiers',
    );
    expect(build.slots.offhand?.tags).toContain(
      'focus_can_roll_minion_modifiers',
    );
  });

  it('drops the offhand for two-handed skills', () => {
    const build = resolve('melee', 'cyclone', 'slayer');
    expect(build.slots.weapon?.itemClasses).toEqual(['Two Hand Sword']);
    expect(build.slots.offhand).toBeUndefined();
  });

  it('applies skill weapon overrides', () => {
    expect(resolve('caster', 'righteous-fire', 'inquisitor').slots.weapon?.itemClasses).toEqual([
      'Sceptre',
    ]);
    expect(resolve('melee', 'boneshatter', 'juggernaut').slots.weapon?.itemClasses).toEqual([
      'Two Hand Axe',
    ]);
  });

  it('uses the ascendancy for armour and attributes', () => {
    const pathfinder = resolve('bow', 'toxic-rain', 'pathfinder');
    expect(pathfinder.class).toBe('Ranger');
    expect(pathfinder.attributes).toEqual(['dex', 'int']);
    expect(pathfinder.slots.body?.tags).toEqual([
      'dex_int_armour',
      'dex_armour',
    ]);

    const deadeye = resolve('bow', 'lightning-arrow', 'deadeye');
    expect(deadeye.slots.body?.tags).toEqual(['dex_armour']);
  });

  it('resolves every skill to real bases and a valid archetype', () => {
    const snapshot = getSnapshot(LEAGUE_INDEX.current);
    for (const skill of snapshot.skills) {
      const ascendancy = getAscendanciesForSkill(skill)[0]!;
      const build = resolveSelection({
        mode: 'meta',
        leagueId: LEAGUE_INDEX.current,
        familyId: skill.family,
        skillId: skill.id,
        ascendancyId: ascendancy.id,
      });

      expect(validateArchetype(build), skill.id).toEqual([]);
      for (const [slot, spec] of Object.entries(build.slots)) {
        if (!spec) continue;
        expect(
          resolveSlotBases(spec).length,
          `${skill.id}.${slot}`,
        ).toBeGreaterThan(0);
      }
    }
  });
});

describe('selection filters', () => {
  const phases: Phase[] = ['leveling', 'endgame'];
  const strictness: Strictness[] = ['soft', 'strict', 'uber'];

  it('generates valid filters for every skill', () => {
    const snapshot = getSnapshot(LEAGUE_INDEX.current);

    for (const skill of snapshot.skills) {
      const ascendancy = getAscendanciesForSkill(skill)[0]!;
      const selection: BuildSelection = {
        mode: 'meta',
        leagueId: LEAGUE_INDEX.current,
        familyId: skill.family,
        skillId: skill.id,
        ascendancyId: ascendancy.id,
      };

      for (const phase of phases) {
        for (const level of strictness) {
          const filter = generateFilter({
            selection,
            phase,
            strictness: level,
          });

          const label = `${skill.id}/${ascendancy.id}/${phase}/${level}`;
          expect(validateFilter(filter.text), label).toEqual([]);
          expect(filter.warnings, label).toEqual([]);
          expect(filter.fileName, label).toMatch(
            /^exilefoundry-[a-z0-9-]+-(leveling|endgame)-(soft|strict|uber)\.filter$/,
          );
          expect(filter.text, label).not.toMatch(/[^\x09\x0a\x20-\x7e]/);

          for (const line of filter.text.split('\n')) {
            const match = /^ {4}BaseType (.+)$/.exec(line);
            if (!match) continue;
            for (const quoted of match[1]!.matchAll(/"([^"]*)"/g)) {
              expect(knownNames.has(quoted[1]!), `${label}: ${quoted[1]}`).toBe(
                true,
              );
            }
          }
        }
      }
    }
  }, 20_000);

  it('keeps legacy archetype generation working', () => {
    const filter = generateFilter({
      archetypeId: 'necro-minions',
      phase: 'leveling',
      strictness: 'soft',
    });
    expect(filter.fileName).toBe(
      'exilefoundry-necro-minions-leveling-soft.filter',
    );
  });
});
