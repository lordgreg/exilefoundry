import type {
  Archetype,
  Attribute,
  ItemSlot,
  SlotSpec,
} from '../core/archetypes/types.ts';
import { getAscendancy } from './ascendancies.ts';
import { getBuildEntry, getBuildFilterProfile } from './builds.ts';
import { getFamily } from './families.ts';
import { isValidSelection } from './index.ts';
import { ECONOMY } from '../core/data/economy.ts';
import type { BuildSelection, Family } from './types.ts';

function armourSlots(tags: string[]): Partial<Record<ItemSlot, SlotSpec>> {
  return {
    helmet: { itemClasses: ['Helmet'], tags },
    body: { itemClasses: ['Body Armour'], tags },
    gloves: { itemClasses: ['Gloves'], tags },
    boots: { itemClasses: ['Boots'], tags },
  };
}

function jewellery(
  jewelTag: string,
  belt?: SlotSpec,
): Partial<Record<ItemSlot, SlotSpec>> {
  return {
    belt: belt ?? { itemClasses: ['Belt'] },
    amulet: { itemClasses: ['Amulet'] },
    ring: { itemClasses: ['Ring'] },
    jewel: { itemClasses: ['Jewel'], tags: [jewelTag] },
    flask: { itemClasses: ['Life Flask', 'Utility Flask'] },
  };
}

function loadout(
  weapon: SlotSpec,
  offhand: SlotSpec | null,
): Partial<Record<ItemSlot, SlotSpec>> {
  const slots: Partial<Record<ItemSlot, SlotSpec>> = { weapon };
  if (offhand) slots.offhand = offhand;
  return slots;
}

function loadoutLabel(weapon: SlotSpec, offhand: SlotSpec | null): string {
  const weaponName = weapon.itemClasses.join(' / ');
  return offhand
    ? `${weaponName} and ${offhand.itemClasses.join(' / ')}`
    : `${weaponName} (no offhand)`;
}

function verifiedFor(): string {
  return ECONOMY.league.name;
}

export function resolveFamily(familyId: string): Archetype {
  const family = getFamily(familyId as Family['id']);
  return {
    id: `family-${family.id}`,
    name: family.name,
    summary: family.summary,
    ...(family.excludedBases
      ? { excludedBases: family.excludedBases }
      : {}),
    ...(family.excludedMagicBases
      ? { excludedMagicBases: family.excludedMagicBases }
      : {}),
    leveling: true,
    verifiedFor: verifiedFor(),
    familyId: family.id,
    slots: {
      ...armourSlots(family.armourTags),
      ...jewellery(family.jewelTag, family.belt),
      ...loadout(family.weapon, family.offhand),
    },
    attributes: family.attributes as Attribute[],
    keyMods: [],
    skills: [],
  };
}

export function resolveAscendancy(ascendancyId: string): Archetype {
  const ascendancy = getAscendancy(ascendancyId);
  const family = getFamily(ascendancy.defaultFamily);
  const offhand =
    ascendancy.offhand !== undefined
      ? ascendancy.offhand
      : family.offhand?.itemClasses.includes('Shield')
        ? { ...family.offhand, tags: ascendancy.shieldTags }
        : family.offhand;
  const weapon = ascendancy.weapon ?? family.weapon;
  const excludedBases = ascendancy.excludedBases ?? family.excludedBases;
  const excludedMagicBases =
    ascendancy.excludedMagicBases ?? family.excludedMagicBases;

  return {
    id: ascendancy.id,
    name: ascendancy.name,
    class: ascendancy.class,
    ascendancy: ascendancy.name,
    ...(excludedBases ? { excludedBases } : {}),
    ...(excludedMagicBases ? { excludedMagicBases } : {}),
    summary: `Default ${family.name.toLowerCase()} loadout: ${loadoutLabel(weapon, offhand)}.`,
    leveling: true,
    verifiedFor: verifiedFor(),
    familyId: family.id,
    slots: {
      ...armourSlots(ascendancy.defenceTags),
      ...jewellery(ascendancy.jewelTag, ascendancy.belt ?? family.belt),
      ...loadout(weapon, offhand),
    },
    attributes: ascendancy.attributes,
    keyMods: [],
    skills: [],
  };
}

export function resolveScratch(selection: BuildSelection): Archetype {
  const start = selection.scratchStart === 'show' ? 'show' : 'hide';
  return {
    id: 'from-scratch',
    name: 'From Scratch',
    summary:
      start === 'hide'
        ? 'Everything starts hidden; add rules to show what you want.'
        : 'Everything starts visible; add rules to hide what you do not want.',
    leveling: true,
    verifiedFor: verifiedFor(),
    slots: {},
    attributes: [],
    keyMods: [],
    skills: [],
  };
}

/**
 * A build's phase gear profile. It starts from the ascendancy's default
 * loadout and overlays the shared generated focus compiled from that phase's
 * authored Inventory; a null slot removes the default (a two-handed build has
 * no offhand). Phases without Inventory fall back to the ascendancy.
 */
export function resolveGuideBuild(
  selection: BuildSelection,
  phase: 'leveling' | 'endgame' = 'endgame',
): Archetype {
  const build = getBuildEntry(selection.buildId ?? '');
  if (!build) throw new Error(`Unknown build "${selection.buildId}"`);
  const base = resolveAscendancy(build.ascendancyId);
  const phaseProfile = getBuildFilterProfile(build.id)?.focus.phases[phase];
  const slots: Archetype['slots'] = { ...base.slots };
  if (phaseProfile) {
    for (const [slot, spec] of Object.entries(phaseProfile.slots ?? {})) {
      if (spec === null) delete slots[slot as keyof Archetype['slots']];
      else slots[slot as keyof Archetype['slots']] = spec;
    }
  }
  return {
    ...base,
    ...(phaseProfile && base.excludedBases
      ? { excludedBases: phaseProfile.excludedBases }
      : {}),
    ...(phaseProfile && base.excludedMagicBases
      ? { excludedMagicBases: phaseProfile.excludedMagicBases }
      : {}),
    slots,
    id: build.id,
    name: build.name,
    summary: build.summary,
    leveling: true,
    skills: [build.mainSkill],
  };
}

export function resolveSelection(
  selection: BuildSelection,
  phase: 'leveling' | 'endgame' = 'endgame',
): Archetype {
  if (!isValidSelection(selection)) {
    throw new Error(
      `Invalid selection: ${selection.mode}/${selection.familyId ?? selection.ascendancyId ?? selection.buildId}`,
    );
  }

  switch (selection.mode) {
    case 'scratch':
      return resolveScratch(selection);
    case 'build':
      return resolveGuideBuild(selection, phase);
    case 'family':
      return resolveFamily(selection.familyId!);
    case 'ascendancy':
      return resolveAscendancy(selection.ascendancyId!);
  }
}
