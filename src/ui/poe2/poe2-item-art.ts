/**
 * Placeholder art for PoE 2 gear.
 *
 * GGG's PoE 2 art routes are signed and cannot be bundled, so the guide uses a
 * small set of original AI-generated archetypes instead of official icons. The
 * key is the item slot plus its defensive or weapon profile; exact base names
 * intentionally map onto the same archetype so a new rare does not need a new
 * image.
 */

export const POE2_ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots'] as const;
export const POE2_ARMOUR_PROFILES = [
  'armour',
  'evasion',
  'es',
  'armour-evasion',
  'armour-es',
  'evasion-es',
  'armour-evasion-es',
] as const;

export type Poe2ArmourSlot = (typeof POE2_ARMOUR_SLOTS)[number];
export type Poe2ArmourProfile = (typeof POE2_ARMOUR_PROFILES)[number];
export type Poe2ArmourArtKey = `${Poe2ArmourSlot}-${Poe2ArmourProfile}`;

export const POE2_UTILITY_ART_KEYS = [
  'weapon-wand',
  'weapon-sceptre',
  'weapon-staff',
  'offhand-focus',
  'offhand-sceptre',
  'offhand-shield',
  'offhand-quiver',
  'ring',
  'amulet',
  'belt',
  'jewel',
] as const;

export type Poe2UtilityArtKey = (typeof POE2_UTILITY_ART_KEYS)[number];
export type Poe2ArtKey = Poe2ArmourArtKey | Poe2UtilityArtKey;

export const POE2_ART_KEYS: readonly Poe2ArtKey[] = [
  ...POE2_ARMOUR_SLOTS.flatMap((slot) =>
    POE2_ARMOUR_PROFILES.map((profile) => `${slot}-${profile}` as Poe2ArmourArtKey)),
  ...POE2_UTILITY_ART_KEYS,
];

/** Exact base names whose art profile is not obvious from the slot alone. */
const BASE_ART: Readonly<Record<string, Poe2ArtKey>> = {
  'Aged Cuffs': 'gloves-armour-es',
  'Amber Amulet': 'amulet',
  'Amethyst Ring': 'ring',
  'Antler Focus': 'offhand-focus',
  'Attuned Wand': 'weapon-wand',
  'Bone Wand': 'weapon-wand',
  'Crimson Amulet': 'amulet',
  'Crystal Focus': 'offhand-focus',
  'Feathered Robe': 'body-es',
  'Felt Cap': 'helmet-evasion',
  'Firm Bracers': 'gloves-evasion',
  'Frayed Shoes': 'boots-evasion-es',
  'Galvanic Wand': 'weapon-wand',
  "Hexer's Robe": 'body-es',
  'Iron Greaves': 'boots-armour',
  'Iron Ring': 'ring',
  'Laced Boots': 'boots-evasion',
  'Lazuli Ring': 'ring',
  'Linen Belt': 'belt',
  'Lunar Amulet': 'amulet',
  'Plate Belt': 'belt',
  'Rawhide Belt': 'belt',
  'Rawhide Boots': 'boots-evasion',
  'Rope Cuffs': 'gloves-armour-es',
  'Ruby Ring': 'ring',
  'Sapphire Ring': 'ring',
  'Shabby Hood': 'helmet-evasion',
  'Siphoning Wand': 'weapon-wand',
  'Tattered Robe': 'body-es',
  'Topaz Ring': 'ring',
  'Torn Gloves': 'gloves-es',
  'Twig Focus': 'offhand-focus',
  'Wicker Tiara': 'helmet-es',
  'Wide Belt': 'belt',
  'Woven Focus': 'offhand-focus',
  // Authored rares and uniques whose base name hides its slot or defence.
  'Dawn Chorus': 'offhand-sceptre',
  'Dream Fragments': 'ring',
  'Glyph Song': 'weapon-wand',
  'Grasp of Tides': 'gloves-es',
  'Morior Invictus': 'body-armour-evasion-es',
  'Spirit Nexus': 'amulet',
  'Storm Loop': 'ring',
  'Thought Crown': 'helmet-es',
  'Thread of Tides': 'belt',
  "Wanderer's Stride": 'boots-es',
};

function withoutRarePrefix(base: string): string {
  return base.startsWith('Rare ') ? base.slice('Rare '.length) : base;
}

/** The generated art archetype for one inventory item. */
export function poe2ItemArtKey(item: {
  slot: string;
  base: string;
  rarity?: string;
}): Poe2ArtKey {
  const base = withoutRarePrefix(item.base);
  const exact = BASE_ART[base];
  if (exact) return exact;

  switch (item.slot) {
    case 'Helmet':
      return 'helmet-es';
    case 'Body Armour':
      return 'body-es';
    case 'Gloves':
      return 'gloves-es';
    case 'Boots':
      return 'boots-es';
    case 'Belt':
      return 'belt';
    case 'Amulet':
      return 'amulet';
    case 'Ring 1':
    case 'Ring 2':
      return 'ring';
    case 'Weapon 1':
      return 'weapon-wand';
    case 'Weapon 2':
      return base.includes('Focus') ? 'offhand-focus' : 'offhand-sceptre';
    default:
      return item.slot.startsWith('Jewel') ? 'jewel' : 'ring';
  }
}

/** Local URL of the generated placeholder, bundled from `public/`. */
export function poe2ItemArtUrl(
  key: Poe2ArtKey,
  baseUrl = import.meta.env.BASE_URL,
): string {
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${root}assets/poe2/ai/${key}.webp`;
}
