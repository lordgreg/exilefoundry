import { ECONOMY_TIERS } from '../../data/economy.ts';
import { getGameBaseTypeNames } from '../../data/game-base-registry.ts';
import type { Phase, Preset, Strictness } from '../presets.ts';
import { emittableNames } from '../rule-lists.ts';
import {
  COLORS,
  SLOT_STYLES,
  type AlertSound,
  type Rule,
  type Style,
} from '../types.ts';

const KNOWN_NAMES = new Set(getGameBaseTypeNames('poe1'));
const ESSENCE_BASES = emittableNames(
  [...KNOWN_NAMES]
    .filter((name) =>
      /^(?:(?:Muttering|Screaming|Shrieking|Deafening|Wailing|Weeping|Whispering) )?Essence of /.test(
        name,
      ),
    )
    .sort(),
);
const LOW_SHARDS = [
  'Alchemy Shard',
  'Alteration Shard',
  'Binding Shard',
  "Engineer's Shard",
  'Regal Shard',
  'Transmutation Shard',
].filter((name) => KNOWN_NAMES.has(name));
const ALWAYS_SHOWN_CURRENCY = [
  "Elder's Exalted Orb",
  'Tainted Chaos Orb',
].filter((name) => KNOWN_NAMES.has(name));
const QUIET_LOW_ORBS = [
  'Orb of Transmutation',
  'Orb of Augmentation',
  'Regal Orb',
].filter((name) => KNOWN_NAMES.has(name));
const QUIET_ORB_STYLE: Style = {
  textColor: COLORS.grey,
  borderColor: COLORS.gold,
  fontSize: 32,
};

const FALLBACK_TIER_1 = [
  'Divine Orb',
  'Eldritch Chaos Orb',
  'Eldritch Exalted Orb',
  'Eldritch Orb of Annulment',
  'Exalted Orb',
  'Fracturing Orb',
  "Hinekora's Lock",
  'Mirror of Kalandra',
  'Sacred Orb',
];

const FALLBACK_TIER_2 = [
  'Ancient Orb',
  'Blessed Orb',
  "Cartographer's Chisel",
  'Chaos Orb',
  'Chromatic Orb',
  "Gemcutter's Prism",
  "Glassblower's Bauble",
  'Instilling Orb',
  'Enkindling Orb',
  "Jeweller's Orb",
  'Orb of Alchemy',
  'Orb of Alteration',
  'Orb of Annulment',
  'Orb of Binding',
  'Orb of Chance',
  'Orb of Fusing',
  'Orb of Regret',
  'Orb of Scouring',
  'Orb of Unmaking',
  'Prime Regrading Lens',
  'Regal Orb',
  'Secondary Regrading Lens',
  'Tailoring Orb',
  'Tempering Orb',
  'Vaal Orb',
];

const FALLBACK_TIER_3 = [
  "Armourer's Scrap",
  "Blacksmith's Whetstone",
  'Orb of Augmentation',
  'Orb of Transmutation',
  'Perandus Coin',
  'Portal Scroll',
  'Scroll of Wisdom',
];

/** Every grade the game ships, sorted for deterministic emission. */
const ELDRITCH_EMBERS = [
  'Exceptional Eldritch Ember',
  'Grand Eldritch Ember',
  'Greater Eldritch Ember',
  'Lesser Eldritch Ember',
];

const ELDRITCH_ICHORS = [
  'Exceptional Eldritch Ichor',
  'Grand Eldritch Ichor',
  'Greater Eldritch Ichor',
  'Lesser Eldritch Ichor',
];

const FALLBACK_DIVINATION_TOP = [
  'House of Mirrors',
  'The Apothecary',
  'The Doctor',
  'The Fiend',
  'The Nurse',
];

const FALLBACK_DIVINATION_MID = ['Stacked Deck'];

type TierMap = Record<string, number>;

function namesAt(map: TierMap, tier: number): string[] {
  return emittableNames(
    Object.entries(map)
      .filter(([, value]) => value === tier)
      .map(([name]) => name),
  ).sort();
}

function tiersOrFallback(
  map: TierMap,
  fallbacks: [number, string[]][],
): string[][] {
  if (Object.keys(map).length === 0) {
    return fallbacks.map(([, names]) => [...names]);
  }
  return [1, 2, 3].map((tier) => namesAt(map, tier));
}

const tiers = ECONOMY_TIERS as {
  currency: TierMap;
  fragment: TierMap;
  divination: TierMap;
  uniqueBase: TierMap;
};

const [TIER_1, TIER_2, TIER_3] = tiersOrFallback(tiers.currency, [
  [1, FALLBACK_TIER_1],
  [2, FALLBACK_TIER_2],
  [3, FALLBACK_TIER_3],
]).map((names) =>
  names.filter((name) => !ALWAYS_SHOWN_CURRENCY.includes(name)),
);

const [DIVINATION_1, DIVINATION_2, DIVINATION_3] = tiersOrFallback(
  tiers.divination,
  [
    [1, FALLBACK_DIVINATION_TOP],
    [2, FALLBACK_DIVINATION_MID],
    [3, []],
  ],
);

const DIVINATION_TIERS: {
  tier: 1 | 2 | 3;
  names: string[];
  style: Style;
  styleKind: 'card-top' | 'card';
}[] = [
  { tier: 1, names: DIVINATION_1!, style: SLOT_STYLES.cardTop, styleKind: 'card-top' },
  {
    tier: 2,
    names: DIVINATION_2!,
    style: { ...SLOT_STYLES.card, fontSize: 38 },
    styleKind: 'card',
  },
  { tier: 3, names: DIVINATION_3!, style: SLOT_STYLES.card, styleKind: 'card' },
];

/** Scrolls stay visible but do not need currency-tier map markers or alerts. */
const SCROLL_STYLE: Style = { fontSize: 40 };

const SIGNATURE_ALERTS: {
  name: string;
  sound: AlertSound;
  tier: 1 | 2;
  style: Style;
  styleKind:
    | 's-tier'
    | 'currency-top'
    | 'currency-mid'
    | 'currency-exalted'
    | 'currency-chaos'
    | 'chase'
    | 'divine'
    | 'signature-purple'
    | 'signature-ember';
}[] = [
  {
    name: 'Mirror of Kalandra',
    sound: 'ShMirror',
    tier: 1,
    style: { ...SLOT_STYLES.chase, playEffect: 'Pink' },
    styleKind: 'chase',
  },
  {
    name: 'Divine Orb',
    sound: 6,
    tier: 1,
    style: { ...SLOT_STYLES.divine, playEffect: 'Yellow' },
    styleKind: 'divine',
  },
  {
    name: "Hinekora's Lock",
    sound: 6,
    tier: 1,
    style: SLOT_STYLES.signaturePurple,
    styleKind: 'signature-purple',
  },
  {
    name: 'Fracturing Orb',
    sound: 6,
    tier: 1,
    style: SLOT_STYLES.signatureEmber,
    styleKind: 'signature-ember',
  },
  {
    // Only Mirror and Divine keep a voice line. The remaining signature orbs
    // use numeric alerts rather than Shaper voice lines.
    name: 'Exalted Orb',
    sound: 7,
    tier: 1,
    style: SLOT_STYLES.currencyExalted,
    styleKind: 'currency-exalted',
  },
  {
    name: 'Chaos Orb',
    sound: 8,
    tier: 2,
    style: SLOT_STYLES.currencyChaos,
    styleKind: 'currency-chaos',
  },
];

export function currencyRules(
  preset: Preset,
  phase: Phase,
  strictness: Strictness,
): Rule[] {
  const rules: Rule[] = [];
  const campaignSoft =
    phase === 'leveling' && preset.currency.scrollMinStack === null;

  if (ESSENCE_BASES.length > 0) {
    rules.push({
      action: 'Show',
      comment: 'Essences',
      baseTypes: ESSENCE_BASES,
      styleKind: 'essence',
      style: SLOT_STYLES.essence,
    });
  }

  if (campaignSoft) {
    rules.push({
      action: 'Show',
      comment: 'Low shards and scrolls - campaign soft',
      baseTypes: [...LOW_SHARDS, 'Scroll of Wisdom', 'Portal Scroll'],
      style: SCROLL_STYLE,
    });
  } else {
    rules.push({
      action: 'Hide',
      comment: 'Low shards and Scroll of Wisdom - campaign soft only',
      baseTypes: [...LOW_SHARDS, 'Scroll of Wisdom'],
    });
    if (preset.currency.scrollMinStack !== null) {
      rules.push({
        action: 'Hide',
        comment: `Portal Scrolls - stacks below ${preset.currency.scrollMinStack}`,
        baseTypes: ['Portal Scroll'],
        stackSize: { max: preset.currency.scrollMinStack - 1 },
      });
      rules.push({
        action: 'Show',
        comment: `Portal Scrolls - stacks of ${preset.currency.scrollMinStack}+`,
        baseTypes: ['Portal Scroll'],
        stackSize: { min: preset.currency.scrollMinStack },
        style: phase === 'leveling' ? SCROLL_STYLE : SLOT_STYLES.currencyLow,
      });
    }
  }

  // AreaLevel is the only supported way to express these tiers. Do not use
  // character level: returning to a lower-level area keeps its lower threshold.
  // RePoE does not ship gold, so "Gold" is reviewed in base-types-extra.json.
  const goldTiers: {
    areaLevel: { min: number; max?: number };
    minStack?: number;
  }[] = [
    { areaLevel: { min: 1, max: 10 } },
    { areaLevel: { min: 11, max: 30 }, minStack: 11 },
    { areaLevel: { min: 31, max: 60 }, minStack: 21 },
    { areaLevel: { min: 61, max: 75 }, minStack: 51 },
    { areaLevel: { min: 76, max: 81 }, minStack: 251 },
    { areaLevel: { min: 82 }, minStack: 1000 },
  ];
  for (const { areaLevel, minStack } of goldTiers) {
    rules.push({
      action: 'Show',
      comment:
        minStack === undefined
          ? 'Gold - all stacks in areas 1-10'
          : `Gold - stacks of ${minStack}+`,
      baseTypes: ['Gold'],
      areaLevel,
      ...(minStack === undefined ? {} : { stackSize: { min: minStack } }),
      styleKind: 'gold-plain',
      style: {
        borderColor: COLORS.white,
        fontSize: 34,
      },
    });
  }
  // Keep the Gold-only fallback before generic currency and catch-all rules.
  rules.push({
    action: 'Hide',
    comment: 'Gold - small stacks',
    baseTypes: ['Gold'],
  });

  rules.push({
    action: 'Show',
    comment: 'Vaal Orb',
    baseTypes: ['Vaal Orb'],
    styleKind: 'vaal',
    style: SLOT_STYLES.vaal,
  });

  if (ALWAYS_SHOWN_CURRENCY.length > 0) {
    rules.push({
      action: 'Show',
      comment: 'Valuable currency variants - always shown',
      baseTypes: [...ALWAYS_SHOWN_CURRENCY],
      styleKind: 'currency-mid',
      style: SLOT_STYLES.currencyMid,
    });
  }

  if (QUIET_LOW_ORBS.length > 0) {
    if (strictness === 'strict') {
      rules.push({
        action: 'Show',
        comment: 'Low orbs - quiet strict',
        baseTypes: [...QUIET_LOW_ORBS],
        style: QUIET_ORB_STYLE,
      });
    } else if (strictness === 'uber') {
      rules.push({
        action: 'Hide',
        comment: 'Low orbs - hidden uber',
        baseTypes: [...QUIET_LOW_ORBS],
      });
    }
  }

  for (const entry of SIGNATURE_ALERTS) {
    if (entry.tier > preset.currency.maxVisibleTier) continue;
    rules.push({
      action: 'Show',
      comment: `${entry.name} - alert`,
      baseTypes: [entry.name],
      styleKind: entry.styleKind,
      style: { ...entry.style, alertSound: entry.sound },
    });
  }

  // Eldritch currency is the entry point to eldritch implicits. The economy
  // snapshot files the lower grades as tier 3, but they stay worth picking up
  // at every strictness. Distinct minimap colours split the two influences
  // without an alert; the text and border keep the normal currency treatment.
  rules.push(
    {
      action: 'Show',
      comment: 'Eldritch Embers',
      baseTypes: [...ELDRITCH_EMBERS],
      styleKind: 'currency-mid',
      style: {
        ...SLOT_STYLES.currencyMid,
        alertSound: undefined,
        alertVolume: undefined,
        minimapIcon: { size: 1, color: 'Orange', shape: 'Diamond' },
      },
    },
    {
      action: 'Show',
      comment: 'Eldritch Ichors',
      baseTypes: [...ELDRITCH_ICHORS],
      styleKind: 'currency-mid',
      style: {
        ...SLOT_STYLES.currencyMid,
        alertSound: undefined,
        alertVolume: undefined,
        minimapIcon: { size: 1, color: 'Cyan', shape: 'Diamond' },
      },
    },
  );

  const allTiers = [TIER_1, TIER_2, TIER_3];

  allTiers.forEach((names, index) => {
    const tier = (index + 1) as 1 | 2 | 3;
    if (tier > preset.currency.maxVisibleTier || names.length === 0) return;

    rules.push({
      action: 'Show',
      comment: `Currency - tier ${tier}`,
      baseTypes: [...names],
      styleKind: tier === 1 ? 'currency-top' : tier === 2 ? 'currency-mid' : undefined,
      style:
        tier === 1
          ? SLOT_STYLES.currencyTop
          : tier === 2
            ? SLOT_STYLES.currencyMid
            : SLOT_STYLES.currencyLow,
    });
  });

  const hidden = allTiers.filter(
    (names, index) =>
      index + 1 > preset.currency.maxVisibleTier && names.length > 0,
  );
  for (const names of hidden) {
    rules.push({
      action: 'Hide',
      comment: 'Currency - below tier cutoff',
      baseTypes: [...names],
    });
  }

  if (KNOWN_NAMES.has('House of Mirrors')) {
    rules.push({
      action: 'Show',
      comment: 'Divination cards - House of Mirrors',
      baseTypes: ['House of Mirrors'],
      styleKind: 'card-top',
      style: { ...SLOT_STYLES.cardTop, playEffect: 'Blue' },
    });
  }

  for (const { tier, names, style, styleKind } of DIVINATION_TIERS) {
    if (names.length === 0) continue;
    if (tier <= preset.currency.divinationMaxTier) {
      rules.push({
        action: 'Show',
        comment: `Divination cards - tier ${tier}`,
        baseTypes: [...names],
        styleKind,
        style,
      });
    } else {
      rules.push({
        action: 'Hide',
        comment: 'Divination cards - below tier cutoff',
        baseTypes: [...names],
      });
    }
  }

  // Style-only catch-all: cards are already visible by default, so this
  // changes their backdrop without changing what the preset shows.
  rules.push({
    action: 'Show',
    comment: 'Divination cards',
    classNames: ['Divination Cards'],
    styleKind: 'card',
    style: SLOT_STYLES.card,
  });

  return rules;
}
