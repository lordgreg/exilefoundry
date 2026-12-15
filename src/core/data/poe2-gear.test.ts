import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { poe2BaseItem, poe2UniqueItem } from './poe2-items.ts';

interface GearItem {
  slot: string;
  base: string;
  rarity?: string;
}

interface Guide {
  id: string;
  gear?: Record<string, GearItem[]>;
}

/**
 * Authored placeholder categories. These are intentionally not base types: the
 * guide names the slot and defence profile and leaves the exact rare base to
 * the player. Real base names are still validated against the pinned RePoE table.
 */
const PLACEHOLDER_BASES = new Set([
  'Amulet',
  'Belt',
  'Quiver',
  'Spear',
  'Sceptre',
  'Talisman',
  'Two Handed Mace',
  'One Handed Mace',
  'One Hand Sword',
  'Two Hand Axe',
  'Quarterstaff',
  'Crossbow',
  'Tower Shield',
  'Energy Shield Helmet',
  'Energy Shield Body Armour',
  'Energy Shield Gloves',
  'Energy Shield Boots',
  'Evasion Helmet',
  'Evasion Body Armour',
  'Evasion Gloves',
  'Evasion Boots',
  'Armour Helmet',
  'Armour and Evasion Helmet',
  'Armour and Evasion Body Armour',
  'Armour and Evasion Gloves',
  'Armour and Evasion Boots',
  'Armour and Energy Shield Helmet',
  'Armour and Energy Shield Body Armour',
  'Armour and Energy Shield Gloves',
  'Armour and Energy Shield Boots',
  'Evasion and Energy Shield Helmet',
  'Evasion and Energy Shield Body Armour',
  'Evasion and Energy Shield Gloves',
  'Evasion and Energy Shield Boots',
  'Armour Body Armour',
  'Armour Gloves',
  'Armour Boots',
  'Evasion and Energy Shield Helmet',
  'Evasion and Energy Shield Body Armour',
  'Evasion and Energy Shield Gloves',
  'Evasion and Energy Shield Boots',
]);

function guides(): Guide[] {
  const root = resolve(fileURLToPath(new URL('../../builds-poe2', import.meta.url)));
  return readdirSync(root)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => JSON.parse(readFileSync(resolve(root, name), 'utf8')) as Guide);
}

function baseName(raw: string): string {
  return raw.replace(/^(Rare|Magic)\s+/i, '');
}

describe('PoE 2 guide gear against the pinned RePoE 1.0.0.2.4 item table', () => {
  it('resolves every unique item name', () => {
    for (const guide of guides()) {
      for (const [step, items] of Object.entries(guide.gear ?? {})) {
        for (const item of items) {
          if (String(item.rarity).toUpperCase() !== 'UNIQUE') continue;
          expect(
            poe2UniqueItem(item.base),
            `${guide.id} ${step} ${item.slot}: unique "${item.base}"`,
          ).toBeDefined();
        }
      }
    }
  });

  it('resolves every real base name and allows only documented placeholders', () => {
    for (const guide of guides()) {
      for (const [step, items] of Object.entries(guide.gear ?? {})) {
        for (const item of items) {
          if (String(item.rarity).toUpperCase() === 'UNIQUE') continue;
          const base = baseName(item.base);
          const known = Boolean(poe2BaseItem(base)) || PLACEHOLDER_BASES.has(base);
          expect(
            known,
            `${guide.id} ${step} ${item.slot}: base "${item.base}"`,
          ).toBe(true);
        }
      }
    }
  });
});
