import { describe, expect, it } from 'vitest';
import { poe2IconUrl } from '../../compiled-data/poe2-icons.ts';
import { POE2_ITEM_DATA } from '../data/poe2-items.ts';
import { POE2_GEM_DATA, poe2GemFact } from '../data/poe2-gems.ts';
import data from '../../generated/poe2/icons.json';
import { parseItemIconRequestPath } from './poe1-icons.ts';
import { parsePoe2IconManifest, normalizePoe2IconArtPath, resolvePoe2GemArtPath, resolvePoe2GemArtPaths, resolvePoe2GemSkillArtPath, POE2_ICON_CDN_ROOT, POE2_ICON_COMMIT, POE2_ICON_URL_PREFIX, poe2IconSourceUrl } from './poe2-icons.ts';

describe('PoE 2 item artwork', () => {
  it('pins artwork to the same RePoE export as item facts', () => {
    expect(POE2_ICON_COMMIT).toBe(POE2_ITEM_DATA.source.commit);
    expect(parsePoe2IconManifest(data).source).toBe(POE2_ICON_CDN_ROOT);
    expect(() => parsePoe2IconManifest({ ...data, source: 'https://other.invalid/' })).toThrow(/pinned/);
  });

  it('constructs safe pinned URLs for bows and traps', () => {
    expect(poe2IconSourceUrl('Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow01.dds'))
      .toBe(`${POE2_ICON_CDN_ROOT}Art/2DItems/Weapons/TwoHandWeapons/Bows/Basetypes/Bow01.png`);
    expect(poe2IconSourceUrl('Art/2DItems/Weapons/OneHandWeapons/Traps/Trap01.dds'))
      .toBe(`${POE2_ICON_CDN_ROOT}Art/2DItems/Weapons/OneHandWeapons/Traps/Trap01.png`);
    expect(() => poe2IconSourceUrl('Art/../secret.dds')).toThrow(/invalid/i);
    expect(normalizePoe2IconArtPath('Art/2DItems/Weapons/TwoHandWeapons/Traps/Trap01.dds'))
      .toBe('Art/2DItems/Weapons/OneHandWeapons/Traps/Trap01.dds');
    expect(normalizePoe2IconArtPath('Art/2DItems/Weapons/TwoHandWeapons/Other/Trap01.dds'))
      .toBe('Art/2DItems/Weapons/TwoHandWeapons/Other/Trap01.dds');
  });

  it('keeps PoE 2 local request paths distinct and safe', () => {
    expect(parseItemIconRequestPath('/__poe2-icons/bow01.png', POE2_ICON_URL_PREFIX)).toBe('bow01.png');
    expect(parseItemIconRequestPath('/__poe2-icons/..%2Fsecret.png', POE2_ICON_URL_PREFIX)).toBeNull();
    expect(parseItemIconRequestPath('/__poe1-icons/bow01.png', POE2_ICON_URL_PREFIX)).toBeNull();
  });

  it('returns local artwork paths only and leaves non-exact generic gear to fallback', () => {
    const manifest = parsePoe2IconManifest(data);
    const version = (key: string) => manifest.icons[key]!.pixelSha256.slice(0, 16);
    expect(poe2IconUrl('base', 'Crude Bow')).toBe(`/__poe2-icons/bow01.png?v=${version('base:Crude Bow')}`);
    expect(poe2IconUrl('base', 'Rare Crude Bow', '/exilefoundry/')).toBe(`/exilefoundry/__poe2-icons/bow01.png?v=${version('base:Crude Bow')}`);
    expect(poe2IconUrl('base', 'Rare Armour Helmet')).toBeUndefined();
    expect(poe2IconUrl('base', 'not an item')).toBeUndefined();
    expect(poe2IconUrl('base', 'Leather Bracers')).toBeUndefined();
    expect(poe2IconUrl('base', 'Basket Trap')).toBe(`/__poe2-icons/trap01.png?v=${version('base:Basket Trap')}`);
    expect(poe2IconUrl('flask', 'Lesser Life Flask')).toBe(`/__poe2-icons/flasklife01.png?v=${version('base:Lesser Life Flask')}`);
  });

  it('only serves role-resolved exact gem IDs and never the blank generic sheet', () => {
    const skill = poe2GemFact('Accelerated Growth', 'main')!;
    const link = poe2GemFact('Accelerated Growth', 'link')!;
    expect(skill.id).not.toBe(link.id);
    expect(poe2IconUrl('gem', skill.id!)).toBeUndefined();
    const manifest = parsePoe2IconManifest(data);
    const version = (id: string) => manifest.icons[`gem:${id}`]!.pixelSha256.slice(0, 16);
    expect(poe2IconUrl('gem', link.id!)).toBe(`/__poe2-icons/explosivegrowthsupportgem.png?v=${version(link.id!)}`);
    expect(poe2IconUrl('gem', poe2GemFact('Arc', 'main')!.id!)).toBe(`/__poe2-icons/arcskillgem.png?v=${version(poe2GemFact('Arc', 'main')!.id!)}`);
    expect(poe2IconUrl('gem', poe2GemFact('Spark', 'main')!.id!)).toBe(`/__poe2-icons/sparkskillgem.png?v=${version(poe2GemFact('Spark', 'main')!.id!)}`);
    expect(poe2IconUrl('gem', 'Accelerated Growth')).toBeUndefined();
    const knownIds = new Set(Object.values(POE2_GEM_DATA.gems).flatMap((facts) => facts.map((fact) => fact.id)));
    for (const entry of Object.values(manifest.icons).filter((entry) => entry.kind === 'gem')) {
      expect(knownIds.has(entry.name)).toBe(true);
      expect(entry.artPath).not.toMatch(/blank|generic|placeholder/i);
    }
  });

  it('versions each campaign-curse skill artwork across the five links', () => {
    const ids = ['Essence Drain', 'Contagion', 'Despair', 'Dark Effigy', 'Withering Presence']
      .map((name) => poe2GemFact(name, 'main')!.id!);
    const urls = ids.map((id) => poe2IconUrl('gem', id)!);
    expect(new Set(urls).size).toBe(5);
    for (const url of urls) expect(url).toMatch(/\?v=[0-9a-f]{16}$/);
  });

  it('uses the pinned skill_gems icon only when base-item art is missing or blank', () => {
    const baseItems = {
      'Metadata/Items/Gem/SkillGemParry': {
        item_class: 'Active Skill Gem',
        visual_identity: { dds_file: 'Art/2DItems/Gems/New/BlankGem.dds' },
      },
      'Metadata/Items/Gems/SkillGemArc': {
        item_class: 'Active Skill Gem',
        visual_identity: { dds_file: 'Art/2DItems/Gems/New/ArcSkillGem.dds' },
      },
      'Metadata/Items/Gems/SkillGemSafe': {
        item_class: 'Active Skill Gem',
        visual_identity: { dds_file: 'Art/2DItems/Gems/New/SafeGem.dds' },
      },
    };
    const skillGems = {
      'Metadata/Items/Gem/SkillGemParry': { icon_dds_file: 'Art/2DArt/SkillIcons/4k/HuntressBucklerParry.dds' },
      'Metadata/Items/Gems/SkillGemArc': { icon_dds_file: 'Art/2DArt/SkillIcons/4k/ArcSkill.dds' },
      'Metadata/Items/Gems/SkillGemSafe': { icon_dds_file: 'Art/2DArt/SkillIcons/4k/SafeIcon.dds' },
      'Metadata/Items/Gems/SkillGemUnsafe': { icon_dds_file: 'Art/2DItems/Gems/Unsafe.dds' },
      'Metadata/Items/Gems/SkillGemBlankIcon': { icon_dds_file: 'Art/2DArt/SkillIcons/4k/BlankGem.dds' },
      'Metadata/Items/Gems/SkillGemTraversal': { icon_dds_file: 'Art/2DArt/SkillIcons/../../secret.dds' },
    };
    expect(resolvePoe2GemSkillArtPath(skillGems, 'Metadata/Items/Gem/SkillGemParry'))
      .toBe('Art/2DArt/SkillIcons/4k/HuntressBucklerParry.dds');
    expect(resolvePoe2GemArtPaths(baseItems, skillGems, 'Metadata/Items/Gem/SkillGemParry'))
      .toEqual({ artPath: 'Art/2DArt/SkillIcons/4k/HuntressBucklerParry.dds', artVia: 'skill-icon' });
    expect(resolvePoe2GemArtPaths(baseItems, skillGems, 'Metadata/Items/Gems/SkillGemArc'))
      .toEqual({ artPath: 'Art/2DItems/Gems/New/ArcSkillGem.dds', artVia: 'base-item' });
    expect(resolvePoe2GemArtPaths(baseItems, skillGems, 'Metadata/Items/Gems/SkillGemSafe'))
      .toEqual({ artPath: 'Art/2DItems/Gems/New/SafeGem.dds', artVia: 'base-item' });
    expect(resolvePoe2GemSkillArtPath(skillGems, 'Metadata/Items/Gems/SkillGemUnsafe')).toBeNull();
    expect(resolvePoe2GemSkillArtPath(skillGems, 'Metadata/Items/Gems/SkillGemBlankIcon')).toBeNull();
    expect(resolvePoe2GemSkillArtPath(skillGems, 'Metadata/Items/Gems/SkillGemTraversal')).toBeNull();
    expect(resolvePoe2GemSkillArtPath(skillGems, 'Arc')).toBeNull();
  });

  it('pins the Parry skill icon through the secondary RePoE metadata', () => {
    const manifest = parsePoe2IconManifest(data);
    const parry = manifest.icons['gem:Metadata/Items/Gem/SkillGemParry'];
    expect(parry?.artVia).toBe('skill-icon');
    expect(parry?.artPath).toBe('Art/2DArt/SkillIcons/4k/HuntressBucklerParry.dds');
    expect(poe2IconUrl('gem', 'Metadata/Items/Gem/SkillGemParry')).toMatch(
      /^\/__poe2-icons\/huntressbucklerparry\.png\?v=[0-9a-f]{16}$/,
    );
  });

  it('rejects unknown gem IDs, unrelated item records and generic artwork', () => {
    const id = 'Metadata/Items/Gem/SupportGemExample';
    const support = { item_class: 'Support Skill Gem', visual_identity: { dds_file: 'Art/2DItems/Gems/Example.dds' } };
    expect(resolvePoe2GemArtPath({ [id]: support }, id)).toBe(support.visual_identity.dds_file);
    expect(resolvePoe2GemArtPath({ [id]: support }, 'Example')).toBeNull();
    expect(resolvePoe2GemArtPath({ [id]: { ...support, item_class: 'Boots' } }, id)).toBeNull();
    expect(resolvePoe2GemArtPath({ [id]: { ...support, visual_identity: { dds_file: 'Art/2DItems/Gems/New/BlankGem.dds' } } }, id)).toBeNull();
  });

});
