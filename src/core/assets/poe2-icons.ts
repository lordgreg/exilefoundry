/** PoE 2 item artwork from the same immutable RePoE 2 pin as the item facts. */
import {
  itemIconSourceUrl,
  parsePoe1IconManifest,
  type Poe1IconArtVia,
  type Poe1IconManifest,
} from './poe1-icons.ts';

export const POE2_ICON_URL_PREFIX = '/__poe2-icons/';
export const POE2_ICON_CACHE_DIR = '.cache/poe2-icons';
import factsPin from '../data/poe2-facts-pin.json' with { type: 'json' };
export const POE2_ICON_COMMIT = factsPin.dataCommit;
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

/** Exact BaseItemTypes ID from the guide's role-selected pinned gem fact.
 * Do not substitute similarly named skill/support gems or the game's blank
 * art sheet; the matching original fallback represents those instead. */
export function resolvePoe2GemArtPath(baseItems: unknown, itemId: string): string | null {
  if (!/^Metadata\/Items\/Gems?\//.test(itemId) || baseItems === null || typeof baseItems !== 'object') return null;
  const row = (baseItems as Record<string, unknown>)[itemId];
  if (row === null || typeof row !== 'object') return null;
  const record = row as { item_class?: string; visual_identity?: { dds_file?: unknown } };
  if (!['Active Skill Gem', 'Support Skill Gem', 'Meta Skill Gem'].includes(record.item_class ?? '')) return null;
  const path = record.visual_identity?.dds_file;
  if (typeof path !== 'string' || !path.startsWith('Art/2DItems/Gems/')) return null;
  if (/(?:^|\/)(?:Blank|Generic|Placeholder)[^/]*\.dds$/i.test(path)) return null;
  return path;
}

/** Skill/gem artwork from the pinned `skill_gems.json` `icon_dds_file` when
 * the base item has no usable gem sheet. Only approved SkillIcons paths are
 * accepted, never generic or blank sheets. */
export function resolvePoe2GemSkillArtPath(skillGems: unknown, itemId: string): string | null {
  if (!/^Metadata\/Items\/Gems?\//.test(itemId) || skillGems === null || typeof skillGems !== 'object') return null;
  const row = (skillGems as Record<string, unknown>)[itemId];
  if (row === null || typeof row !== 'object') return null;
  const icon = (row as { icon_dds_file?: unknown }).icon_dds_file;
  if (typeof icon !== 'string' || !icon.startsWith('Art/2DArt/SkillIcons/') || icon.includes('..')) return null;
  if (!/^Art\/2DArt\/SkillIcons\/[A-Za-z0-9_./ -]+\.dds$/.test(icon)) return null;
  if (/(?:^|\/)(?:Blank|Generic|Placeholder)[^/]*\.dds$/i.test(icon)) return null;
  return icon;
}

export interface ResolvedPoe2GemArt {
  readonly artPath: string;
  readonly artVia: Extract<Poe1IconArtVia, 'base-item' | 'skill-icon'>;
}

/** Prefer the gem's item sheet; fall back to its pinned skill icon when the
 * item sheet is absent, blank or generic. */
export function resolvePoe2GemArtPaths(
  baseItems: unknown,
  skillGems: unknown,
  itemId: string,
): ResolvedPoe2GemArt | null {
  const basePath = resolvePoe2GemArtPath(baseItems, itemId);
  if (basePath) return { artPath: basePath, artVia: 'base-item' };
  const skillPath = resolvePoe2GemSkillArtPath(skillGems, itemId);
  return skillPath ? { artPath: skillPath, artVia: 'skill-icon' } : null;
}
