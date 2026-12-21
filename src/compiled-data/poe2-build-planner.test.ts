import { describe, expect, it } from 'vitest';
import gemFacts from '../generated/poe2/gems.json';
import { POE2_BUILD_PLANNER_DATA } from '../core/data/poe2-build-planner.ts';
import { POE2_GUIDES, poe2OrderedSteps, poe2StepSnapshot } from './poe2-guides.ts';
import { buildPoe2BuildPlannerFile } from './poe2-build-planner.ts';

function expectValidInterval(interval: [number, number]) {
  expect(interval[0]).toBeGreaterThanOrEqual(0);
  expect(interval[1]).toBeLessThanOrEqual(100);
  expect(interval[0]).toBeLessThanOrEqual(interval[1]);
}

describe('PoE 2 Build Planner export', () => {
  it('builds one valid .build for every authored guide', () => {
    for (const guide of POE2_GUIDES) {
      const exported = buildPoe2BuildPlannerFile(guide);
      expect(exported.fileName).toMatch(
        /^exilefoundry-[a-z0-9]+(?:-[a-z0-9]+)*\.build$/,
      );
      expect(exported.document.author).toBe('ExileFoundry');
      expect(exported.document.link).toContain(`/build/poe2/${guide.id}.html`);
      expect(exported.document.link).not.toContain('step=');
      expect(exported.document.name).toContain(guide.name);
      expect(exported.document.ascendancy).toBeTruthy();
      expect(exported.document.passives.length).toBeGreaterThan(0);
      expect(exported.document.skills.length).toBeGreaterThan(0);
      expect(exported.document.inventory_slots.length).toBeGreaterThan(0);
      expect(exported.coverage.stepCount).toBe(poe2OrderedSteps(guide).length);
      expect(exported.coverage.firstLevel).toBeGreaterThanOrEqual(1);
      expect(exported.coverage.lastLevel).toBeGreaterThanOrEqual(
        exported.coverage.firstLevel,
      );
      expect(JSON.parse(exported.text)).toEqual(exported.document);
    }
  });

  it('keeps canonical weapon set slots and skill assignment interval notes', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const exported = buildPoe2BuildPlannerFile(guide);
    expect(exported.document.inventory_slots.some((item) => item.inventory_id === 'Weapon2')).toBe(true);
    expect(exported.document.skills.some((skill) => skill.additional_text?.includes('Weapon set II'))).toBe(true);
    const spirit = buildPoe2BuildPlannerFile(POE2_GUIDES.find((entry) => entry.id === 'minion-army-spirit-walker')!);
    expect(spirit.document.inventory_slots.some((item) => item.inventory_id === 'Offhand2')).toBe(true);
  });

  it('encodes the whole guide as level intervals, not one selected step', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const exported = buildPoe2BuildPlannerFile(guide);

    expect(exported.coverage.stepCount).toBeGreaterThan(1);
    expect(exported.document.passives.some((entry) => entry.level_interval[0] > 1)).toBe(
      true,
    );
    expect(exported.document.skills.some((entry) => entry.level_interval[0] > 1)).toBe(
      true,
    );

    for (const entry of exported.document.passives) {
      expectValidInterval(entry.level_interval);
    }
    for (const entry of exported.document.skills) {
      expectValidInterval(entry.level_interval);
      for (const support of entry.support_skills ?? []) {
        expectValidInterval(support.level_interval);
        expect(support.level_interval[0]).toBeGreaterThanOrEqual(
          entry.level_interval[0],
        );
        expect(support.level_interval[1]).toBeLessThanOrEqual(
          entry.level_interval[1],
        );
      }
    }
    for (const entry of exported.document.inventory_slots) {
      expectValidInterval(entry.level_interval);
    }
  });

  it('uses official PassiveSkills ids, not the guide numeric ids', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'entangle-oracle')!;
    const exported = buildPoe2BuildPlannerFile(guide);
    expect(exported.document.ascendancy).toBe('Druid1');
    // Every passive is a table id such as `spells18`, never `4739`.
    expect(
      exported.document.passives.every((entry) =>
        /^[A-Za-z][A-Za-z0-9_]*$/.test(entry.id),
      ),
    ).toBe(true);
    const ids = exported.document.passives.map((entry) => entry.id);
    // A checkpoint numeric id must not leak; its official table id must.
    expect(ids).not.toContain('64370');
    expect(ids).toContain('intelligence31');
  });

  it('keeps the planner passive map in sync with guide checkpoints', () => {
    const referenced = new Set<string>();
    for (const guide of POE2_GUIDES) {
      for (const nodes of [
        ...Object.values(guide.tree.checkpoints ?? {}),
        ...Object.values(guide.tree.ascendancyAllocations ?? {}),
      ]) {
        for (const id of nodes ?? []) referenced.add(String(id));
      }
    }
    const missing = new Set(
      POE2_BUILD_PLANNER_DATA.source.missingPassives.map(String),
    );
    const expected = [...referenced]
      .filter((id) => !missing.has(id))
      .sort();
    expect(Object.keys(POE2_BUILD_PLANNER_DATA.passives).sort()).toEqual(expected);
  });

  it('maps gem links to BaseItemTypes ids, including support-first links', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'entangle-oracle')!;
    const exported = buildPoe2BuildPlannerFile(guide);
    const ids = exported.document.skills.map((skill) => skill.id);
    // Entangle and Blink use the singular `Gem` path, the rest `Gems`.
    expect(ids).toContain('Metadata/Items/Gem/SkillGemEntangle');
    expect(ids).toContain('Metadata/Items/Gems/SkillGemThunderstorm');
    // The Blasphemy link is authored aura-first, curse-second; both entries
    // stay active skills instead of one being dropped as a support.
    expect(ids).toContain('Metadata/Items/Gems/SkillGemBlasphemy');
    expect(ids).toContain('Metadata/Items/Gems/SkillGemTemporalChains');
    // A respec may reintroduce the same skill id, but never the same interval.
    const keys = exported.document.skills.map(
      (skill) => `${skill.id}:${skill.level_interval.join('-')}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('uses the game BaseItemTypes gem ids, not PoB internal variant keys', () => {
    expect(POE2_BUILD_PLANNER_DATA.source.unresolvedGems).toEqual({});
    expect(POE2_BUILD_PLANNER_DATA.gems['Herald of Chayula']?.skill).toBe(
      'Metadata/Items/Gem/SkillGemHeraldOfChayula',
    );
    // Where the committed RePoE gem facts and the pinned PoB table both know a
    // gem they must agree on the BaseItemTypes id.
    const pinnedIds = new Map(
      Object.entries(gemFacts.gems).map(([name, gems]) => [
        name,
        gems.map((gem) => gem.id),
      ]),
    );
    const nameById = new Map<string, string>();
    for (const [name, variants] of Object.entries(
      POE2_BUILD_PLANNER_DATA.gems,
    )) {
      for (const id of Object.values(variants)) {
        if (id) nameById.set(id, name);
      }
    }

    for (const guide of POE2_GUIDES) {
      const exported = buildPoe2BuildPlannerFile(guide);
      const ids = exported.document.skills.flatMap((skill) => [
        skill.id,
        ...(skill.support_skills ?? []).map((support) => support.id),
      ]);
      for (const id of ids) {
        const name = nameById.get(id);
        expect(name, `${guide.id} emits an unknown gem id ${id}`).toBeTruthy();
        const pinned = pinnedIds.get(name!);
        if (pinned) expect(pinned).toContain(id);
      }
    }

    const guide = POE2_GUIDES.find((entry) => entry.id === 'entangle-oracle')!;
    const supports = buildPoe2BuildPlannerFile(guide).document.skills.flatMap(
      (skill) => skill.support_skills ?? [],
    );
    expect(supports.map((support) => support.id)).toEqual(
      expect.arrayContaining([
        'Metadata/Items/Gems/SupportGemPersistence',
        'Metadata/Items/Gems/SupportGemExplosiveGrowth',
      ]),
    );
  });

  it('recommends the opening passive route from level 1', () => {
    for (const guide of POE2_GUIDES) {
      const exported = buildPoe2BuildPlannerFile(guide);
      const starts = exported.document.passives.map(
        (entry) => entry.level_interval[0],
      );
      expect(Math.min(...starts)).toBe(1);
    }

    const guide = POE2_GUIDES.find((entry) => entry.id === 'entangle-oracle')!;
    // Level 1 has no passive point, so the level-1 step authors an empty
    // checkpoint and the first allocations arrive with the next authored step
    // (the Druid attribute corridor at level 7).
    const opening = guide.steps.leveling!.sub;
    expect(opening[0]).toMatchObject({ id: 'campaign-start', level: 1 });
    expect(guide.tree.checkpoints?.['campaign-start']).toEqual([]);
    expect(opening[1]).toMatchObject({ id: 'campaign-attributes', level: 7 });

    const exported = buildPoe2BuildPlannerFile(guide);
    const levelOne = exported.document.passives
      .filter((entry) => entry.level_interval[0] === 1)
      .map((entry) => entry.id);
    // The planner previews that opening route from level 1, exactly as the
    // guide page does, instead of showing an empty tree.
    expect(levelOne).toEqual([
      'attributes2',
      'intelligence29',
      'intelligence30',
      'intelligence31',
      'placeholder1',
      'strength95',
    ]);
    // Ascendancy nodes keep their trial gate instead of previewing early.
    const ascendancy = exported.document.passives.find(
      (entry) => entry.id === 'AscendancyDruid1Notable2',
    );
    expect(ascendancy?.level_interval[0]).toBe(28);
  });

  it('previews the opening checkpoint on the level-1 step', () => {
    for (const guide of POE2_GUIDES) {
      const ordered = poe2OrderedSteps(guide);
      const snapshot = poe2StepSnapshot(guide, ordered[0].id);
      const next = ordered
        .slice(1)
        .find((step) => (guide.tree.checkpoints?.[step.id] ?? []).length > 0)!;
      expect(snapshot.tree).toEqual(guide.tree.checkpoints?.[next.id]);
      expect(snapshot.previousTree).toEqual([]);
    }
  });

  it('keeps unique item names and markup in gear hints', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'minion-army-spirit-walker')!;
    const exported = buildPoe2BuildPlannerFile(guide);
    const unique = exported.document.inventory_slots.find(
      (entry) => entry.unique_name === 'The Hammer of Faith',
    );
    expect(unique).toBeTruthy();
    expect(unique!.additional_text).toContain('<b>{');
    expect(unique!.additional_text).toContain('<grey>{');
  });

  it('keeps the export deterministic', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const first = buildPoe2BuildPlannerFile(guide);
    const second = buildPoe2BuildPlannerFile(guide);
    expect(first.text).toBe(second.text);
    expect(first.fileName).toBe(second.fileName);
    expect(first.warnings).toEqual(second.warnings);
  });

  it('reports official ids the guide data cannot represent instead of guessing', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const step = poe2OrderedSteps(guide)[1].id;
    const broken = {
      ...guide,
      tree: {
        ...guide.tree,
        checkpoints: {
          ...guide.tree.checkpoints,
          [step]: [...(guide.tree.checkpoints?.[step] ?? []), '99999999'],
        },
      },
    } as typeof guide;
    const exported = buildPoe2BuildPlannerFile(broken);
    expect(exported.warnings.length).toBeGreaterThan(0);
    expect(exported.warnings).toContain(
      'Passive 99999999 has no official PassiveSkills id.',
    );
    expect(new Set(exported.warnings).size).toBe(exported.warnings.length);
    expect(
      exported.warnings.every((warning) =>
        /^(Passive|Gem|Gear slot) /.test(warning),
      ),
    ).toBe(true);
  });
});
