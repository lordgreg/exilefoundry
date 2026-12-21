import { baseTypes } from '../data/base-types.ts';
import type { GemAvailability, GemGroup, GemLink } from './types.ts';

/** One linked socket group inside a gear slot. */
export interface GemLinkGroup {
  gems: GemLink[];
}

/**
 * Split the gems authored for one gear slot into socket links.
 *
 * The guide stores a flat, main-first list per slot. A support attaches to the
 * link before it. A skill starts a new link unless the link is still waiting
 * for its triggered skill (Cast when Damage Taken, Mark On Hit, Automation or
 * Autoexertion), or the skill itself is a trigger that automates the skill
 * already in the link. Two ordinary skills in a row are therefore two separate
 * links on the same item (Clarity + Convocation on a shield).
 *
 * Without gem data the grouping cannot be inferred, so the slot stays one link
 * instead of claiming every gem is separate.
 */
export function splitGemLinks(
  group: GemGroup,
  gemInfo: Record<string, GemAvailability> | undefined,
): GemLinkGroup[] {
  if (!gemInfo && !group.gems.some((gem) => gem.linkStart)) return [{ gems: group.gems }];
  const isSupport = (gem: GemLink) => gemInfo?.[gem.name]?.support === true;
  const isTrigger = (gem: GemLink) => gemInfo?.[gem.name]?.tags?.includes('trigger') === true;
  const explicit = group.gems.some((gem) => gem.linkStart);
  const links: GemLinkGroup[] = [];
  for (const gem of group.gems) {
    const current = links[links.length - 1];
    if (!current || gem.linkStart) {
      links.push({ gems: [gem] });
      continue;
    }
    if (explicit) {
      current.gems.push(gem);
      continue;
    }
    const hasOrdinarySkill = current.gems.some(
      (entry) => !isSupport(entry) && !isTrigger(entry),
    );
    if (isSupport(gem) || !hasOrdinarySkill || isTrigger(gem)) current.gems.push(gem);
    else links.push({ gems: [gem] });
  }
  return links;
}

const BASE_BY_NAME = new Map(baseTypes.map((base) => [base.name, base]));

const SLOT_FALLBACK: Record<string, number> = {
  'Body Armour': 6,
  Helmet: 4,
  Gloves: 4,
  Boots: 4,
  Shield: 3,
  'Weapon 1': 3,
  'Weapon 2': 3,
  'Weapon 1 Swap': 3,
  'Weapon 2 Swap': 3,
  'Ring 2': 1,
};

/**
 * Maximum coloured sockets on a worn item. Body armour and two-handed weapons
 * take six, helmets/gloves/boots four, one-handed weapons and shields three;
 * Unset Rings and socketed talismans take one. The guide knows the base, not
 * the player's actual roll, so this is the cap the panel draws.
 */
export function socketLimit(slot: string, baseName?: string | null): number {
  const tags = baseName ? (BASE_BY_NAME.get(baseName)?.tags ?? []) : [];
  if (tags.includes('body_armour')) return 6;
  if (tags.includes('two_hand_weapon')) return 6;
  if (tags.includes('helmet') || tags.includes('gloves') || tags.includes('boots')) return 4;
  if (tags.includes('shield') || tags.includes('one_hand_weapon')) return 3;
  if (tags.includes('ring') || tags.includes('amulet')) return 1;
  return SLOT_FALLBACK[slot] ?? 1;
}
