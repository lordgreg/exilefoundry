import catalogue from '../../../generated/poe2/presets.json';
import economy from '../../../generated/poe2/economy.json';
import type { ItemSlot } from '../../archetypes/types.ts';
import {
  poe2FilterClass,
  type BuildFilterFallbackGroup,
  type BuildFilterFocusProfile,
  type BuildFilterPhaseProfile,
} from '../../builds/build-filter-profile.ts';
import {
  isPoe2DefenceTag,
  poe2DefenceConditions,
} from './defence.ts';
import type { Poe2Condition, Poe2Filter, Poe2Rule, Poe2StyleAction, Poe2Theme } from './types.ts';
import type { RuleSection } from '../types.ts';
import { DEFAULT_THEME, themeColors, type ThemeColorRole } from '../themes.ts';
import { poe2BaseItem, poe2BaseItemNames } from '../../data/poe2-items.ts';

const POE2_NAMES = new Set(poe2BaseItemNames());
const ESSENCE_BASES = [...POE2_NAMES]
  .filter((name) =>
    /^(?:(?:Lesser|Greater|Perfect) )?Essence of /.test(name) ||
    name === 'Coalesced Essence',
  )
  .sort();
const LOW_SHARDS = [
  'Alchemy Shard',
  'Alteration Shard',
  "Artificer's Shard",
  'Binding Shard',
  'Chance Shard',
  'Chaos Shard',
  "Engineer's Shard",
  'Regal Shard',
  'Transmutation Shard',
].filter((name) => POE2_NAMES.has(name));
const LOW_CURRENCY_BASES = [...LOW_SHARDS, 'Scroll of Wisdom'];
const OMEN_BASES = [...POE2_NAMES]
  .filter((name) => poe2BaseItem(name)?.itemClass === 'Omen')
  .sort();
const ABYSS_DESECRATION_BASE = /^(?:Gnawed|Preserved|Ancient) (?:Collarbone|Cranium|Jawbone|Rib|Vertebrae)$/;
const LEAGUE_BASES = [...POE2_NAMES]
  .filter((name) =>
    [
      'Breach Splinter',
      'Ritual Splinter',
      'Ritual Vessel',
      'Ritual Tablet',
      'Breach Tablet',
      'Delirium Tablet',
      'Viscera Cauldron',
      'Visceral Reliquary Key',
      "Breachlord's Amalgam",
      "Breachlord's Rift",
      'Breachlord Sac',
    ].includes(name) ||
    name.endsWith('Breachstone'),
  )
  .sort();

type PresetPhase = 'campaign' | 'maps' | 'endgame';
type PresetStrictness = 'soft' | 'strict' | 'uber';

export type Poe2PresetProfile =
  | { mode: 'from-scratch' }
  | { mode: 'family'; familyId: string }
  | { mode: 'ascendancy'; ascendancyId: string; familyId?: string }
  | { mode: 'build'; buildId: string };

export type Poe2PresetSelection = Poe2PresetProfile & {
  phase: PresetPhase;
  strictness: PresetStrictness;
  league?: 'current' | 'standard';
  theme?: Poe2Theme;
};

export interface Poe2BuildFilterFocus {
  id: string;
  /** The family the build belongs to; supplies fallback and exclusions. */
  familyId?: string;
  /** Shared generated build profile; a null phase falls back to the family. */
  focus?: BuildFilterFocusProfile;
}

interface GearFocus {
  weaponClasses: readonly string[];
  offhandClasses: readonly string[];
  armourClasses: readonly string[];
  armourTags: readonly string[];
  shieldTags: readonly string[];
  /** Bases hidden at normal, magic and rare rarity; uniques stay visible. */
  excludedBases: readonly string[];
  /** Bases hidden at normal and magic rarity, kept at rare (PoE 1 parity). */
  excludedMagicBases: readonly string[];
  /** Classes hidden at normal, magic and rare; unique drops stay visible. */
  excludedClasses: readonly string[];
  /** Build Inventory base allowlist; absent for family and ascendancy presets. */
  baseSelection?: {
    weaponBases: readonly string[];
    offhandBases: readonly string[];
    armourBases: readonly string[];
    fallbackGroups: readonly BuildFilterFallbackGroup[];
  };
}

const ARMOUR_ITEM_SLOTS: readonly ItemSlot[] = ['helmet', 'body', 'gloves', 'boots'];

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

/** Adapt one shared slot-based phase profile to the PoE 2 rule engine. */
function gearFocusFromSharedPhase(phaseFocus: BuildFilterPhaseProfile): GearFocus {
  const slots = phaseFocus.slots ?? {};
  const classesFor = (itemSlots: readonly ItemSlot[]) =>
    uniqueSorted(
      itemSlots.flatMap((slot) =>
        (slots[slot]?.itemClasses ?? []).map(poe2FilterClass),
      ),
    );
  const basesFor = (itemSlots: readonly ItemSlot[]) =>
    uniqueSorted(itemSlots.flatMap((slot) => slots[slot]?.bases ?? []));
  const tagsFor = (itemSlots: readonly ItemSlot[]) =>
    uniqueSorted(itemSlots.flatMap((slot) => slots[slot]?.tags ?? []));
  const weaponBases = basesFor(['weapon']);
  const offhandBases = basesFor(['offhand']);
  const armourBases = basesFor(ARMOUR_ITEM_SLOTS);
  const fallbackGroups = phaseFocus.fallbackGroups
    .map((group) => ({
      itemClasses: uniqueSorted(group.itemClasses.map(poe2FilterClass)),
      ...(group.tags?.length ? { tags: uniqueSorted(group.tags) } : {}),
    }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const hasBaseSelection =
    weaponBases.length > 0 ||
    offhandBases.length > 0 ||
    armourBases.length > 0 ||
    fallbackGroups.length > 0;
  return {
    weaponClasses: classesFor(['weapon']),
    offhandClasses: classesFor(['offhand']),
    armourClasses: classesFor(ARMOUR_ITEM_SLOTS),
    armourTags: tagsFor(ARMOUR_ITEM_SLOTS),
    shieldTags: tagsFor(['offhand']),
    excludedBases: [...phaseFocus.excludedBases],
    excludedMagicBases: [...phaseFocus.excludedMagicBases],
    excludedClasses: [...phaseFocus.excludedClasses],
    ...(hasBaseSelection
      ? {
          baseSelection: {
            weaponBases,
            offhandBases,
            armourBases,
            fallbackGroups,
          },
        }
      : {}),
  };
}

function familyFocus(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): GearFocus {
  const empty: GearFocus = {
    weaponClasses: [],
    offhandClasses: [],
    armourClasses: [],
    armourTags: [],
    shieldTags: [],
    excludedBases: [],
    excludedMagicBases: [],
    excludedClasses: [],
  };
  if (selection.mode === 'from-scratch') return empty;
  if (selection.mode === 'build') {
    if (!buildFocus || buildFocus.id !== selection.buildId) {
      throw new Error(`Unknown PoE 2 build filter profile: ${selection.buildId}`);
    }
    const family = buildFocus.familyId
      ? catalogue.families.find(({ id }) => id === buildFocus.familyId)
      : undefined;
    const phaseFocus = buildFocus.focus?.phases?.[selection.phase];
    if (phaseFocus) return gearFocusFromSharedPhase(phaseFocus);
    return {
      ...empty,
      weaponClasses: family?.gearFocus.weaponClasses ?? [],
      offhandClasses: family?.gearFocus.offhandClasses ?? [],
      armourClasses: [...ARMOUR_CLASSES],
      armourTags: family?.armourTags ?? [],
      shieldTags: family?.shieldTags ?? [],
      excludedBases: family?.excludedBases ?? [],
      excludedMagicBases: family?.excludedMagicBases ?? [],
      excludedClasses: family?.excludedClasses ?? [],
    };
  }
  let familyId = selection.familyId;
  if (selection.mode === 'ascendancy') {
    const profile = catalogue.ascendancies.find(({ id }) => id === selection.ascendancyId);
    if (!profile) throw new Error(`Unknown PoE 2 ascendancy: ${selection.ascendancyId}`);
    familyId ??= profile.defaultFamily;
  } else if (selection.mode !== 'family') {
    throw new Error('Unknown PoE 2 preset mode');
  }
  const family = catalogue.families.find(({ id }) => id === familyId);
  if (!family) throw new Error(`Unknown PoE 2 preset family: ${familyId}`);
  return {
    weaponClasses: family.gearFocus.weaponClasses,
    offhandClasses: family.gearFocus.offhandClasses ?? [],
    armourClasses: [...ARMOUR_CLASSES],
    armourTags: family.armourTags ?? [],
    shieldTags: family.shieldTags ?? [],
    excludedBases: family.excludedBases,
    excludedMagicBases: family.excludedMagicBases,
    excludedClasses: family.excludedClasses,
  };
}

/**
 * Shared alert/icon palette. Every value mirrors the corresponding PoE 1
 * legend row, so both simulators can show one legend and the emitted filter
 * uses the same documented ranges (alert ids 1-16, volume 0-300, icon sizes
 * 0-2, known colours and shapes).
 */
function mediaFor(priority: string): Poe2StyleAction[] {
  switch (priority) {
    case 'gold':
      return [];
    case 'currency-tier-1':
      return [
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'MinimapIcon', values: [2, 'Yellow', 'Star'] },
      ];
    case 'mirror-orb':
      return [
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'PlayEffect', values: ['Pink'] },
        { action: 'MinimapIcon', values: [2, 'Pink', 'Star'] },
      ];
    case 'hinekora-lock':
      return [
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'PlayEffect', values: ['Purple'] },
        { action: 'MinimapIcon', values: [2, 'Purple', 'Star'] },
      ];
    case 'fracturing-orb':
      return [
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'PlayEffect', values: ['Red'] },
        { action: 'MinimapIcon', values: [2, 'Orange', 'Star'] },
      ];
    case 'divine-orb':
      return [
        { action: 'PlayAlertSound', values: [6, 300] },
        { action: 'PlayEffect', values: ['Yellow'] },
        { action: 'MinimapIcon', values: [2, 'Yellow', 'Star'] },
      ];
    case 'exalted-orb':
      return [
        { action: 'PlayAlertSound', values: [7, 300] },
        { action: 'MinimapIcon', values: [2, 'Yellow', 'Star'] },
      ];
    case 'chaos-orb':
      return [
        { action: 'PlayAlertSound', values: [8, 220] },
        { action: 'PlayEffect', values: ['Orange'] },
        { action: 'MinimapIcon', values: [2, 'Orange', 'Diamond'] },
      ];
    case 'vaal-orb':
      return [
        { action: 'PlayAlertSound', values: [5, 200] },
        { action: 'MinimapIcon', values: [1, 'Red', 'Diamond'] },
      ];
    case 'essence':
      return [
        { action: 'PlayAlertSound', values: [4, 180] },
        { action: 'MinimapIcon', values: [1, 'Purple', 'Hexagon'] },
      ];
    case 'league':
      return [
        { action: 'PlayAlertSound', values: [4, 180] },
        { action: 'MinimapIcon', values: [1, 'Orange', 'Moon'] },
      ];
    case 'currency-tier-2':
      return [
        { action: 'PlayAlertSound', values: [5, 220] },
        { action: 'MinimapIcon', values: [1, 'Yellow', 'Diamond'] },
      ];
    case 'currency-tier-3':
      return [];
    case 'skill-gem-materials':
      return [{ action: 'PlayAlertSound', values: [8, 180] }];
    case 'gem-top':
      return [
        { action: 'PlayAlertSound', values: [8, 220] },
        { action: 'PlayEffect', values: ['Cyan'] },
        { action: 'MinimapIcon', values: [2, 'Cyan', 'Star'] },
      ];
    case 'gem-high':
      return [
        { action: 'PlayAlertSound', values: [8, 220] },
        { action: 'MinimapIcon', values: [2, 'Cyan', 'Star'] },
      ];
    case 'gem-quiet':
      return [];
    case 'gear-weapon':
      return [
        { action: 'PlayAlertSound', values: [1, 300] },
        { action: 'MinimapIcon', values: [1, 'Yellow', 'Kite'] },
      ];
    case 'gear-focus':
    case 'gear-armour':
    case 'gear-rare':
      return [
        { action: 'PlayAlertSound', values: [2, 220] },
        { action: 'MinimapIcon', values: [1, 'Yellow', 'Square'] },
      ];
    case 'gear-accessory':
      return [
        { action: 'PlayAlertSound', values: [3, 150] },
        { action: 'MinimapIcon', values: [1, 'Yellow', 'Circle'] },
      ];
    case 'gear-flask':
      return [
        { action: 'PlayAlertSound', values: [3, 150] },
        { action: 'MinimapIcon', values: [1, 'Blue', 'Triangle'] },
      ];
    case 'gear-magic-flask':
      return [{ action: 'MinimapIcon', values: [1, 'Blue', 'Triangle'] }];
    case 'gear-unique-flask':
      return [
        { action: 'PlayAlertSound', values: [4, 200] },
        { action: 'MinimapIcon', values: [2, 'Orange', 'Triangle'] },
      ];
    case 'gear-unique':
      return [
        { action: 'PlayAlertSound', values: [4, 200] },
        { action: 'MinimapIcon', values: [1, 'Orange', 'Star'] },
      ];
    case 'gear-sockets':
      return [
        { action: 'PlayAlertSound', values: [2, 220] },
        { action: 'MinimapIcon', values: [2, 'Green', 'Star'] },
      ];
    case 'gear-magic':
      return [];
    case 'waystones-white':
      return [{ action: 'MinimapIcon', values: [1, 'White', 'Moon'] }];
    case 'waystones-white-small':
      return [{ action: 'MinimapIcon', values: [1, 'White', 'Moon'] }];
    case 'waystones-yellow':
      return [{ action: 'MinimapIcon', values: [1, 'Yellow', 'Moon'] }];
    case 'waystones-red':
      return [{ action: 'MinimapIcon', values: [1, 'Red', 'Moon'] }];
    case 'waystones-t16':
      return [{ action: 'MinimapIcon', values: [2, 'Red', 'Star'] }];
    case 'waystones-t16-rare':
      return [
        { action: 'PlayEffect', values: ['Red'] },
        { action: 'MinimapIcon', values: [2, 'Red', 'Star'] },
      ];
    case 'waystones':
      return [{ action: 'MinimapIcon', values: [1, 'White', 'Moon'] }];
    case 'waystones-small':
      return [{ action: 'MinimapIcon', values: [1, 'White', 'Moon'] }];
    case 'waystone-high':
      return [
        { action: 'PlayEffect', values: ['Red'] },
        { action: 'MinimapIcon', values: [2, 'Red', 'Star'] },
      ];
    case 'quest-items':
      return [
        { action: 'PlayAlertSound', values: [1, 300] },
        { action: 'MinimapIcon', values: [1, 'Green', 'Pentagon'] },
      ];
    case 'socketables':
      return [{ action: 'MinimapIcon', values: [1, 'Yellow', 'Moon'] }];
    case 'abyss-currency-gnawed':
    case 'abyss-currency-preserved':
      return [{ action: 'MinimapIcon', values: [1, 'Green', 'Circle'] }];
    case 'abyss-currency-ancient':
      return [
        { action: 'PlayEffect', values: ['Green'] },
        { action: 'MinimapIcon', values: [1, 'Green', 'Star'] },
      ];
    default:
      return [];
  }
}

function stylesFor(priority: string, selection: Poe2PresetSelection): Poe2StyleAction[] {
  const role: ThemeColorRole =
    priority === 'gold' ? 'gold'
      : priority === 'mirror-orb' ? 'chase'
        : priority === 'hinekora-lock' ? 'signature-purple'
          : priority === 'fracturing-orb' ? 'signature-ember'
            : priority === 'divine-orb' ? 'divine'
              : priority === 'exalted-orb' ? 'exalted'
                : priority === 'chaos-orb' ? 'chaos'
                  : priority === 'vaal-orb' ? 'vaal'
                    : priority === 'essence' ? 'essence'
                      : priority === 'league' ? 'league'
                        : priority === 'abyss-currency-gnawed' || priority === 'abyss-currency-preserved' ||
          priority === 'abyss-currency-ancient' ? 'abyss'
        : priority === 'known-currency-bases' || priority === 'currency-tier-1'
        ? 'valuable-currency'
        : priority === 'currency-stack-class' || priority === 'currency-tier-2' ||
            priority === 'currency-tier-3' || priority === 'low-currency' ? 'currency'
          : priority === 'skill-gem-materials' || priority === 'gem-high' ||
              priority === 'gem-top' || priority === 'gem-quiet' ? 'gem'
            : priority === 'socketables' ? 'fragment'
              : priority === 'waystones-white' || priority === 'waystones-white-small'
                ? 'map-white'
                : priority === 'waystones-yellow' ? 'map-yellow'
                  : priority === 'waystones-red' ? 'map-red'
                    : priority === 'waystones-t16' || priority === 'waystones-t16-rare'
                      ? 'map-t16'
                      : priority === 'waystones' || priority === 'waystone-high' ||
                          priority === 'waystones-small' ? 'map'
                : priority === 'quest-items' ? 'quest'
                  : priority === 'gear-focus' || priority === 'gear-rare' ||
                      priority === 'gear-weapon' || priority === 'gear-armour' ||
                      priority === 'gear-accessory' || priority === 'gear-sockets'
                    ? 'equipment'
                    : priority === 'gear-unique' || priority === 'gear-unique-flask'
                      ? 'unique'
                      : priority === 'gear-flask' ? 'equipment'
                        : priority === 'gear-magic' || priority === 'gear-magic-flask' ? 'magic'
                          : priority === 'gear-normal' ? 'normal'
                            : 'fallback';
  const colors = themeColors(selection.theme ?? DEFAULT_THEME, role);
  const rgba = (color: readonly number[]) =>
    [...color.slice(0, 3), color[3] ?? 255] as [number, number, number, number];
  const styles: Poe2StyleAction[] = [
    { action: 'SetTextColor', values: rgba(colors.textColor ?? [255, 255, 255, 255]) },
    { action: 'SetBorderColor', values: rgba(colors.borderColor ?? [255, 255, 255, 255]) },
    { action: 'SetBackgroundColor', values: rgba(colors.backgroundColor ?? [0, 0, 0, 255]) },
  ];
  // This helper only controls emphasis; the matrix controls matching. Themes
  // never change matching, sounds, minimap actions, or font-size semantics.
  const campaignPriority = priority === 'quest-items';
  const mappingPriority = priority === 'waystones' || priority === 'waystone-high' ||
    priority === 'socketables' || priority === 'currency-stack-class';
  const endgamePriority = priority === 'waystones' || priority === 'waystone-high' ||
    priority === 'socketables' || priority === 'known-currency-bases';
  const focus = priority === 'gear-focus' || priority === 'gear-rare' ||
    (selection.phase === 'campaign' && campaignPriority) ||
    (selection.phase === 'maps' && mappingPriority) ||
    (selection.phase === 'endgame' && endgamePriority);
  let fontSize: number | undefined;
  if (focus && selection.strictness === 'uber') fontSize = 42;
  if (
    selection.phase === 'campaign' &&
    selection.strictness === 'soft' &&
    priority.startsWith('gear-') &&
    !priority.includes('unique')
  ) {
    fontSize = 44;
  }
  const isWaystone = priority.startsWith('waystones') || priority === 'waystone-high';
  if (selection.phase === 'campaign' && isWaystone && selection.theme !== 'muted') {
    styles.push({ action: 'PlayAlertSound', values: [2, 180] });
  }
  if (priority === 'waystones-t16' || priority === 'waystones-t16-rare') {
    fontSize = 45;
  } else if (priority === 'waystones-red') {
    fontSize = 38;
  } else if (priority === 'waystones-yellow' || priority === 'waystones-white') {
    fontSize = 34;
  } else if (priority === 'waystones-white-small' || priority === 'waystones-small') {
    fontSize = selection.strictness === 'uber' ? 32 : 34;
  } else if (
    priority === 'mirror-orb' ||
    priority === 'hinekora-lock' ||
    priority === 'fracturing-orb' ||
    priority === 'divine-orb' ||
    priority === 'exalted-orb' ||
    priority === 'chaos-orb' ||
    priority === 'currency-tier-1'
  ) {
    fontSize = 45;
  } else if (priority === 'currency-tier-2') {
    fontSize = 38;
  } else if (priority === 'currency-tier-3' || priority === 'vaal-orb') {
    fontSize = 32;
  } else if (priority === 'gem-top') {
    fontSize = 45;
  } else if (priority === 'gem-high') {
    fontSize = 38;
  } else if (priority === 'gem-quiet') {
    fontSize = 32;
  } else if (priority === 'skill-gem-materials') {
    fontSize = 42;
  } else if (priority === 'abyss-currency-preserved') {
    // Abyss desecration currency still grows by tier so the leveling bones
    // stay quiet while endgame bones read across a drop pile.
    fontSize = 40;
  } else if (priority === 'abyss-currency-ancient') {
    fontSize = 45;
  }
  if (fontSize !== undefined) {
    styles.push({ action: 'SetFontSize', values: [fontSize] });
  }
  // The muted theme intentionally drops sounds and minimap icons.
  if (selection.theme !== 'muted') styles.push(...mediaFor(priority));
  return styles;
}

function orderedBaseTypes(priority: {
  id: string;
  condition?: { baseTypes?: readonly string[] };
}, selection: Poe2PresetSelection): string[] {
  const names = [...(priority.condition?.baseTypes ?? [])];
  if (priority.id !== 'known-currency-bases' || selection.league === 'standard') return names;
  const tiers = economy.tiers.currency as Record<string, number>;
  return names
    .map((name, index) => ({ name, index, tier: tiers[name] }))
    .sort((left, right) =>
      (left.tier ?? Number.POSITIVE_INFINITY) -
        (right.tier ?? Number.POSITIVE_INFINITY) ||
      left.index - right.index,
    )
    .map(({ name }) => name);
}

/**
 * Authored PoE 2 preset matrix. Thresholds follow the PoE 1 model and the
 * public FilterBlade campaign reference; they are beta assumptions, not
 * target-client measurements.
 */
interface GearGate {
  rare: number;
  magic: number;
  normal: number;
}

const GEAR_GATES: Record<PresetPhase, Record<PresetStrictness, GearGate>> = {
  campaign: {
    soft: { rare: 1, magic: 10, normal: 1 },
    strict: { rare: 15, magic: 40, normal: 60 },
    uber: { rare: 30, magic: 60, normal: 80 },
  },
  maps: {
    soft: { rare: 60, magic: 70, normal: 80 },
    strict: { rare: 70, magic: 80, normal: 84 },
    uber: { rare: 80, magic: 84, normal: 86 },
  },
  endgame: {
    soft: { rare: 80, magic: 82, normal: 84 },
    strict: { rare: 83, magic: 84, normal: 86 },
    uber: { rare: 85, magic: 86, normal: 86 },
  },
};

const CURRENCY_HIDE: Record<PresetStrictness, ReadonlySet<string>> = {
  soft: new Set(),
  strict: new Set([
    'Lesser Jeweller\'s Orb',
  ]),
  uber: new Set([
    'Arcanist\'s Etcher',
    'Artificer\'s Orb',
    'Greater Orb of Augmentation',
    'Greater Orb of Transmutation',
    'Lesser Jeweller\'s Orb',
    'Orb of Alchemy',
    'Orb of Augmentation',
    'Orb of Transmutation',
    'Regal Orb',
  ]),
};

const GEM_MIN_LEVEL: Record<PresetPhase, Record<PresetStrictness, number>> = {
  campaign: { soft: 0, strict: 0, uber: 0 },
  maps: { soft: 0, strict: 10, uber: 15 },
  endgame: { soft: 10, strict: 15, uber: 20 },
};
const GEM_TOP_LEVEL = 20;
const GEM_QUIET_UNDER_LEVEL = 18;

const WAYSTONE_MIN_TIER: Record<PresetPhase, Record<PresetStrictness, number>> = {
  campaign: { soft: 0, strict: 0, uber: 0 },
  // Soft still starts at T1 for atlas progression; Strict keeps T9+ maps and
  // Uber T15+ so the maps phase increases with strictness.
  maps: { soft: 0, strict: 9, uber: 15 },
  endgame: { soft: 10, strict: 15, uber: 15 },
};

/**
 * Gold stack floors mirror the PoE 1 bands in `src/core/filter/rules/currency.ts`.
 * AreaLevel, not character level, keeps an area's lower threshold when the
 * character returns to it. `AreaLevel` and `StackSize` matching is documented
 * but not matched on the PoE 2 client; the development probe is
 * `fixtures/filter-probes/gold-area-stack-size.filter`.
 */
const GOLD_BANDS: readonly {
  areaLevel: { min: number; max?: number };
  minStack?: number;
}[] = [
  { areaLevel: { min: 1, max: 10 } },
  { areaLevel: { min: 11, max: 30 }, minStack: 11 },
  { areaLevel: { min: 31, max: 60 }, minStack: 21 },
  { areaLevel: { min: 61, max: 74 }, minStack: 51 },
  { areaLevel: { min: 75 }, minStack: 1000 },
];

const ARMOUR_CLASSES = ['Helmets', 'Body Armours', 'Gloves', 'Boots'] as const;
const JEWELLERY_CLASSES = ['Amulets', 'Belts', 'Rings'] as const;
const FLASK_CLASSES = ['Life Flasks', 'Mana Flasks', 'Charms'] as const;
const SHIELD_CLASSES = ['Bucklers', 'Crest Shields', 'Targes', 'Tower Shields', 'Foci'] as const;
// Talismans are two-handed martial weapons for shapeshift attacks (0.4.0
// weapon class), not flasks: no family uses them, so they sit with the off-focus
// weapons and are hidden at normal, magic and rare rarity.
const WEAPON_CLASSES = [
  'Bows',
  'Claws',
  'Crossbows',
  'Daggers',
  'Flails',
  'One Hand Axes',
  'One Hand Maces',
  'One Hand Swords',
  'Quarterstaves',
  'Sceptres',
  'Spears',
  'Staves',
  'Talismans',
  'Two Hand Axes',
  'Two Hand Maces',
  'Two Hand Swords',
  'Wands',
] as const;
const QUIVER_CLASSES = ['Quivers'] as const;

/**
 * Every equipment class the junk pass may hide. Mirrors the PoE 1 equipment
 * list so a build filter hides the weapons, armour and flasks it does not use
 * instead of letting them reach the final Show fallback.
 */
const EQUIPMENT_CLASSES: readonly string[] = [
  ...WEAPON_CLASSES,
  ...SHIELD_CLASSES,
  ...QUIVER_CLASSES,
  ...ARMOUR_CLASSES,
  ...JEWELLERY_CLASSES,
  ...FLASK_CLASSES,
  'Traps',
];

function tagConditions(tag: string): Poe2Condition[] {
  if (!isPoe2DefenceTag(tag)) throw new Error(`Unknown armour tag "${tag}"`);
  return poe2DefenceConditions(tag);
}

interface LabeledPoe2Rule extends Poe2Rule {
  comment: string;
  section: RuleSection;
}

/** UI-only metadata for a generated preset rule; stripped before emitting. */
export interface Poe2PresetRuleMeta {
  comment: string;
  section: RuleSection;
}

function presetRule(
  rule: Poe2Rule,
  comment: string,
  section: RuleSection,
): LabeledPoe2Rule {
  return { ...rule, comment, section };
}

const GOLD_STYLES: readonly Poe2StyleAction[] = [
  { action: 'SetTextColor', values: [255, 255, 255, 255] },
  { action: 'SetBorderColor', values: [255, 255, 255, 255] },
  { action: 'SetFontSize', values: [22] },
];

function goldRules(): LabeledPoe2Rule[] {
  const rules: LabeledPoe2Rule[] = [];
  for (const { areaLevel, minStack } of GOLD_BANDS) {
    const conditions: Poe2Condition[] = [
      { condition: 'BaseType', operator: '==', value: 'Gold' },
      { condition: 'AreaLevel', operator: '>=', value: areaLevel.min },
    ];
    if (areaLevel.max !== undefined) {
      conditions.push({ condition: 'AreaLevel', operator: '<=', value: areaLevel.max });
    }
    if (minStack !== undefined) {
      conditions.push({ condition: 'StackSize', operator: '>=', value: minStack });
    }
    const area = areaLevel.max === undefined
      ? `area ${areaLevel.min}+`
      : `area ${areaLevel.min}-${areaLevel.max}`;
    const stack = minStack === undefined ? '' : `, stack ${minStack}+`;
    rules.push(presetRule(
      { action: 'Show', conditions, styles: [...GOLD_STYLES] },
      `Gold - ${area}${stack}`,
      'currency',
    ));
  }
  // Keep the Gold-only fallback before generic currency and catch-all rules.
  rules.push(presetRule(
    {
      action: 'Hide',
      conditions: [{ condition: 'BaseType', operator: '==', value: 'Gold' }],
      styles: [],
    },
    'Gold - below stack thresholds',
    'currency',
  ));
  return rules;
}

function currencyTierRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  const hidden = CURRENCY_HIDE[selection.strictness];
  const tiers = economy.tiers.currency as Record<string, number>;
  const rules: LabeledPoe2Rule[] = [];
  for (const [name, tier] of Object.entries(tiers)) {
    if (!Number.isInteger(tier)) continue;
    if (LOW_CURRENCY_BASES.includes(name)) continue;
    const visible = !hidden.has(name);
    const priority =
      name === 'Mirror of Kalandra' ? 'mirror-orb'
        : name === "Hinekora's Lock" ? 'hinekora-lock'
          : name === 'Fracturing Orb' ? 'fracturing-orb'
            : name === 'Divine Orb' ? 'divine-orb'
              : name === 'Exalted Orb' ? 'exalted-orb'
                : name === 'Chaos Orb' ? 'chaos-orb'
                  : name === 'Vaal Orb' ? 'vaal-orb'
                    : `currency-tier-${Math.min(tier, 3)}`;
    rules.push(presetRule(
      {
        action: visible ? 'Show' : 'Hide',
        conditions: [{ condition: 'BaseType', operator: '==', value: name }],
        styles: visible ? stylesFor(priority, selection) : [],
      },
      `Currency tier ${tier} - ${name}`,
      'currency',
    ));
  }
  return rules;
}

function marketTierRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  const tiers = economy.tiers as unknown as Record<string, Record<string, number> | undefined>;
  const rules: LabeledPoe2Rule[] = [];
  const emitted = new Set<string>();
  const add = (name: string, tier: number | undefined, label: string) => {
    if (emitted.has(name)) return;
    emitted.add(name);
    const priority = tier === 1 ? 'currency-tier-1'
      : tier === 2 ? 'currency-tier-2'
        : 'currency-tier-3';
    rules.push(presetRule(
      {
        action: 'Show',
        conditions: [{ condition: 'BaseType', operator: '==', value: name }],
        styles: stylesFor(priority, selection),
      },
      tier ? `${label} tier ${tier} - ${name}` : `${label} - ${name}`,
      'currency',
    ));
  };
  const ritual = tiers.ritual ?? {};
  for (const name of OMEN_BASES) add(name, ritual[name], 'Omen');
  for (const category of ['abyss', 'breach', 'delirium', 'expedition'] as const) {
    const label = category[0]!.toUpperCase() + category.slice(1);
    for (const name of Object.keys(tiers[category] ?? {}).sort()) {
      if (!POE2_NAMES.has(name)) continue;
      if (category === 'abyss' && ABYSS_DESECRATION_BASE.test(name)) continue;
      add(name, tiers[category]?.[name], label);
    }
  }
  return rules;
}

function essenceRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  return ESSENCE_BASES.map((name) =>
    presetRule(
      {
        action: 'Show',
        conditions: [{ condition: 'BaseType', operator: '==', value: name }],
        styles: stylesFor('essence', selection),
      },
      `Essence - ${name}`,
      'currency',
    ),
  );
}

function lowCurrencyRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  const campaignSoft =
    selection.phase === 'campaign' && selection.strictness === 'soft';
  return LOW_CURRENCY_BASES.map((name) =>
    presetRule(
      {
        action: campaignSoft ? 'Show' : 'Hide',
        conditions: [{ condition: 'BaseType', operator: '==', value: name }],
        styles: campaignSoft ? stylesFor('low-currency', selection) : [],
      },
      campaignSoft
        ? `Low shards and Scroll of Wisdom - campaign soft - ${name}`
        : `Low shards and Scroll of Wisdom - campaign soft only - ${name}`,
      'currency',
    ),
  );
}

function leagueRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  return LEAGUE_BASES.map((name) =>
    presetRule(
      {
        action: 'Show',
        conditions: [{ condition: 'BaseType', operator: '==', value: name }],
        styles: stylesFor('league', selection),
      },
      `League drops - ${name}`,
      'league',
    ),
  );
}

function gemTierRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  const min = GEM_MIN_LEVEL[selection.phase][selection.strictness];
  if (min <= 0) return [];
  const rules: LabeledPoe2Rule[] = [];
  const topMin = Math.max(min, GEM_TOP_LEVEL);
  for (const className of ['Uncut Skill Gems', 'Uncut Support Gems', 'Uncut Spirit Gems']) {
    rules.push(presetRule(
      {
        action: 'Show',
        conditions: [
          { condition: 'Class', operator: '==', value: className },
          { condition: 'GemLevel', operator: '>=', value: topMin },
        ],
        styles: stylesFor('gem-top', selection),
      },
      `Uncut gems - ${className} level ${topMin}+`,
      'gems',
    ));
    const quietSkillGem =
      selection.phase === 'maps' &&
      selection.strictness === 'strict' &&
      className === 'Uncut Skill Gems' &&
      min < GEM_QUIET_UNDER_LEVEL;
    if (quietSkillGem) {
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'Class', operator: '==', value: className },
            { condition: 'GemLevel', operator: '>=', value: GEM_QUIET_UNDER_LEVEL },
            { condition: 'GemLevel', operator: '<=', value: GEM_TOP_LEVEL - 1 },
          ],
          styles: stylesFor('gem-high', selection),
        },
        `Uncut gems - ${className} level ${GEM_QUIET_UNDER_LEVEL}-${GEM_TOP_LEVEL - 1}`,
        'gems',
      ));
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'Class', operator: '==', value: className },
            { condition: 'GemLevel', operator: '>=', value: min },
            { condition: 'GemLevel', operator: '<=', value: GEM_QUIET_UNDER_LEVEL - 1 },
          ],
          styles: stylesFor('gem-quiet', selection),
        },
        `Uncut gems - ${className} level ${min}-${GEM_QUIET_UNDER_LEVEL - 1} quiet`,
        'gems',
      ));
    } else if (min < GEM_TOP_LEVEL) {
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'Class', operator: '==', value: className },
            { condition: 'GemLevel', operator: '>=', value: min },
            { condition: 'GemLevel', operator: '<=', value: GEM_TOP_LEVEL - 1 },
          ],
          styles: stylesFor('gem-high', selection),
        },
        `Uncut gems - ${className} level ${min}-${GEM_TOP_LEVEL - 1}`,
        'gems',
      ));
    }
    rules.push(presetRule(
      {
        action: 'Hide',
        conditions: [
          { condition: 'Class', operator: '==', value: className },
          { condition: 'GemLevel', operator: '<=', value: min - 1 },
        ],
        styles: [],
      },
      `Uncut gems - ${className} below level ${min}`,
      'gems',
    ));
  }
  return rules;
}

function waystoneTierRules(selection: Poe2PresetSelection): LabeledPoe2Rule[] {
  const min = Math.max(1, WAYSTONE_MIN_TIER[selection.phase][selection.strictness]);
  const rules: LabeledPoe2Rule[] = [];
  const showBand = (
    label: string,
    minTier: number,
    maxTier: number | undefined,
    priority: string,
    rarity?: 'Rare' | 'Normal',
  ) => {
    if (maxTier !== undefined && minTier > maxTier) return;
    rules.push(presetRule(
      {
        action: 'Show',
        conditions: [
          { condition: 'Class', operator: '==', value: 'Waystones' },
          ...(rarity ? [{ condition: 'Rarity' as const, operator: '==' as const, value: rarity }] : []),
          { condition: 'WaystoneTier', operator: '>=', value: minTier },
          ...(maxTier !== undefined
            ? [{ condition: 'WaystoneTier' as const, operator: '<=' as const, value: maxTier }]
            : []),
        ],
        styles: stylesFor(priority, selection),
      },
      label,
      'maps',
    ));
  };

  if (min > 1) {
    rules.push(presetRule(
      {
        action: 'Hide',
        conditions: [
          { condition: 'Class', operator: '==', value: 'Waystones' },
          { condition: 'WaystoneTier', operator: '<=', value: min - 1 },
        ],
        styles: [],
      },
      `Waystones - below tier ${min}`,
      'maps',
    ));
  }
  if (selection.phase === 'maps' && selection.strictness !== 'soft') {
    showBand('Waystones - tier 1-4 reduced', 1, 4, 'waystones-white-small');
    showBand('Waystones - tier 5', 5, 5, 'waystones-white');
  } else if (min <= 5) {
    showBand(`Waystones - tier ${min}-5`, min, 5, 'waystones-white');
  }
  if (min <= 10) {
    const from = Math.max(min, 6);
    showBand(`Waystones - tier ${from}-10`, from, 10, 'waystones-yellow');
  }
  if (min <= 15) {
    const from = Math.max(min, 11);
    showBand(`Waystones - tier ${from}-15`, from, 15, 'waystones-red');
  }
  if (min <= 16) {
    const from = Math.max(min, 16);
    if (min <= 16) {
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'Class', operator: '==', value: 'Waystones' },
            { condition: 'Rarity', operator: '==', value: 'Rare' },
            { condition: 'WaystoneTier', operator: '>=', value: from },
          ],
          styles: stylesFor('waystones-t16-rare', selection),
        },
        'Waystones - tier 16+ rare',
        'maps',
      ));
    }
    showBand(`Waystones - tier ${from}+`, from, undefined, 'waystones-t16');
  }
  return rules;
}

/**
 * Match the shared legend row for a gear class: weapons, armour, jewellery and
 * flasks keep their PoE 1 icon/alert identity instead of one generic rare style.
 */
function gearStylePriority(
  className: string,
  kind: 'rare' | 'magic' | 'normal' | 'unique',
): string {
  const flask = (FLASK_CLASSES as readonly string[]).includes(className);
  const jewellery = (JEWELLERY_CLASSES as readonly string[]).includes(className);
  const armour = (ARMOUR_CLASSES as readonly string[]).includes(className);
  if (kind === 'unique') return flask ? 'gear-unique-flask' : 'gear-unique';
  if (kind === 'magic') return flask ? 'gear-magic-flask' : 'gear-magic';
  if (kind === 'normal') return 'gear-normal';
  if (flask) return 'gear-flask';
  if (jewellery) return 'gear-accessory';
  if (armour) return 'gear-armour';
  return 'gear-weapon';
}

function gearMatrixRules(
  selection: Poe2PresetSelection,
  equipment: readonly string[],
  { sockets = true, tags = [] }: { sockets?: boolean; tags?: readonly string[] } = {},
): LabeledPoe2Rule[] {
  const gate = GEAR_GATES[selection.phase][selection.strictness];
  const rules: LabeledPoe2Rule[] = [];
  const tagSets = tags.length > 0 ? tags.map(tagConditions) : [[]];
  for (const defence of tagSets) {
    for (const className of equipment) {
      for (const [rarity, minLevel, kind] of [
        ['Rare', gate.rare, 'rare'],
        ['Magic', gate.magic, 'magic'],
        ['Normal', gate.normal, 'normal'],
      ] as const) {
        rules.push(presetRule(
          {
            action: 'Show',
            conditions: [
              ...defence,
              { condition: 'Class', operator: '==', value: className },
              { condition: 'Rarity', operator: '==', value: rarity },
              { condition: 'ItemLevel', operator: '>=', value: minLevel },
            ],
            styles: stylesFor(gearStylePriority(className, kind), selection),
          },
          `Gear - ${className} ${rarity} ilvl ${minLevel}+`,
          'gear',
        ));
      }
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            ...defence,
            { condition: 'Class', operator: '==', value: className },
            { condition: 'Rarity', operator: '==', value: 'Unique' },
          ],
          styles: stylesFor(gearStylePriority(className, 'unique'), selection),
        },
        `Gear - ${className} unique`,
        'gear',
      ));
      if (sockets) {
        rules.push(presetRule(
          {
            action: 'Show',
            conditions: [
              ...defence,
              { condition: 'Class', operator: '==', value: className },
              { condition: 'Sockets', operator: '>=', value: 3 },
            ],
            styles: stylesFor('gear-sockets', selection),
          },
          `Gear - ${className} 3+ sockets`,
          'gear',
        ));
        rules.push(presetRule(
          {
            action: 'Show',
            conditions: [
              ...defence,
              { condition: 'Class', operator: '==', value: className },
              { condition: 'Sockets', operator: '>=', value: 2 },
            ],
            styles: stylesFor('gear-sockets', selection),
          },
          `Gear - ${className} 2+ sockets`,
          'gear',
        ));
      }
    }
  }
  return rules;
}

/**
 * PoE 1 leveling stages: early areas show the build's own Normal and Magic
 * drops so a fresh character can replace starting gear. AreaLevel is the
 * drop's area, not the item level used by the later gates.
 */
function campaignGearBandRules(
  selection: Poe2PresetSelection,
  equipment: readonly string[],
  { tags = [] }: { tags?: readonly string[] } = {},
): LabeledPoe2Rule[] {
  if (selection.phase !== 'campaign' || selection.mode === 'from-scratch') return [];
  const bands = [
    { min: 0, max: 9, rarities: ['Normal', 'Magic'] as const },
    { min: 10, max: 19, rarities: ['Magic'] as const },
  ];
  const tagSets = tags.length > 0 ? tags.map(tagConditions) : [[]];
  const rules: LabeledPoe2Rule[] = [];
  for (const defence of tagSets) {
    for (const className of equipment) {
      for (const band of bands) {
        for (const rarity of band.rarities) {
          rules.push(presetRule(
            {
              action: 'Show',
              conditions: [
                ...defence,
                { condition: 'AreaLevel', operator: '>=', value: band.min },
                { condition: 'AreaLevel', operator: '<=', value: band.max },
                { condition: 'Class', operator: '==', value: className },
                { condition: 'Rarity', operator: '==', value: rarity },
              ],
              styles: stylesFor(
                gearStylePriority(className, rarity === 'Magic' ? 'magic' : 'normal'),
                selection,
              ),
            },
            `Leveling gear - ${className} ${rarity} area ${band.min}-${band.max}`,
            'gear',
          ));
        }
      }
    }
  }
  return rules;
}

function gearJunkRules(
  selection: Poe2PresetSelection,
  groups: readonly { classes: readonly string[]; tags?: readonly string[] }[],
): LabeledPoe2Rule[] {
  const gate = GEAR_GATES[selection.phase][selection.strictness];
  if (gate.normal <= 1) return [];
  const rules: LabeledPoe2Rule[] = [];
  for (const { classes, tags = [] } of groups) {
    const tagSets = tags.length > 0 ? tags.map(tagConditions) : [[]];
    for (const defence of tagSets) {
      for (const className of classes) {
        rules.push(presetRule(
          {
            action: 'Hide',
            conditions: [
              ...defence,
              { condition: 'Class', operator: '==', value: className },
              { condition: 'ItemLevel', operator: '<=', value: gate.normal - 1 },
            ],
            styles: [],
          },
          `Junk gear - ${className} ilvl <=${gate.normal - 1}`,
          'junk',
        ));
      }
    }
  }
  return rules;
}

function gearDefenceHides(classes: readonly string[]): LabeledPoe2Rule[] {
  return classes.map((className) =>
    presetRule(
      {
        action: 'Hide',
        conditions: [{ condition: 'Class', operator: '==', value: className }],
        styles: [],
      },
      `Unused defence - ${className}`,
      'junk',
    ));
}

function excludedBaseRules(focus: GearFocus): LabeledPoe2Rule[] {
  const rules: LabeledPoe2Rule[] = [];
  for (const baseType of focus.excludedBases) {
    for (const rarity of ['Normal', 'Magic', 'Rare'] as const) {
      rules.push(presetRule(
        {
          action: 'Hide',
          conditions: [
            { condition: 'BaseType', operator: '==', value: baseType },
            { condition: 'Rarity', operator: '==', value: rarity },
          ],
          styles: [],
        },
        `Excluded base - ${baseType} ${rarity}`,
        'junk',
      ));
    }
  }
  return rules;
}

/**
 * PoE 1 parity for `excludedMagicBases`: hide the normal and magic drops of a
 * base the build cannot use, but keep the rare, which can still roll the mods
 * the build wants. For the minion family these are the sceptre and wand bases
 * whose fixed granted skill is not a minion skill, except the bases hidden at
 * every rarity by `excludedBases`.
 */
function excludedMagicBaseRules(focus: GearFocus): LabeledPoe2Rule[] {
  const rules: LabeledPoe2Rule[] = [];
  for (const baseType of focus.excludedMagicBases) {
    for (const rarity of ['Normal', 'Magic'] as const) {
      rules.push(presetRule(
        {
          action: 'Hide',
          conditions: [
            { condition: 'BaseType', operator: '==', value: baseType },
            { condition: 'Rarity', operator: '==', value: rarity },
          ],
          styles: [],
        },
        `Excluded base (rare kept) - ${baseType} ${rarity}`,
        'junk',
      ));
    }
  }
  return rules;
}

function baseCampaignGearBandRules(
  selection: Poe2PresetSelection,
  bases: readonly string[],
  styleClass: string,
): LabeledPoe2Rule[] {
  if (selection.phase !== 'campaign' || selection.mode === 'from-scratch') return [];
  const bands = [
    { min: 0, max: 9, rarities: ['Normal', 'Magic'] as const },
    { min: 10, max: 19, rarities: ['Magic'] as const },
  ];
  const rules: LabeledPoe2Rule[] = [];
  for (const base of bases) {
    for (const band of bands) {
      for (const rarity of band.rarities) {
        rules.push(presetRule(
          {
            action: 'Show',
            conditions: [
              { condition: 'BaseType', operator: '==', value: base },
              { condition: 'AreaLevel', operator: '>=', value: band.min },
              { condition: 'AreaLevel', operator: '<=', value: band.max },
              { condition: 'Rarity', operator: '==', value: rarity },
            ],
            styles: stylesFor(
              gearStylePriority(styleClass, rarity === 'Magic' ? 'magic' : 'normal'),
              selection,
            ),
          },
          `Leveling gear - ${base} ${rarity} area ${band.min}-${band.max}`,
          'gear',
        ));
      }
    }
  }
  return rules;
}

function baseGearMatrixRules(
  selection: Poe2PresetSelection,
  bases: readonly string[],
  styleClass: string,
): LabeledPoe2Rule[] {
  const gate = GEAR_GATES[selection.phase][selection.strictness];
  const rules: LabeledPoe2Rule[] = [];
  for (const base of bases) {
    for (const [rarity, minLevel, kind] of [
      ['Rare', gate.rare, 'rare'],
      ['Magic', gate.magic, 'magic'],
      ['Normal', gate.normal, 'normal'],
    ] as const) {
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'BaseType', operator: '==', value: base },
            { condition: 'Rarity', operator: '==', value: rarity },
            { condition: 'ItemLevel', operator: '>=', value: minLevel },
          ],
          styles: stylesFor(gearStylePriority(styleClass, kind), selection),
        },
        `Gear - ${base} ${rarity} ilvl ${minLevel}+`,
        'gear',
      ));
    }
    for (const sockets of [3, 2] as const) {
      rules.push(presetRule(
        {
          action: 'Show',
          conditions: [
            { condition: 'BaseType', operator: '==', value: base },
            { condition: 'Sockets', operator: '>=', value: sockets },
          ],
          styles: stylesFor('gear-sockets', selection),
        },
        `Gear - ${base} ${sockets}+ sockets`,
        'gear',
      ));
    }
  }
  return rules;
}

const PRIORITY_LABELS: Record<string, string> = {
  'known-currency-bases': 'Valuable currency',
  'abyss-currency-gnawed': 'Abyss currency (gnawed)',
  'abyss-currency-preserved': 'Abyss currency (preserved)',
  'abyss-currency-ancient': 'Abyss currency (ancient)',
  'currency-stack-class': 'Stackable currency',
  'skill-gem-materials': 'Uncut gems',
  socketables: 'Socketables',
  waystones: 'Waystones',
  'quest-items': 'Quest items',
  'gear-focus': 'Build gear',
};

const PRIORITY_SECTIONS: Record<string, RuleSection> = {
  'known-currency-bases': 'currency',
  'abyss-currency-gnawed': 'currency',
  'abyss-currency-preserved': 'currency',
  'abyss-currency-ancient': 'currency',
  'currency-stack-class': 'currency',
  'skill-gem-materials': 'gems',
  socketables: 'currency',
  waystones: 'maps',
  'quest-items': 'quest',
  'gear-focus': 'gear',
};

/** Combines the authored matrix with a final safety show for unlisted drops. */
function buildLabeledPoe2Preset(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): { rules: LabeledPoe2Rule[] } {
  if (!catalogue.phases.some(({ id }) => id === selection.phase)) {
    throw new Error(`Unknown PoE 2 preset phase: ${selection.phase}`);
  }
  if (!catalogue.strictness.some(({ id }) => id === selection.strictness)) {
    throw new Error(`Unknown PoE 2 preset strictness: ${selection.strictness}`);
  }

  const focus = familyFocus(selection, buildFocus);
  const baseSelection = focus.baseSelection;
  const shieldClasses = focus.offhandClasses.filter((className) =>
    (SHIELD_CLASSES as readonly string[]).includes(className),
  );
  const otherOffhand = focus.offhandClasses.filter((className) =>
    !(SHIELD_CLASSES as readonly string[]).includes(className),
  );
  const equipment = [...focus.weaponClasses, ...otherOffhand];
  const rules: LabeledPoe2Rule[] = [];
  const priorityById = new Map(
    catalogue.visibility.priorities.map((priority) => [priority.id, priority]),
  );
  const pushPriority = (id: string) => {
    const priority = priorityById.get(id);
    if (!priority) return;
    const classes = priority.familySpecific ? equipment : priority.condition?.classes ?? [];
    const baseTypes = orderedBaseTypes(priority, selection);
    const label = PRIORITY_LABELS[id] ?? id;
    const section = PRIORITY_SECTIONS[id] ?? 'gear';
    for (const [condition, names] of [
      ['BaseType', baseTypes],
      ['Class', classes],
    ] as const) {
      for (const value of names) {
        const comment = label.toLowerCase() === value.toLowerCase()
          ? label
          : `${label} - ${value}`;
        rules.push(presetRule(
          {
            action: 'Show',
            conditions: [{ condition, operator: '==', value }],
            styles: stylesFor(priority.id, selection),
          },
          comment,
          section,
        ));
      }
    }
  };

  rules.push(...goldRules());
  rules.push(...currencyTierRules(selection));
  rules.push(...marketTierRules(selection));
  rules.push(...essenceRules(selection));
  rules.push(...lowCurrencyRules(selection));
  rules.push(...leagueRules(selection));
  pushPriority('abyss-currency-gnawed');
  pushPriority('abyss-currency-preserved');
  pushPriority('abyss-currency-ancient');
  pushPriority('currency-stack-class');
  rules.push(...gemTierRules(selection));
  pushPriority('skill-gem-materials');
  pushPriority('socketables');
  rules.push(...waystoneTierRules(selection));
  pushPriority('waystones');
  pushPriority('quest-items');
  rules.push(...excludedBaseRules(focus));
  rules.push(...excludedMagicBaseRules(focus));
  if (baseSelection) {
    rules.push(...baseCampaignGearBandRules(selection, baseSelection.weaponBases, 'Bows'));
    rules.push(...baseCampaignGearBandRules(selection, baseSelection.offhandBases, 'Quivers'));
    rules.push(...baseCampaignGearBandRules(selection, baseSelection.armourBases, 'Helmets'));
    rules.push(...campaignGearBandRules(selection, JEWELLERY_CLASSES));
    rules.push(...campaignGearBandRules(selection, FLASK_CLASSES));
    for (const group of baseSelection.fallbackGroups) {
      rules.push(...campaignGearBandRules(selection, group.itemClasses, { tags: group.tags ?? [] }));
    }
    rules.push(...baseGearMatrixRules(selection, baseSelection.weaponBases, 'Bows'));
    rules.push(...baseGearMatrixRules(selection, baseSelection.offhandBases, 'Quivers'));
    rules.push(...baseGearMatrixRules(selection, baseSelection.armourBases, 'Helmets'));
    rules.push(...gearMatrixRules(selection, JEWELLERY_CLASSES, { sockets: false }));
    rules.push(...gearMatrixRules(selection, FLASK_CLASSES, { sockets: false }));
    for (const group of baseSelection.fallbackGroups) {
      rules.push(...gearMatrixRules(selection, group.itemClasses, { tags: group.tags ?? [] }));
    }
  } else {
    rules.push(...campaignGearBandRules(selection, focus.weaponClasses));
    rules.push(...campaignGearBandRules(selection, shieldClasses, { tags: focus.shieldTags }));
    rules.push(...campaignGearBandRules(selection, otherOffhand));
    rules.push(...campaignGearBandRules(selection, ARMOUR_CLASSES, { tags: focus.armourTags }));
    rules.push(...campaignGearBandRules(selection, JEWELLERY_CLASSES));
    rules.push(...campaignGearBandRules(selection, FLASK_CLASSES));
    rules.push(...gearMatrixRules(selection, focus.weaponClasses));
    rules.push(...gearMatrixRules(selection, shieldClasses, { tags: focus.shieldTags }));
    rules.push(...gearMatrixRules(selection, otherOffhand));
    rules.push(...gearMatrixRules(selection, ARMOUR_CLASSES, { tags: focus.armourTags }));
    rules.push(...gearMatrixRules(selection, JEWELLERY_CLASSES, { sockets: false }));
    rules.push(...gearMatrixRules(selection, FLASK_CLASSES, { sockets: false }));
    rules.push(...gearJunkRules(selection, [
      { classes: focus.weaponClasses },
      { classes: shieldClasses, tags: focus.shieldTags },
      { classes: otherOffhand },
      { classes: ARMOUR_CLASSES, tags: focus.armourTags },
      { classes: JEWELLERY_CLASSES },
      { classes: FLASK_CLASSES },
    ]));
  }
  // PoE 1 parity: classes the build does not use are noise. Hide their Magic,
  // Normal and Rare drops after the gear matrix has had its chance to show the
  // build's own items. Uniques stay visible through the shared unique rule.
  if (selection.mode !== 'from-scratch') {
    const usedClasses = new Set<string>([
      ...focus.weaponClasses,
      ...shieldClasses,
      ...otherOffhand,
      ...focus.armourClasses,
      ...ARMOUR_CLASSES,
      ...JEWELLERY_CLASSES,
      ...FLASK_CLASSES,
    ]);
    const hiddenClasses = new Set<string>([...EQUIPMENT_CLASSES, ...focus.excludedClasses]);
    for (const className of hiddenClasses) {
      if (!baseSelection && usedClasses.has(className)) continue;
      for (const rarity of ['Magic', 'Normal', 'Rare'] as const) {
        rules.push(presetRule(
          {
            action: 'Hide',
            conditions: [
              { condition: 'Class', operator: '==', value: className },
              { condition: 'Rarity', operator: '==', value: rarity },
            ],
            styles: [],
          },
          `Unused class - ${className} ${rarity}`,
          'junk',
        ));
      }
    }
  }
  pushPriority('gear-focus');
  rules.push(presetRule(
    {
      action: 'Show',
      conditions: [{ condition: 'Rarity', operator: '==', value: 'Unique' }],
      styles: stylesFor('gear-unique', selection),
    },
    'Uniques - any item',
    'uniques',
  ));
  if (focus.armourTags.length > 0 || focus.shieldTags.length > 0) {
    rules.push(...gearDefenceHides([...ARMOUR_CLASSES, ...shieldClasses]));
  }
  rules.push(presetRule(
    {
      action: 'Show',
      conditions: [],
      styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
    },
    'Everything else',
    'custom',
  ));
  return { rules };
}

/** UI labels and sections for the generated preset rules, keyed by index. */
export function buildPoe2PresetWithMeta(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): { rules: Poe2Rule[]; ruleMeta: Poe2PresetRuleMeta[] } {
  const labeled = buildLabeledPoe2Preset(selection, buildFocus).rules;
  return {
    rules: labeled.map(({ comment: _comment, section: _section, ...rule }) => rule),
    ruleMeta: labeled.map(({ comment, section }) => ({ comment, section })),
  };
}

export function buildPoe2Preset(
  selection: Poe2PresetSelection,
  buildFocus?: Poe2BuildFilterFocus,
): Poe2Filter {
  return { rules: buildPoe2PresetWithMeta(selection, buildFocus).rules };
}
