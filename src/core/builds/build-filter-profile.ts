/**
 * Shared build-filter profile derivation for both games.
 *
 * Every build filter starts from an authored guide: its per-step gear snapshot
 * feeds a slot-based focus for each filter phase. The game-specific filter
 * engines still emit their own rules; this module only unifies how a guide's
 * gear becomes that slot focus, so PoE 1 and PoE 2 generated profiles have one
 * schema and one derivation.
 */
import type { ItemSlot, SlotSpec } from '../archetypes/types.ts';
import { STEP_ROOTS, type StepRootId } from './steps.ts';

export const BUILD_FILTER_SLOT_ORDER: readonly ItemSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'body',
  'gloves',
  'boots',
  'belt',
  'amulet',
  'ring',
  'quiver',
  'jewel',
  'flask',
];

const BASED_SLOTS = new Set<ItemSlot>([
  'weapon',
  'offhand',
  'helmet',
  'body',
  'gloves',
  'boots',
]);

const EQUIPMENT_SLOTS = new Set<ItemSlot>([
  'weapon',
  'offhand',
  'helmet',
  'body',
  'gloves',
  'boots',
]);

const ARMOUR_SLOTS = new Set<ItemSlot>(['helmet', 'body', 'gloves', 'boots']);

const DEFENCE_TAGS = new Set([
  'int_armour',
  'str_armour',
  'dex_armour',
  'str_int_armour',
  'str_dex_armour',
  'dex_int_armour',
]);

const JEWEL_TAGS = new Set(['strjewel', 'dexjewel', 'intjewel']);

const GEAR_SLOT_TO_ITEM_SLOT: Readonly<Record<string, ItemSlot>> = {
  'Weapon 1': 'weapon',
  'Weapon 1 Swap': 'weapon',
  'Weapon 2': 'offhand',
  'Weapon 2 Swap': 'offhand',
  Helmet: 'helmet',
  'Body Armour': 'body',
  Gloves: 'gloves',
  Boots: 'boots',
  Belt: 'belt',
  Amulet: 'amulet',
  'Ring 1': 'ring',
  'Ring 2': 'ring',
};

export function itemSlotForGearSlot(slot: string): ItemSlot | undefined {
  if (slot.startsWith('Jewel ')) return 'jewel';
  return GEAR_SLOT_TO_ITEM_SLOT[slot];
}

export interface BuildFilterFallbackGroup {
  itemClasses: string[];
  tags?: string[];
}

export interface BuildFilterPhaseProfile {
  /** Slot focus keyed by the shared filter slot vocabulary. */
  slots: Partial<Record<ItemSlot, SlotSpec | null>>;
  /** Game-specific placeholder fallback groups; always empty for PoE 1. */
  fallbackGroups: BuildFilterFallbackGroup[];
  excludedBases: string[];
  excludedMagicBases: string[];
  excludedClasses: string[];
}

export interface BuildFilterFocusProfile {
  phases: Partial<Record<string, BuildFilterPhaseProfile | null>>;
}

export interface BuildFilterBuildProfile {
  id: string;
  name: string;
  className: string;
  ascendancy: string;
  mainSkill: string;
  summary: string;
  familyId: string;
  focus: BuildFilterFocusProfile;
}

export interface BuildFilterProfileFile {
  schemaVersion: 1;
  game: 'poe1' | 'poe2';
  league?: { id: string; name: string };
  builds: BuildFilterBuildProfile[];
}

export interface BuildFilterGearItem {
  slot: string;
  base: string;
  rarity?: string;
  /** Widen the filter for this slot to every base of the item's class. */
  filterClassWide?: boolean;
}

export interface BuildFilterGuide {
  id: string;
  steps?: Partial<Record<StepRootId, { sub?: readonly { id: string }[] }>>;
  gear?: Readonly<Record<string, readonly BuildFilterGearItem[] | undefined>>;
}

export type BuildFilterResolvedItem =
  | {
      kind: 'base';
      name: string;
      itemClass: string;
      tags?: readonly string[];
      /** False when the item class is not equipment (jewellery or flask). */
      equipment?: boolean;
    }
  | {
      kind: 'placeholder';
      itemClass: string;
      tags?: readonly string[];
    }
  | { kind: 'skip' };

export interface BuildFilterAdapter {
  /** Which filter phase each guide root contributes to. */
  phaseByRoot: Readonly<Record<StepRootId, string>>;
  /** Stable emitted phase order for this game. */
  phaseOrder: readonly string[];
  /** PoE 2 falls back to the family when a phase has no equipment. */
  phaseRequiresEquipment: boolean;
  /** Which gear bases defeat a baseline base exclusion. */
  exclusionScope: 'inventory' | 'equipment';
  /** Resolve one authored item against the game's base and placeholder data. */
  resolveItem(item: BuildFilterGearItem, where: string): BuildFilterResolvedItem;
  /** The game filter class name for a base item class. */
  filterClassFor(itemClass: string): string;
  /** The filter class of a baseline-excluded base name, when known. */
  filterClassForBaseName?(name: string): string | undefined;
}

export interface BuildFilterBaseline {
  excludedBases?: readonly string[];
  excludedMagicBases?: readonly string[];
  excludedClasses?: readonly string[];
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

function uniqueInOrder(values: Iterable<string>): string[] {
  return [...new Set(values)];
}

function tagsForSlot(slot: ItemSlot, baseTags: readonly string[]): Set<string> {
  const tags = new Set<string>();
  if (ARMOUR_SLOTS.has(slot) || slot === 'offhand') {
    for (const tag of baseTags) {
      if (DEFENCE_TAGS.has(tag)) tags.add(tag);
    }
  } else if (slot === 'jewel') {
    for (const tag of baseTags) {
      if (tag === 'abyss_jewel') continue;
      if (tag.startsWith('abyss_jewel_') || JEWEL_TAGS.has(tag)) tags.add(tag);
    }
  }
  return tags;
}

interface SlotCollector {
  classes: Set<string>;
  tags: Set<string>;
  bases: Set<string>;
}

function collectPhaseGear(
  guide: BuildFilterGuide,
  adapter: BuildFilterAdapter,
): Map<string, BuildFilterGearItem[]> {
  const phases = new Map<string, BuildFilterGearItem[]>();
  for (const phase of adapter.phaseOrder) phases.set(phase, []);
  let current: readonly BuildFilterGearItem[] = [];
  for (const root of STEP_ROOTS) {
    const phase = adapter.phaseByRoot[root];
    const target = phases.get(phase);
    if (!target) continue;
    for (const step of guide.steps?.[root]?.sub ?? []) {
      const authored = guide.gear?.[step.id];
      if (Array.isArray(authored)) current = authored;
      target.push(...current);
    }
  }
  return phases;
}

/**
 * Derive the per-phase slot focus for one guide. Both games share the carry-
 * forward gear snapshots, phase mapping, slot vocabulary and exclusion rules;
 * the adapter supplies their base facts, class names and placeholders.
 */
export function deriveBuildFilterFocus(
  guide: BuildFilterGuide,
  adapter: BuildFilterAdapter,
  baseline: BuildFilterBaseline = {},
): BuildFilterFocusProfile {
  const gearByPhase = collectPhaseGear(guide, adapter);
  const phases: Partial<Record<string, BuildFilterPhaseProfile | null>> = {};
  for (const phase of adapter.phaseOrder) {
    const gear = gearByPhase.get(phase) ?? [];
    const bySlot = new Map<ItemSlot, SlotCollector>();
    const collector = (slot: ItemSlot): SlotCollector => {
      let entry = bySlot.get(slot);
      if (!entry) {
        entry = { classes: new Set(), tags: new Set(), bases: new Set() };
        bySlot.set(slot, entry);
      }
      return entry;
    };
    const inventoryBases = new Set<string>();
    const fallbackGroups = new Map<string, BuildFilterFallbackGroup>();
    const classWideClasses = new Set<string>();
    let hasEquipment = false;

    for (const item of gear) {
      const where = `${guide.id} ${item.slot} ${item.base}`;
      const resolved = adapter.resolveItem(item, where);
      if (resolved.kind === 'skip') continue;
      if (resolved.kind === 'base') {
        inventoryBases.add(resolved.name);
        const slot = itemSlotForGearSlot(item.slot);
        if (!slot) continue;
        const data = collector(slot);
        data.classes.add(resolved.itemClass);
        for (const tag of tagsForSlot(slot, resolved.tags ?? [])) data.tags.add(tag);
        if (BASED_SLOTS.has(slot)) data.bases.add(resolved.name);
        if (EQUIPMENT_SLOTS.has(slot) && resolved.equipment !== false) {
          hasEquipment = true;
        }
        if (item.filterClassWide) {
          const group: BuildFilterFallbackGroup = {
            itemClasses: [resolved.itemClass],
          };
          const key = JSON.stringify(group);
          if (!fallbackGroups.has(key)) fallbackGroups.set(key, group);
          classWideClasses.add(adapter.filterClassFor(resolved.itemClass));
        }
        continue;
      }
      hasEquipment = true;
      const slot = itemSlotForGearSlot(item.slot);
      if (!slot) continue;
      const data = collector(slot);
      data.classes.add(resolved.itemClass);
      classWideClasses.add(adapter.filterClassFor(resolved.itemClass));
      if (ARMOUR_SLOTS.has(slot)) {
        for (const tag of resolved.tags ?? []) data.tags.add(tag);
      }
      const group: BuildFilterFallbackGroup = {
        itemClasses: [resolved.itemClass],
        ...(resolved.tags?.length ? { tags: uniqueSorted(resolved.tags) } : {}),
      };
      const key = JSON.stringify(group);
      if (!fallbackGroups.has(key)) fallbackGroups.set(key, group);
    }

    if (adapter.phaseRequiresEquipment ? !hasEquipment : gear.length === 0) {
      phases[phase] = null;
      continue;
    }

    const slots: Partial<Record<ItemSlot, SlotSpec | null>> = {};
    for (const slot of BUILD_FILTER_SLOT_ORDER) {
      const data = bySlot.get(slot);
      if (!data || data.classes.size === 0) {
        if (slot === 'offhand') slots.offhand = null;
        continue;
      }
      const itemClasses = uniqueSorted(data.classes);
      const tags = uniqueSorted(data.tags);
      const bases = uniqueSorted(data.bases);
      slots[slot] = {
        itemClasses,
        ...(tags.length > 0 ? { tags } : {}),
        ...(BASED_SLOTS.has(slot) && bases.length > 0 ? { bases } : {}),
      };
    }

    const selectedEquipmentBases = new Set<string>();
    for (const slot of BASED_SLOTS) {
      for (const base of bySlot.get(slot)?.bases ?? []) selectedEquipmentBases.add(base);
    }
    const selectedForExclusions = adapter.exclusionScope === 'inventory'
      ? inventoryBases
      : selectedEquipmentBases;
    const usedClasses = new Set<string>();
    for (const slot of EQUIPMENT_SLOTS) {
      for (const itemClass of bySlot.get(slot)?.classes ?? []) {
        usedClasses.add(adapter.filterClassFor(itemClass));
      }
    }

    const excluded = (names: readonly string[] | undefined) =>
      uniqueInOrder(
        (names ?? []).filter((name) => {
          if (selectedForExclusions.has(name)) return false;
          const filterClass = adapter.filterClassForBaseName?.(name);
          return !(filterClass && classWideClasses.has(filterClass));
        }),
      );
    phases[phase] = {
      slots,
      fallbackGroups: [...fallbackGroups.values()].sort((a, b) =>
        JSON.stringify(a).localeCompare(JSON.stringify(b))),
      excludedBases: excluded(baseline.excludedBases),
      excludedMagicBases: excluded(baseline.excludedMagicBases),
      excludedClasses: uniqueInOrder(
        (baseline.excludedClasses ?? []).filter((name) => !usedClasses.has(name)),
      ),
    };
  }
  return { phases };
}

/**
 * Canonical RePoE item classes -> the plural Class values PoE 2 filters use.
 * Shared by the profile generator and the browser runtime adapter.
 */
export const POE2_FILTER_CLASS_BY_ITEM_CLASS: Readonly<Record<string, string>> = {
  Bow: 'Bows',
  Quiver: 'Quivers',
  Sceptre: 'Sceptres',
  Wand: 'Wands',
  'Two Hand Mace': 'Two Hand Maces',
  'One Hand Mace': 'One Hand Maces',
  'One Hand Sword': 'One Hand Swords',
  'Two Hand Sword': 'Two Hand Swords',
  'One Hand Axe': 'One Hand Axes',
  'Two Hand Axe': 'Two Hand Axes',
  Spear: 'Spears',
  Quarterstaff: 'Quarterstaves',
  Warstaff: 'Quarterstaves',
  Staff: 'Staves',
  Dagger: 'Daggers',
  Claw: 'Claws',
  Flail: 'Flails',
  Crossbow: 'Crossbows',
  Buckler: 'Bucklers',
  CrestShield: 'Crest Shields',
  TowerShield: 'Tower Shields',
  Targe: 'Targes',
  Focus: 'Foci',
  TrapTool: 'Traps',
  Talisman: 'Talismans',
  Helmet: 'Helmets',
  'Body Armour': 'Body Armours',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Amulet: 'Amulets',
  Belt: 'Belts',
  Ring: 'Rings',
  Jewel: 'Jewels',
  LifeFlask: 'Life Flasks',
  ManaFlask: 'Mana Flasks',
  UtilityFlask: 'Utility Flasks',
};

export function poe2FilterClass(itemClass: string): string {
  const mapped = POE2_FILTER_CLASS_BY_ITEM_CLASS[itemClass];
  if (!mapped) throw new Error(`Unknown PoE 2 item class "${itemClass}"`);
  return mapped;
}
