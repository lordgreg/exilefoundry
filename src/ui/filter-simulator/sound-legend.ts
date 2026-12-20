import {
  SLOT_STYLES,
  type AlertSound,
  type MinimapColor,
  type MinimapShape,
  type Style,
} from '../../core/filter/types.ts';

export interface LegendIcon {
  size: 1 | 2;
  color: MinimapColor;
  shape: MinimapShape;
}

export interface LegendRow {
  id: string;
  title: string;
  detail: string;
  icons: readonly LegendIcon[];
  sounds: readonly AlertSound[];
}

export interface LegendGroup {
  title: string;
  rows: readonly LegendRow[];
}

/** Size 0 means the rule intentionally has no minimap icon. */
function iconOf(style: Style): LegendIcon | null {
  const icon = style.minimapIcon;
  if (!icon || icon.size === 0) return null;
  return { size: icon.size, color: icon.color, shape: icon.shape };
}

function iconsOf(...styles: Style[]): LegendIcon[] {
  return styles
    .map(iconOf)
    .filter((icon): icon is LegendIcon => icon !== null);
}

/**
 * What the generated filters mark and sound. Icons and alerts come from the
 * same style objects the rules use, so the legend cannot describe a different
 * colour or shape than the filter emits. `sound-legend.test.ts` checks every
 * row against real generated rules.
 */
export const SOUND_LEGEND: readonly LegendGroup[] = [
  {
    title: 'Currency and cards',
    rows: [
      {
        id: 'mirror',
        title: 'Mirror of Kalandra',
        detail:
          'White text on deep pink, pink star, spoken alert and a pink beam of light.',
        icons: iconsOf(SLOT_STYLES.chase),
        sounds: ['ShMirror'],
      },
      {
        id: 'divine',
        title: 'Divine Orb',
        detail:
          'Bright gold label with near-black text, red border, yellow star and beam; alert 6 at volume 300.',
        icons: iconsOf(SLOT_STYLES.divine),
        sounds: [6],
      },
      {
        id: 'exalted',
        title: 'Exalted Orb',
        detail: 'Gold-yellow label, yellow star and alert 7.',
        icons: iconsOf(SLOT_STYLES.currencyExalted),
        sounds: [7],
      },
      {
        id: 'tier-1',
        title: 'Tier 1 currency',
        detail:
          'The rest of the top tier keeps the dark gold label, yellow star and alert 6.',
        icons: iconsOf(SLOT_STYLES.currencyTop),
        sounds: [6],
      },
      {
        id: 'top-cards',
        title: 'High-value divination cards',
        detail: 'Blue star and the loudest numeric alert.',
        icons: iconsOf(SLOT_STYLES.cardTop),
        sounds: [6],
      },
      {
        id: 'tier-2',
        title: 'Tier 2 currency',
        detail: 'Yellow diamond and alert 5.',
        icons: iconsOf(SLOT_STYLES.currencyMid),
        sounds: [5],
      },
      {
        id: 'chaos',
        title: 'Chaos Orb',
        detail: 'Orange-red label, orange diamond and alert 8.',
        icons: iconsOf(SLOT_STYLES.currencyChaos),
        sounds: [8],
      },
      {
        id: 'vaal',
        title: 'Vaal Orb',
        detail: 'Red label, red diamond and alert 5.',
        icons: iconsOf(SLOT_STYLES.vaal),
        sounds: [5],
      },
      {
        id: 'essence',
        title: 'Essences',
        detail: 'Purple label, purple hexagon and alert 4.',
        icons: iconsOf(SLOT_STYLES.essence),
        sounds: [4],
      },
      {
        id: 'eldritch-currency',
        title: 'Eldritch Embers and Ichors',
        detail: 'Orange and cyan diamonds, no alert.',
        icons: [
          { size: 1, color: 'Orange', shape: 'Diamond' },
          { size: 1, color: 'Cyan', shape: 'Diamond' },
        ],
        sounds: [],
      },
      {
        id: 'quiet-currency',
        title: 'Low currency, gold and cards',
        detail: 'No icon and no alert, so they never interrupt.',
        icons: iconsOf(SLOT_STYLES.currencyLow, SLOT_STYLES.card),
        sounds: [],
      },
    ],
  },
  {
    title: 'Gems',
    rows: [
      {
        id: 'gems-kept',
        title: 'Gems above the cutoff',
        detail: 'No icon; alert 8 at endgame when the preset keeps the gem.',
        icons: iconsOf(SLOT_STYLES.gem),
        sounds: [8],
      },
      {
        id: 'gems-quality',
        title: '20% quality gems',
        detail: 'Cyan hexagon and alert 8 at endgame.',
        icons: iconsOf(SLOT_STYLES.gemQuality),
        sounds: [8],
      },
      {
        id: 'gems-level',
        title: 'Level 20 and awakened gems',
        detail: 'Cyan star and alert 8 at endgame.',
        icons: iconsOf(SLOT_STYLES.gemXp, SLOT_STYLES.awakenedGem),
        sounds: [8],
      },
    ],
  },
  {
    title: 'Maps and fragments',
    rows: [
      {
        id: 'maps-white',
        title: 'Tier 1-5 maps',
        detail:
          'White moon; alert 2 at volume 180 while leveling, silent in endgame.',
        icons: iconsOf(SLOT_STYLES.mapWhite),
        sounds: [2],
      },
      {
        id: 'maps-yellow',
        title: 'Tier 6-10 maps',
        detail:
          'Yellow moon; alert 2 at volume 180 while leveling, silent in endgame.',
        icons: iconsOf(SLOT_STYLES.mapYellow),
        sounds: [2],
      },
      {
        id: 'maps-red',
        title: 'Tier 11-15 maps',
        detail:
          'Red moon; alert 2 at volume 180 while leveling, silent in endgame.',
        icons: iconsOf(SLOT_STYLES.mapRed),
        sounds: [2],
      },
      {
        id: 'maps-t16',
        title: 'Tier 16 and Nightmare maps',
        detail:
          'Red star, largest label and a dark red background; rare tiers also get a red beam.',
        icons: iconsOf(SLOT_STYLES.mapT16),
        sounds: [],
      },
      {
        id: 'fragments',
        title: 'Map fragments',
        detail: 'Yellow moon, no alert.',
        icons: iconsOf(SLOT_STYLES.fragment, SLOT_STYLES.bossFragment),
        sounds: [],
      },
    ],
  },
  {
    title: 'Gear',
    rows: [
      {
        id: 'gear-weapon',
        title: 'Rare weapons',
        detail: 'Yellow kite and alert 1; item level 86+ gets a larger label.',
        icons: iconsOf(SLOT_STYLES.weapon),
        sounds: [1],
      },
      {
        id: 'gear-armour',
        title: 'Rare armour',
        detail: 'Yellow square and alert 2.',
        icons: iconsOf(SLOT_STYLES.armour),
        sounds: [2],
      },
      {
        id: 'gear-accessory',
        title: 'Rare jewellery',
        detail: 'Yellow circle and alert 3.',
        icons: iconsOf(SLOT_STYLES.accessory),
        sounds: [3],
      },
      {
        id: 'gear-links',
        title: 'Links and sockets',
        detail: 'Green star and alert 2 for 4+ links and six sockets.',
        icons: iconsOf(SLOT_STYLES.link),
        sounds: [2],
      },
      {
        id: 'gear-quiet',
        title: 'Normal and magic gear',
        detail: 'No icon and no alert; the label still shows.',
        icons: [],
        sounds: [],
      },
    ],
  },
  {
    title: 'Jewels and flasks',
    rows: [
      {
        id: 'jewel-rare',
        title: 'Rare jewels',
        detail: 'No icon or alert; the label grows with item level.',
        icons: [],
        sounds: [],
      },
      {
        id: 'jewel-build',
        title: "The build's abyss jewel",
        detail: 'Pink star and alert 3.',
        icons: [{ size: 2, color: 'Pink', shape: 'Star' }],
        sounds: [3],
      },
      {
        id: 'jewel-cluster',
        title: 'Cluster jewels',
        detail: 'Green hexagon, no alert.',
        icons: [{ size: 1, color: 'Green', shape: 'Hexagon' }],
        sounds: [],
      },
      {
        id: 'flask-magic',
        title: 'Magic flasks',
        detail: 'Blue triangle, no alert; white flasks have no icon either.',
        icons: iconsOf(SLOT_STYLES.flask),
        sounds: [],
      },
      {
        id: 'flask-quality',
        title: 'Quality flasks',
        detail: 'Cyan triangle and alert 3 at 20% quality or more.',
        icons: iconsOf(SLOT_STYLES.flaskQuality),
        sounds: [3],
      },
      {
        id: 'flask-unique',
        title: 'Unique flasks',
        detail: 'Orange triangle and alert 4.',
        icons: iconsOf(SLOT_STYLES.uniqueFlask),
        sounds: [4],
      },
    ],
  },
  {
    title: 'Uniques',
    rows: [
      {
        id: 'unique',
        title: 'Any unique',
        detail: 'Orange star and alert 4; six-linked uniques get a larger label.',
        icons: iconsOf(SLOT_STYLES.unique, SLOT_STYLES.uniqueJewel),
        sounds: [4],
      },
      {
        id: 'unique-high',
        title: 'High-value and boss uniques',
        detail: 'Same orange star, but the loudest alert and a larger label.',
        icons: iconsOf(SLOT_STYLES.uniqueHigh, SLOT_STYLES.bossUnique),
        sounds: [6],
      },
      {
        id: 'unique-map',
        title: 'Unique maps',
        detail: 'Orange star and alert 4.',
        icons: iconsOf(SLOT_STYLES.uniqueMap),
        sounds: [4],
      },
    ],
  },
  {
    title: 'Always shown',
    rows: [
      {
        id: 'quest',
        title: 'Quest items',
        detail: 'Green pentagon and alert 1, whatever the preset.',
        icons: [{ size: 1, color: 'Green', shape: 'Pentagon' }],
        sounds: [1],
      },
      {
        id: 'veiled',
        title: 'Veiled items',
        detail: 'Pink kite and alert 3.',
        icons: [{ size: 1, color: 'Pink', shape: 'Kite' }],
        sounds: [3],
      },
      {
        id: 'league',
        title: 'League drops',
        detail: 'Coral-red moon and alert 4, e.g. Viscera.',
        icons: iconsOf(SLOT_STYLES.league),
        sounds: [4],
      },
    ],
  },
];
