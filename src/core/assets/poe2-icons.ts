/** PoE 2 item artwork from the same immutable RePoE 2 pin as the item facts. */
import {
  itemIconSourceUrl,
  parsePoe1IconManifest,
  type Poe1IconManifest,
} from './poe1-icons.ts';

export const POE2_ICON_URL_PREFIX = '/__poe2-icons/';
export const POE2_ICON_CACHE_DIR = '.cache/poe2-icons';
export const POE2_ICON_COMMIT = '9f756c1867074254dee86eeb2b1c000653d588ba';
export const POE2_ICON_CDN_ROOT = `https://raw.githubusercontent.com/repoe-fork/poe2/${POE2_ICON_COMMIT}/data/`;

export function parsePoe2IconManifest(value: unknown): Poe1IconManifest {
  const manifest = parsePoe1IconManifest(value);
  if (manifest.source !== POE2_ICON_CDN_ROOT) throw new Error('PoE 2 artwork manifest source does not match the pinned RePoE export');
  return manifest;
}

/** Resolve only safe RePoE artwork paths, on the pinned public source. */
export function poe2IconSourceUrl(artPath: string): string {
  return itemIconSourceUrl(artPath, POE2_ICON_CDN_ROOT);
}

/** The pinned export references traps under TwoHandWeapons, but the PNGs in
 * that very same commit are stored under OneHandWeapons. Keep this explicit
 * and restricted to trap paths rather than guessing arbitrary file locations. */
export function normalizePoe2IconArtPath(path: string): string {
  return path.replace(/^Art\/2DItems\/Weapons\/TwoHandWeapons\/Traps\/(Trap\d+\.dds)$/, 'Art/2DItems/Weapons/OneHandWeapons/Traps/$1');
}

/** Prevent unrelated metadata records with matching display names (e.g. Heist
 * equipment named Leather Bracers) from masquerading as wearable gear. */
const EQUIPMENT_CLASSES = new Set([
  'Amulet', 'Belt', 'Body Armour', 'Boots', 'Bow', 'Buckler', 'Claw', 'CrestShield',
  'Crossbow', 'Dagger', 'Flail', 'Focus', 'Gloves', 'Helmet', 'Jewel', 'LifeFlask',
  'ManaFlask', 'Mace', 'One Hand Axe', 'One Hand Mace', 'One Hand Sword', 'Quiver',
  'Relic', 'Ring', 'Sceptre', 'Spear', 'Staff', 'Talisman', 'Targe', 'TowerShield',
  'TrapTool', 'Two Hand Axe', 'Two Hand Mace', 'Two Hand Sword', 'UtilityFlask',
  'Wand', 'Warstaff',
]);

export function filterPoe2EquipmentMetadata(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, raw]) => {
    if (raw === null || typeof raw !== 'object') return false;
    return EQUIPMENT_CLASSES.has(String((raw as { item_class?: unknown }).item_class));
  }));
}
