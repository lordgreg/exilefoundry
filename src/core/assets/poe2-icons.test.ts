import { describe, expect, it } from 'vitest';
import { poe2IconUrl } from '../../compiled-data/poe2-icons.ts';
import { POE2_ITEM_DATA } from '../data/poe2-items.ts';
import data from '../../generated/poe2/icons.json';
import { parseItemIconRequestPath } from './poe1-icons.ts';
import { parsePoe2IconManifest, normalizePoe2IconArtPath, POE2_ICON_CDN_ROOT, POE2_ICON_COMMIT, POE2_ICON_URL_PREFIX, poe2IconSourceUrl } from './poe2-icons.ts';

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
    expect(poe2IconUrl('base', 'Crude Bow')).toBe('/__poe2-icons/bow01.png');
    expect(poe2IconUrl('base', 'Rare Crude Bow', '/exilefoundry/')).toBe('/exilefoundry/__poe2-icons/bow01.png');
    expect(poe2IconUrl('base', 'Rare Armour Helmet')).toBeUndefined();
    expect(poe2IconUrl('base', 'not an item')).toBeUndefined();
    expect(poe2IconUrl('base', 'Leather Bracers')).toBeUndefined();
    expect(poe2IconUrl('base', 'Basket Trap')).toBe('/__poe2-icons/trap01.png');
    expect(poe2IconUrl('flask', 'Lesser Life Flask')).toBe('/__poe2-icons/flasklife01.png');
  });
});
