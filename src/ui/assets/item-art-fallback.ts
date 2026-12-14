import { baseTypes } from '../../core/data/base-types.ts';
import { poe2BaseItem, poe2UniqueItem } from '../../core/data/poe2-items.ts';
import type { GameId } from '../../core/games/types.ts';

export const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots'] as const;
export const ARMOUR_PROFILES = [
  'armour', 'evasion', 'es', 'armour-evasion', 'armour-es', 'evasion-es', 'armour-evasion-es',
] as const;
export type ArmourSlot = (typeof ARMOUR_SLOTS)[number];
export type ArmourProfile = (typeof ARMOUR_PROFILES)[number];
export type ArmourArtKey = `${ArmourSlot}-${ArmourProfile}` | `${Exclude<ArmourSlot, 'body'>}-ward`;

export const UTILITY_ART_KEYS = [
  'weapon-wand', 'weapon-sceptre', 'weapon-staff', 'weapon-bow', 'weapon-crossbow',
  'weapon-trap', 'weapon-dagger', 'weapon-claw', 'weapon-spear', 'weapon-quarterstaff',
  'weapon-sword', 'weapon-axe', 'weapon-mace', 'weapon-two-hand-sword',
  'weapon-two-hand-axe', 'weapon-two-hand-mace', 'weapon-flail', 'weapon-fishing-rod',
  'offhand-focus', 'offhand-sceptre', 'offhand-shield', 'offhand-quiver',
  'ring', 'amulet', 'belt', 'jewel', 'flask-life', 'flask-mana', 'flask-hybrid',
  'flask-utility', 'charm', 'talisman', 'relic', 'gem-active', 'gem-support', 'gem-spirit',
] as const;
export type UtilityArtKey = (typeof UTILITY_ART_KEYS)[number];
export type ItemArtKey = ArmourArtKey | UtilityArtKey;
export const ITEM_ART_KEYS: readonly ItemArtKey[] = [
  ...ARMOUR_SLOTS.flatMap((slot) => ARMOUR_PROFILES.map((profile) => `${slot}-${profile}` as ArmourArtKey)),
  'helmet-ward', 'gloves-ward', 'boots-ward',
  ...UTILITY_ART_KEYS,
];

const POE1_BASES = new Map(baseTypes.map((base) => [base.name, base]));
const ARMOUR_CLASS: Readonly<Record<string, ArmourSlot>> = {
  Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots',
};
const CLASS_KEYS: Readonly<Record<string, UtilityArtKey>> = {
  Wand: 'weapon-wand', Sceptre: 'weapon-sceptre', Staff: 'weapon-staff',
  Warstaff: 'weapon-staff', Quarterstaff: 'weapon-quarterstaff', Bow: 'weapon-bow',
  Crossbow: 'weapon-crossbow', TrapTool: 'weapon-trap', Trap: 'weapon-trap',
  Dagger: 'weapon-dagger', 'Rune Dagger': 'weapon-dagger', Claw: 'weapon-claw', Spear: 'weapon-spear',
  'One Hand Sword': 'weapon-sword', 'Thrusting One Hand Sword': 'weapon-sword',
  'One Hand Axe': 'weapon-axe', 'One Hand Mace': 'weapon-mace',
  'Two Hand Sword': 'weapon-two-hand-sword', 'Two Hand Axe': 'weapon-two-hand-axe',
  'Two Hand Mace': 'weapon-two-hand-mace', Flail: 'weapon-flail', FishingRod: 'weapon-fishing-rod',
  Shield: 'offhand-shield', Buckler: 'offhand-shield', CrestShield: 'offhand-shield',
  Targe: 'offhand-shield', TowerShield: 'offhand-shield', Focus: 'offhand-focus', Focii: 'offhand-focus',
  Quiver: 'offhand-quiver', Ring: 'ring', Amulet: 'amulet', Belt: 'belt', Jewel: 'jewel', AbyssJewel: 'jewel',
  'Life Flask': 'flask-life', LifeFlask: 'flask-life', 'Mana Flask': 'flask-mana', ManaFlask: 'flask-mana',
  'Hybrid Flask': 'flask-hybrid', HybridFlask: 'flask-hybrid', 'Utility Flask': 'flask-utility',
  UtilityFlask: 'flask-utility', Flask: 'flask-utility', Charm: 'charm', Talisman: 'talisman', Relic: 'relic',
};
const TAG_PROFILES: Readonly<Record<string, ArmourProfile>> = {
  str_armour: 'armour', dex_armour: 'evasion', int_armour: 'es', str_dex_armour: 'armour-evasion',
  str_int_armour: 'armour-es', dex_int_armour: 'evasion-es', str_dex_int_armour: 'armour-evasion-es',
};

/** Authored category placeholders are not actual bases; resolve only exact, documented categories. */
const CATEGORY_CLASSES: Readonly<Record<string, string>> = {
  Amulet: 'Amulet', Belt: 'Belt', Quiver: 'Quiver', Spear: 'Spear', Sceptre: 'Sceptre', Talisman: 'Talisman',
  'Two Handed Mace': 'Two Hand Mace', 'One Handed Mace': 'One Hand Mace', 'One Hand Sword': 'One Hand Sword',
  'Two Hand Axe': 'Two Hand Axe', Quarterstaff: 'Quarterstaff', Crossbow: 'Crossbow', 'Tower Shield': 'TowerShield',
  Bow: 'Bow', Trap: 'TrapTool', 'Stun Charm': 'Charm', 'Cold Charm': 'Charm', 'Lightning Charm': 'Charm', 'Poison Charm': 'Charm',
};
const CATEGORY_ARMOUR_PREFIX: Readonly<Record<string, ArmourProfile>> = {
  Armour: 'armour', Evasion: 'evasion', 'Energy Shield': 'es', 'Armour and Evasion': 'armour-evasion',
  'Armour and Energy Shield': 'armour-es', 'Evasion and Energy Shield': 'evasion-es',
  'Armour and Evasion and Energy Shield': 'armour-evasion-es',
};

/** These legacy guide identities are not base names; they explicitly record an archetype. */
const POE2_AUTHORED_ART: Readonly<Record<string, ItemArtKey>> = {
  'Dawn Chorus': 'offhand-sceptre', 'Glyph Song': 'weapon-wand',
  'Grasp of Tides': 'gloves-es', 'Morior Invictus': 'body-armour-evasion-es',
  'Thought Crown': 'helmet-es', "Wanderer's Stride": 'boots-es',
};

export function normalizedItemBase(base: string): string {
  return base.replace(/^(Rare|Magic)\s+/i, '');
}

export interface FallbackItem {
  slot: string;
  base: string;
  rarity?: string;
}

function poe2ArtworkFact(item: FallbackItem) {
  const base = normalizedItemBase(item.base);
  return item.rarity?.toUpperCase() === 'UNIQUE'
    ? poe2UniqueItem(base) ?? poe2BaseItem(base)
    : poe2BaseItem(base) ?? poe2UniqueItem(base);
}

/** Avoid using unrelated exact-name collisions in the official artwork manifest. */
export function officialItemArtMatchesSlot(game: GameId, item: FallbackItem): boolean {
  const base = normalizedItemBase(item.base);
  const fact1 = game === 'poe1' ? POE1_BASES.get(base) : undefined;
  const fact2 = game === 'poe2' ? poe2ArtworkFact(item) : undefined;
  const itemClass = fact1?.itemClass ?? fact2?.artClass ?? fact2?.itemClass;
  if (!itemClass) return true; // Missing artwork is naturally handled by the manifest lookup.
  const expectedArmour = ARMOUR_CLASS[item.slot];
  if (expectedArmour) return ARMOUR_CLASS[itemClass] === expectedArmour;
  if (item.slot === 'Amulet') return itemClass === 'Amulet';
  if (item.slot === 'Belt') return itemClass === 'Belt';
  if (item.slot.startsWith('Ring')) return itemClass === 'Ring';
  if (item.slot.startsWith('Charm')) return itemClass === 'Charm';
  if (item.slot.startsWith('Jewel')) return CLASS_KEYS[itemClass] === 'jewel';
  if (item.slot.startsWith('Weapon')) return Boolean(CLASS_KEYS[itemClass]?.match(/^(weapon|offhand)-/));
  return true;
}

/** Return undefined when even an archetype cannot be established; never silently show a wand/ring. */
export function itemArtFallbackKey(game: GameId, item: FallbackItem): ItemArtKey | undefined {
  const base = normalizedItemBase(item.base);
  const isOffhand = item.slot === 'Weapon 2' || item.slot === 'Weapon 2 Swap';
  // Use exact base metadata ahead of any authored category fallback.
  const poe1Fact = game === 'poe1' ? POE1_BASES.get(base) : undefined;
  const poe2Fact = game === 'poe2' ? poe2ArtworkFact(item) : undefined;
  // Warstaff is PoE2's quarterstaff family, but PoE1's melee staff still shares the staff art.
  let itemClass = poe1Fact?.itemClass ?? poe2Fact?.artClass ?? poe2Fact?.itemClass ?? undefined;
  if (game === 'poe2' && itemClass === 'Warstaff') itemClass = 'Quarterstaff';
  const slotArmour = ARMOUR_CLASS[item.slot];
  // An authored slot is sufficient for a neutral, mixed armour stand-in if
  // the source name collides with an incompatible class (e.g. Heist gear).
  if (slotArmour && itemClass && ARMOUR_CLASS[itemClass] !== slotArmour) return `${slotArmour}-armour-evasion-es`;
  if (!itemClass) itemClass = CATEGORY_CLASSES[base];
  if (itemClass === 'Sceptre' && isOffhand) return 'offhand-sceptre';
  if (itemClass && CLASS_KEYS[itemClass]) return CLASS_KEYS[itemClass];
  const armourSlot = itemClass ? ARMOUR_CLASS[itemClass] : ARMOUR_CLASS[item.slot];
  if (armourSlot) {
    if (poe1Fact?.tags.includes('ward_armour') && armourSlot !== 'body') return `${armourSlot}-ward`;
    const tagProfile = poe1Fact?.tags.map((tag) => TAG_PROFILES[tag]).find(Boolean);
    const profileName = poe2Fact?.armourProfile;
    const profile = tagProfile ?? ARMOUR_PROFILES.find((p) => p === profileName);
    if (profile) return `${armourSlot}-${profile}`;
    if (game === 'poe2' && POE2_AUTHORED_ART[base]) return POE2_AUTHORED_ART[base];
    for (const [prefix, categoryProfile] of Object.entries(CATEGORY_ARMOUR_PREFIX)) {
      if (base === `${prefix} ${item.slot}`) return `${armourSlot}-${categoryProfile}`;
    }
    // Defensive profile can be absent for a unique; the mixed armour art is a
    // deliberately neutral stand-in for that armour slot, not a stats claim.
    return `${armourSlot}-armour-evasion-es`;
  }
  if (game === 'poe2' && POE2_AUTHORED_ART[base]) return POE2_AUTHORED_ART[base];
  if (itemClass) return undefined;
  switch (item.slot) {
    case 'Belt': return 'belt';
    case 'Amulet': return 'amulet';
    case 'Ring 1':
    case 'Ring 2': return 'ring';
    default:
      if (/^Jewel(?:\s|$)/.test(item.slot)) return 'jewel';
      if (/^Charm(?:\s|$)/.test(item.slot)) return 'charm';
      return undefined;
  }
}

/** Named base metadata wins, with the authored flask slot as a safe fallback. */
export function flaskArtFallbackKey(game: GameId, name: string, slot: 'life' | 'mana' | 'utility'): ItemArtKey {
  const exact = itemArtFallbackKey(game, { slot: 'Flask', base: name });
  if (exact?.startsWith('flask-')) return exact;
  return slot === 'life' ? 'flask-life' : slot === 'mana' ? 'flask-mana' : 'flask-utility';
}

export type GemArtRole = 'skill' | 'support' | 'spirit' | 'meta';

/** Skill/support/spirit gem archetypes are shared; meta uses the original spirit exemplar. */
export function gemArtFallbackKey(role: GemArtRole | boolean): ItemArtKey {
  if (role === true || role === 'support') return 'gem-support';
  if (role === 'spirit' || role === 'meta') return 'gem-spirit';
  return 'gem-active';
}

/** The generated catalogue is shared by both games; retain existing local paths. */
export function itemArtFallbackUrl(key: ItemArtKey, baseUrl = import.meta.env.BASE_URL): string {
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${root}assets/ai/${key}.webp`;
}
