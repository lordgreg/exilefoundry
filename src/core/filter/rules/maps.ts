import { ECONOMY_TIERS } from '../../data/economy.ts';
import { getGameBaseTypeNames } from '../../data/game-base-registry.ts';
import type { Phase, Preset } from '../presets.ts';
import { emittableNames } from '../rule-lists.ts';
import { SLOT_STYLES, type Rule, type Style, type StyleKind } from '../types.ts';

const knownNames = new Set(getGameBaseTypeNames('poe1'));
const FRAGMENT_TIERS = ECONOMY_TIERS.fragment as Record<string, number>;

/** Graded map bands, loudest first. Lower bands are only added at or below the cutoff. */
const MAP_BANDS: {
  min: number;
  max?: number;
  style: Style;
  styleKind: StyleKind;
  label: string;
}[] = [
  {
    min: 16,
    label: 'Maps - tier 16+',
    styleKind: 'map-t16',
    style: SLOT_STYLES.mapT16,
  },
  {
    min: 15,
    label: 'Maps - tier 15+',
    styleKind: 'map-red',
    style: SLOT_STYLES.mapRed,
  },
  {
    min: 14,
    max: 14,
    label: 'Maps - tier 14',
    styleKind: 'map-red',
    style: SLOT_STYLES.mapRed,
  },
  {
    min: 11,
    max: 13,
    label: 'Maps - tier 11-13',
    styleKind: 'map-red',
    style: SLOT_STYLES.mapRed,
  },
];

const FRAGMENT_STYLE: Style = SLOT_STYLES.fragment;
const FRAGMENT_TIER_STYLES: readonly Style[] = [
  { ...SLOT_STYLES.fragment, fontSize: 45 },
  { ...SLOT_STYLES.fragment, fontSize: 38 },
  { ...SLOT_STYLES.fragment, fontSize: 32 },
];

/** Rare T16 maps and Nightmare Maps earn a beam on top of the largest label. */
const MAP_T16_RARE_STYLE: Style = {
  ...SLOT_STYLES.mapT16,
  playEffect: 'Red',
};

/** Fragment names the game accepts as BaseTypes; the rest fall to the class rule. */
function knownFragmentsAt(tier: number): string[] {
  return emittableNames(
    Object.entries(FRAGMENT_TIERS)
      .filter(([, value]) => value === tier)
      .map(([name]) => name)
      .filter((name) => knownNames.has(name)),
  ).sort();
}

export function mapRules(preset: Preset, phase: Phase): Rule[] {
  const rules: Rule[] = [];

  // Unique maps are worth seeing whatever the tier cutoff, so this runs before
  // every map hide and the band shows.
  rules.push({
    action: 'Show',
    comment: 'Unique maps',
    classNames: ['Maps'],
    rarity: 'Unique',
    styleKind: 'unique-map',
    style: SLOT_STYLES.uniqueMap,
  });

  // Nightmare Maps are a special endgame base with no MapTier, so the graded
  // bands never match them and the cutoff would hide them. Give them the
  // loudest map treatment explicitly.
  rules.push({
    action: 'Show',
    comment: 'Nightmare Map',
    classNames: ['Maps'],
    baseTypes: ['Nightmare Map'],
    styleKind: 'map-t16',
    style: MAP_T16_RARE_STYLE,
  });

  if (phase === 'leveling') {
    const levelingStyle = (style: Style): Style => ({
      ...style,
      fontSize: 45,
      alertSound: 2,
      alertVolume: 180,
    });

    rules.push(
      {
        action: 'Show',
        comment: 'Maps - tier 1-5',
        classNames: ['Maps'],
        mapTier: { min: 1, max: 5 },
        styleKind: 'map-white',
        style: levelingStyle(SLOT_STYLES.mapWhite),
      },
      {
        action: 'Show',
        comment: 'Maps - tier 6-10',
        classNames: ['Maps'],
        mapTier: { min: 6, max: 10 },
        styleKind: 'map-yellow',
        style: levelingStyle(SLOT_STYLES.mapYellow),
      },
      {
        action: 'Show',
        comment: 'Maps - tier 11-14',
        classNames: ['Maps'],
        mapTier: { min: 11, max: 14 },
        styleKind: 'map-red',
        style: levelingStyle(SLOT_STYLES.mapRed),
      },
      {
        action: 'Show',
        comment: 'Maps - tier 15+',
        classNames: ['Maps'],
        mapTier: { min: 15 },
        styleKind: 'map-red',
        style: levelingStyle(SLOT_STYLES.mapRed),
      },
    );
  }

  if (phase === 'endgame' && preset.maps.minTier !== null) {
    const minTier = preset.maps.minTier;
    const cutoff = preset.maps.cutoffAreaLevel;
    // Below the cutoff area the low band still shows, so Strict and Uber do not
    // strand a character who has not reached their tier yet.
    const lowArea =
      cutoff === null ? {} : { areaLevel: { max: cutoff - 1 } };
    const cutoffArea = cutoff === null ? {} : { areaLevel: { min: cutoff } };

    // A rare T16 is the map worth running; the beam tells it apart from the
    // white and blue maps without beaming every tier 16 drop.
    if (minTier <= 16) {
      rules.push({
        action: 'Show',
        comment: 'Maps - tier 16+ rare',
        classNames: ['Maps'],
        rarity: 'Rare',
        mapTier: { min: 16 },
        styleKind: 'map-t16',
        style: MAP_T16_RARE_STYLE,
      });
    }

    for (const band of MAP_BANDS) {
      if (minTier > band.min) continue;
      rules.push({
        action: 'Show',
        comment: band.label,
        classNames: ['Maps'],
        mapTier: {
          min: band.min,
          ...(band.max !== undefined ? { max: band.max } : {}),
        },
        styleKind: band.styleKind,
        style: band.style,
      });
    }

    if (minTier <= 5) {
      rules.push({
        action: 'Show',
        comment: `Maps - tier ${minTier}-5`,
        classNames: ['Maps'],
        ...(cutoff !== null ? lowArea : {}),
        mapTier: { min: minTier, max: 5 },
        styleKind: 'map-white',
        style: SLOT_STYLES.mapWhite,
      });
    }
    if (minTier <= 10) {
      rules.push({
        action: 'Show',
        comment: `Maps - tier ${Math.max(minTier, 6)}-10`,
        classNames: ['Maps'],
        ...(cutoff !== null ? lowArea : {}),
        mapTier: { min: Math.max(minTier, 6), max: 10 },
        styleKind: 'map-yellow',
        style: SLOT_STYLES.mapYellow,
      });
    }

    if (minTier > 1) {
      rules.push({
        action: 'Hide',
        comment: 'Maps - below tier cutoff',
        classNames: ['Maps'],
        ...cutoffArea,
      });
    }
  }

  const fragmentMaxTier = preset.maps.fragmentMaxTier;
  for (const tier of [1, 2, 3]) {
    const names = knownFragmentsAt(tier);
    if (names.length === 0) continue;
    if (tier <= fragmentMaxTier) {
      rules.push({
        action: 'Show',
        comment: `Map fragments - tier ${tier}`,
        baseTypes: names,
        styleKind: 'fragment',
        style: FRAGMENT_TIER_STYLES[tier - 1]!,
      });
    } else {
      rules.push({
        action: 'Hide',
        comment: 'Map fragments - below tier cutoff',
        baseTypes: names,
      });
    }
  }

  // Style-only: names the registry does not know stay visible by default.
  rules.push({
    action: 'Show',
    comment: 'Map fragments',
    classNames: ['Map Fragments'],
    styleKind: 'fragment',
    style: FRAGMENT_STYLE,
  });

  return rules;
}
