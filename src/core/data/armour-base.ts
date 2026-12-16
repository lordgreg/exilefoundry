import { baseTypes } from './base-types.ts';
import { poe2BaseItem } from './poe2-items.ts';
import type { GameId } from '../games/types.ts';

export type ArmourAttribute = 'str' | 'dex' | 'int';

export const ARMOUR_ATTRIBUTE_INFO: Readonly<Record<ArmourAttribute, {
  short: string;
  attribute: string;
  defence: string;
}>> = {
  str: { short: 'STR', attribute: 'Strength', defence: 'Armour' },
  dex: { short: 'DEX', attribute: 'Dexterity', defence: 'Evasion' },
  int: { short: 'INT', attribute: 'Intelligence', defence: 'Energy Shield' },
};

export interface ArmourBaseProfile {
  attributes: readonly ArmourAttribute[];
  /** Single-attribute bases say "Armour base"; mixed bases say "Hybrid base". */
  title: string;
  /** Attribute and defence names, e.g. "Strength + Dexterity · Armour + Evasion". */
  detail: string;
  /** Compact cell label, e.g. "INT" or "STR/DEX". */
  shortLabel: string;
}

const ARMOUR_SLOTS = new Set(['helmet', 'body armour', 'gloves', 'boots']);
const ARMOUR_CLASSES = new Set(['Helmet', 'Body Armour', 'Gloves', 'Boots']);
const POE1_BASES = new Map(baseTypes.map((base) => [base.name, base]));

const POE1_TAG_ATTRIBUTES: Readonly<Record<string, readonly ArmourAttribute[]>> = {
  str_dex_int_armour: ['str', 'dex', 'int'],
  str_dex_armour: ['str', 'dex'],
  str_int_armour: ['str', 'int'],
  dex_int_armour: ['dex', 'int'],
  str_armour: ['str'],
  dex_armour: ['dex'],
  int_armour: ['int'],
};

const POE2_PROFILE_ATTRIBUTES: Readonly<Record<string, ArmourAttribute>> = {
  armour: 'str',
  evasion: 'dex',
  es: 'int',
};

const POE2_PLACEHOLDER_PREFIXES: readonly (readonly [string, readonly ArmourAttribute[]])[] = [
  ['Armour and Evasion and Energy Shield', ['str', 'dex', 'int']],
  ['Armour and Evasion', ['str', 'dex']],
  ['Armour and Energy Shield', ['str', 'int']],
  ['Evasion and Energy Shield', ['dex', 'int']],
  ['Energy Shield', ['int']],
  ['Armour', ['str']],
  ['Evasion', ['dex']],
];

/** Strip authored rarity prefixes such as PoE 2's "Rare Vile Robe". */
export function stripRarityPrefix(base: string): string {
  return base.replace(/^(Rare|Magic)\s+/i, '');
}

function profileFromAttributes(attributes: readonly ArmourAttribute[]): ArmourBaseProfile | undefined {
  if (attributes.length === 0) return undefined;
  const info = attributes.map((attribute) => ARMOUR_ATTRIBUTE_INFO[attribute]);
  const hybrid = attributes.length > 1;
  return {
    attributes,
    title: hybrid ? 'Hybrid base' : `${info[0]!.defence} base`,
    detail: hybrid
      ? `${info.map((entry) => entry.attribute).join(' + ')} · ${info.map((entry) => entry.defence).join(' + ')}`
      : info[0]!.attribute,
    shortLabel: info.map((entry) => entry.short).join('/'),
  };
}

function poe1Profile(base: string): ArmourBaseProfile | undefined {
  const fact = POE1_BASES.get(base);
  if (!fact || !ARMOUR_CLASSES.has(fact.itemClass)) return undefined;
  for (const [tag, attributes] of Object.entries(POE1_TAG_ATTRIBUTES)) {
    if (fact.tags.includes(tag)) return profileFromAttributes(attributes);
  }
  // Ward bases (e.g. Runic Helm) carry tri-attribute requirements without a
  // matching *_armour tag in RePoE.
  const requirements = fact.requirements;
  if (!requirements) return undefined;
  const attributes: ArmourAttribute[] = [];
  if ((requirements.str ?? 0) > 0) attributes.push('str');
  if ((requirements.dex ?? 0) > 0) attributes.push('dex');
  if ((requirements.int ?? 0) > 0) attributes.push('int');
  return profileFromAttributes(attributes);
}

function poe2Profile(base: string): ArmourBaseProfile | undefined {
  const fact = poe2BaseItem(base);
  if (fact && !ARMOUR_CLASSES.has(fact.itemClass ?? '')) return undefined;
  const profile = fact?.armourProfile;
  if (profile) {
    const attributes = profile
      .split('-')
      .map((part) => POE2_PROFILE_ATTRIBUTES[part])
      .filter((attribute): attribute is ArmourAttribute => Boolean(attribute));
    return profileFromAttributes(attributes);
  }
  // Authored category placeholders such as "Rare Energy Shield Body Armour".
  for (const [phrase, attributes] of POE2_PLACEHOLDER_PREFIXES) {
    if (base === phrase || base.startsWith(`${phrase} `)) return profileFromAttributes(attributes);
  }
  return undefined;
}

/** Defensive base class for an armour slot item, or undefined outside armour slots. */
export function armourBaseProfile(
  game: GameId,
  slot: string,
  base: string,
): ArmourBaseProfile | undefined {
  if (!base || !ARMOUR_SLOTS.has(slot.trim().toLowerCase())) return undefined;
  const normalized = stripRarityPrefix(base);
  return game === 'poe2' ? poe2Profile(normalized) : poe1Profile(normalized);
}
