import { describe, expect, it } from 'vitest';
import {
  buildRepoeIconIndex,
  resolvePoe1IconRefs,
} from './poe1-icons-resolve.ts';

const baseItems = {
  'Metadata/Items/Gems/SkillGemArc': {
    name: 'Arc',
    item_class: 'Active Skill Gem',
    visual_identity: { dds_file: 'Art/2DItems/Gems/Arc.dds' },
  },
  'Metadata/Items/Gems/SupportGemAddedChaosDamage': {
    name: 'Added Chaos Damage Support',
    item_class: 'Support Skill Gem',
    visual_identity: { dds_file: 'Art/2DItems/Gems/AddedChaosDamage.dds' },
  },
  'Metadata/Items/Gems/SkillGemCyclone': {
    name: 'Cyclone',
    item_class: 'Active Skill Gem',
    visual_identity: { dds_file: 'Art/2DItems/Gems/Cyclone.dds' },
  },
  'Metadata/Items/Flasks/Granite': {
    name: 'Granite Flask',
    item_class: 'Utility Flask',
    visual_identity: { dds_file: 'Art/2DItems/Flasks/granite.dds' },
  },
  'Metadata/Items/Armours/BodyArmours/VaalRegalia': {
    name: 'Vaal Regalia',
    item_class: 'Body Armour',
    visual_identity: { dds_file: 'Art/2DItems/Armours/BodyArmours/BodyStrDexInt1C.dds' },
  },
};

const uniques = {
  0: {
    name: "Kaom's Primacy",
    visual_identity: { dds_file: 'Art/2DItems/Weapons/TwoHandAxes/TwoHandAxe11Unique.dds' },
  },
};

const index = buildRepoeIconIndex(baseItems, uniques);

describe('PoE 1 icon resolution', () => {
  it('resolves an active gem by its display name', () => {
    const [icon] = resolvePoe1IconRefs([{ kind: 'gem', name: 'Arc' }], index);
    expect(icon).toMatchObject({ artPath: 'Art/2DItems/Gems/Arc.dds', artVia: 'base-item' });
  });

  it('adds the Support suffix the guide data omits', () => {
    const [icon] = resolvePoe1IconRefs([{ kind: 'gem', name: 'Added Chaos Damage' }], index);
    expect(icon).toMatchObject({
      artPath: 'Art/2DItems/Gems/AddedChaosDamage.dds',
      artVia: 'base-item',
    });
  });

  it('reuses the parent gem art for a transfigured gem', () => {
    const [icon] = resolvePoe1IconRefs([{ kind: 'gem', name: 'Cyclone of Tumult' }], index);
    expect(icon).toMatchObject({ artPath: 'Art/2DItems/Gems/Cyclone.dds', artVia: 'base-gem' });
  });

  it('resolves flasks, bases and unique artwork', () => {
    const resolved = resolvePoe1IconRefs([
      { kind: 'flask', name: 'Granite Flask' },
      { kind: 'base', name: 'Vaal Regalia' },
      { kind: 'unique', name: "Kaom's Primacy" },
    ], index);
    expect(resolved.map((icon) => icon.artPath)).toEqual([
      'Art/2DItems/Armours/BodyArmours/BodyStrDexInt1C.dds',
      'Art/2DItems/Flasks/granite.dds',
      'Art/2DItems/Weapons/TwoHandAxes/TwoHandAxe11Unique.dds',
    ]);
  });

  it('reports every unresolved reference at once', () => {
    expect(() => resolvePoe1IconRefs([
      { kind: 'gem', name: 'Missing Gem' },
      { kind: 'base', name: 'Missing Base' },
    ], index)).toThrow(/gem:Missing Gem[\s\S]*base:Missing Base/);
  });
});
