import { describe, expect, it } from 'vitest';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2Guides.ts';
import { buildPoe2BuildPlannerFile } from './poe2BuildPlanner.ts';

describe('PoE 2 Build Planner export', () => {
  it('builds a valid .build for every authored guide step', () => {
    for (const guide of POE2_GUIDES) {
      for (const step of poe2OrderedSteps(guide)) {
        const exported = buildPoe2BuildPlannerFile(guide, step.id);
        expect(exported.fileName).toMatch(
          /^exilefoundry-[a-z0-9]+(?:-[a-z0-9]+)*\.build$/,
        );
        expect(exported.document.author).toBe('ExileFoundry');
        expect(exported.document.link).toContain('/build.html?game=poe2');
        expect(exported.document.name).toContain(guide.name);
        expect(exported.document.ascendancy).toBeTruthy();
        expect(exported.document.passives.length).toBeGreaterThan(0);
        expect(exported.document.skills.length).toBeGreaterThan(0);
        expect(exported.document.inventory_slots.length).toBeGreaterThan(0);
        expect(JSON.parse(exported.text)).toEqual(exported.document);
      }
    }
  });

  it('uses official PassiveSkills ids, not the guide numeric ids', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'grim-pillars-spell-totem-oracle')!;
    const exported = buildPoe2BuildPlannerFile(guide, 'maps-entry');
    expect(exported.document.ascendancy).toBe('Druid1');
    // Every passive is a table id such as `spells18`, never `4739`.
    expect(
      exported.document.passives.every((id) => /^[A-Za-z][A-Za-z0-9_]*$/.test(id)),
    ).toBe(true);
    expect(exported.document.passives).not.toContain('4739');
  });

  it('maps gem links to BaseItemTypes ids, including support-first links', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'grim-pillars-spell-totem-oracle')!;
    const exported = buildPoe2BuildPlannerFile(guide, 'maps-entry');
    const ids = exported.document.skills.map((skill) => skill.id);
    expect(ids).toContain('Metadata/Items/Gems/SkillGemGrimPillars');
    expect(ids).toContain('Metadata/Items/Gems/SkillGemTemporalChains');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps the export deterministic', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const first = buildPoe2BuildPlannerFile(guide, 'maps-entry');
    const second = buildPoe2BuildPlannerFile(guide, 'maps-entry');
    expect(first.text).toBe(second.text);
    expect(first.fileName).toBe(second.fileName);
  });

  it('reports official ids the guide data cannot represent instead of guessing', () => {
    const guide = POE2_GUIDES.find((entry) => entry.id === 'arc-stormweaver')!;
    const exported = buildPoe2BuildPlannerFile(guide, 'maps-entry');
    expect(exported.warnings.length).toBeGreaterThan(0);
    expect(exported.warnings.every((warning) => warning.includes('Passive'))).toBe(
      true,
    );
  });
});
