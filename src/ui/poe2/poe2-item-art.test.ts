import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  POE2_ARMOUR_PROFILES,
  POE2_ARMOUR_SLOTS,
  POE2_ART_KEYS,
  poe2ItemArtKey,
  poe2ItemArtUrl,
} from './poe2-item-art.ts';

describe('PoE 2 placeholder item art', () => {
  it('covers every armour slot and defence profile plus the utility slots', () => {
    const armourKeys = POE2_ARMOUR_SLOTS.flatMap((slot) =>
      POE2_ARMOUR_PROFILES.map((profile) => `${slot}-${profile}`));
    expect(armourKeys).toHaveLength(28);
    for (const key of armourKeys) expect(POE2_ART_KEYS).toContain(key);
    expect(POE2_ART_KEYS).toContain('weapon-wand');
    expect(POE2_ART_KEYS).toContain('offhand-focus');
    expect(POE2_ART_KEYS).toContain('ring');
  });

  it('maps guide bases by their defensive profile', () => {
    expect(poe2ItemArtKey({ slot: 'Body Armour', base: 'Tattered Robe', rarity: 'NORMAL' }))
      .toBe('body-es');
    expect(poe2ItemArtKey({ slot: 'Gloves', base: "Rope Cuffs", rarity: 'NORMAL' }))
      .toBe('gloves-armour-es');
    expect(poe2ItemArtKey({ slot: 'Boots', base: 'Frayed Shoes', rarity: 'MAGIC' }))
      .toBe('boots-evasion-es');
    expect(poe2ItemArtKey({ slot: 'Body Armour', base: 'Morior Invictus', rarity: 'UNIQUE' }))
      .toBe('body-armour-evasion-es');
  });

  it('keeps authored rares and unknown bases on a sensible slot fallback', () => {
    expect(poe2ItemArtKey({ slot: 'Weapon 2', base: 'Dawn Chorus', rarity: 'RARE' }))
      .toBe('offhand-sceptre');
    expect(poe2ItemArtKey({ slot: 'Weapon 2', base: 'Rare Shrine Sceptre', rarity: 'RARE' }))
      .toBe('offhand-sceptre');
    expect(poe2ItemArtKey({ slot: 'Body Armour', base: 'Rare Vile Robe', rarity: 'RARE' }))
      .toBe('body-es');
    expect(poe2ItemArtKey({ slot: 'Ring 1', base: 'Rare Topaz Ring', rarity: 'RARE' }))
      .toBe('ring');
  });

  it('builds a local URL under the site base path', () => {
    expect(poe2ItemArtUrl('body-es', '/')).toBe('/assets/poe2/ai/body-es.webp');
    expect(poe2ItemArtUrl('ring', '/exilefoundry/')).toBe('/exilefoundry/assets/poe2/ai/ring.webp');
  });

  it('ships a bundled WebP for every placeholder key', () => {
    const directory = fileURLToPath(new URL('../../../public/assets/poe2/ai/', import.meta.url));
    const missing = POE2_ART_KEYS.filter((key) => !existsSync(join(directory, `${key}.webp`)));
    expect(missing).toEqual([]);
  });
});
