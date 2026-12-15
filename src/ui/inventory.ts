import type { GearItem } from '../core/builds/types.ts';

/**
 * The equipment window, in the order a player reads it: weapon and offhand on
 * the sides, helmet and amulet at the top, body in the middle, rings beside it,
 * gloves/belt/boots below. The `slot` values are PoB's names; in particular a
 * shield or quiver is `Weapon 2`, never `Shield` (PoB drops a slot it does not
 * know, which is how the summoner's shield once vanished from the page). Both games use explicit Swap suffixes for the second set.
 */
export const INVENTORY_SLOTS = [
  { area: 'weapon', slot: 'Weapon 1', label: 'Main hand', tall: true },
  { area: 'helmet', slot: 'Helmet', label: 'Helmet' },
  { area: 'amulet', slot: 'Amulet', label: 'Amulet' },
  { area: 'offhand', slot: 'Weapon 2', label: 'Off hand', tall: true },
  { area: 'ring1', slot: 'Ring 1', label: 'Ring 1' },
  { area: 'body', slot: 'Body Armour', label: 'Body Armour', tall: true },
  { area: 'ring2', slot: 'Ring 2', label: 'Ring 2' },
  { area: 'gloves', slot: 'Gloves', label: 'Gloves' },
  { area: 'belt', slot: 'Belt', label: 'Belt' },
  { area: 'boots', slot: 'Boots', label: 'Boots' },
] as const;

// One shared eight-column, six-row equipment grid for both games. Each
// track is a square unit; gaps are added uniformly between tracks.
export const INVENTORY_AREAS = `
  "weapon weapon . helmet helmet . offhand offhand"
  "weapon weapon . helmet helmet . offhand offhand"
  "weapon weapon . body body amulet offhand offhand"
  "weapon weapon ring1 body body ring2 offhand offhand"
  ". gloves gloves body body boots boots ."
  ". gloves gloves belt belt boots boots ."
`;

export const INVENTORY_COLUMNS = 8;
export const INVENTORY_ROWS = 6;
export const CHARM_COUNT = 3;

export const FLASK_COUNT = 5;

/** PoB's four canonical slots; a weapon set is not a single hand. */
export function weaponSetSlots(set: 1 | 2): readonly [string, string] {
  return set === 1 ? ['Weapon 1', 'Weapon 2'] : ['Weapon 1 Swap', 'Weapon 2 Swap'];
}

export function inventoryArea(slot: string): string | undefined {
  return INVENTORY_SLOTS.find((entry) => entry.slot === slot)?.area;
}

/**
 * Key used to join an item to a slot. PoB2 writes the same slot names as PoB1
 * but callers may pass them with different casing or spacing, so matching is
 * case- and whitespace-insensitive. The rendered slot labels stay verbatim.
 */
export function normalizeSlotName(slot: string): string {
  return slot.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function splitGear(gear: GearItem[]): {
  bySlot: Map<string, GearItem>;
  jewels: GearItem[];
} {
  const bySlot = new Map<string, GearItem>();
  const jewels: GearItem[] = [];
  for (const item of gear) {
    if (item.slot.startsWith('Jewel')) jewels.push(item);
    else bySlot.set(item.slot, item);
  }
  jewels.sort((a, b) => a.slot.localeCompare(b.slot, undefined, { numeric: true }));
  return { bySlot, jewels };
}
