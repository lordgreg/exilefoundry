import type { Poe2DefenceTag } from './poe2/defence.ts';

export type FilterAction = 'Show' | 'Hide';

export type RuleSection =
  | 'gear'
  | 'gems'
  | 'currency'
  | 'maps'
  | 'uniques'
  | 'quest'
  | 'veiled'
  | 'junk'
  | 'league'
  | 'custom';

/**
 * Category used by the rarity theme to pick a background colour. Text and
 * border colours still follow rarity; this only changes the backdrop.
 */
export type StyleKind =
  | 's-tier'
  | 'currency-top'
  | 'currency-mid'
  | 'currency-exalted'
  | 'currency-chaos'
  | 'essence'
  | 'vaal'
  | 'abyss-currency'
  | 'card'
  | 'card-top'
  | 'gem'
  | 'gem-xp'
  | 'gem-quality'
  | 'awakened-gem'
  | 'map'
  | 'map-white'
  | 'map-yellow'
  | 'map-red'
  | 'map-t16'
  | 'fragment'
  | 'unique'
  | 'unique-map'
  | 'unique-jewel'
  | 'unique-high'
  | 'unique-6l'
  | 'boss-unique'
  | 'boss-fragment'
  | 'jewel-best'
  | 'jewel'
  | 'jewel-build'
  | 'jewel-cluster'
  | 'jewel-other'
  | 'flask'
  | 'flask-quality'
  | 'link'
  | 'gear-high'
  | 'gold'
  | 'gold-plain'
  | 'league'
  | 'quest'
  | 'veiled'
  | 'chase'
  | 'divine'
  | 'signature-purple'
  | 'signature-ember';

/** Built-in Shaper voice lines that Path of Exile accepts as alert sounds. */
export type NamedAlertSound =
  | 'ShAlchemy'
  | 'ShBlessed'
  | 'ShChaos'
  | 'ShDivine'
  | 'ShExalted'
  | 'ShFusing'
  | 'ShGeneral'
  | 'ShMirror'
  | 'ShRegal'
  | 'ShVaal';

export type AlertSound = number | 'None' | NamedAlertSound;

export type Rarity = 'Normal' | 'Magic' | 'Rare' | 'Unique';

export type Color =
  | readonly [number, number, number]
  | readonly [number, number, number, number];

/** GGG's colour list for `MinimapIcon` and `PlayEffect`. */
export type MinimapColor =
  | 'Red'
  | 'Green'
  | 'Blue'
  | 'Brown'
  | 'White'
  | 'Yellow'
  | 'Cyan'
  | 'Grey'
  | 'Orange'
  | 'Pink'
  | 'Purple';

export type MinimapShape =
  | 'Circle'
  | 'Diamond'
  | 'Hexagon'
  | 'Square'
  | 'Star'
  | 'Triangle'
  | 'Kite'
  | 'Moon'
  | 'Pentagon';

export type EffectColor = MinimapColor;

export interface Style {
  textColor?: Color;
  borderColor?: Color;
  backgroundColor?: Color;
  /** 18-45 in game. */
  fontSize?: number;
  alertSound?: AlertSound;
  /** 0-300. */
  alertVolume?: number;
  minimapIcon?: {
    size: 0 | 1 | 2;
    color: MinimapColor;
    shape: MinimapShape;
  };
  playEffect?: EffectColor;
}

export interface Range {
  min?: number;
  max?: number;
}

export interface Rule {
  action: FilterAction;
  /** Stable identifier inside a generated or cloned rule set. */
  id?: string;
  /** Group used by the locked pane and the editor. */
  section?: RuleSection;
  /** Disabled rules are kept in a clone but skipped by emit and match. */
  disabled?: boolean;
  /** Chip ids used to build a custom rule, for editing and display. */
  chips?: string[];
  /** Category background used by the rarity theme. */
  styleKind?: StyleKind;
  comment?: string;
  classNames?: string[];
  baseTypes?: string[];
  /** PoE 2 base defence tag, compiled to BaseArmour/Evasion/EnergyShield conditions. */
  defence?: Poe2DefenceTag;
  /** Explicit mod names; the game matches a mod whose name contains the value. */
  hasExplicitMod?: string[];
  rarity?: Rarity;
  itemLevel?: Range;
  dropLevel?: Range;
  areaLevel?: Range;
  stackSize?: Range;
  quality?: Range;
  sockets?: Range;
  linkedSockets?: Range;
  /** Linked socket colours, e.g. "RGB" for the chromatic-orb recipe. */
  socketGroup?: string;
  mapTier?: Range;
  corrupted?: boolean;
  identified?: boolean;
  /** Keep matching subsequent blocks when this one matches. */
  continue?: boolean;
  style?: Style;
}

export const COLORS = {
  white: [255, 255, 255, 255],
  grey: [190, 190, 190, 255],
  gold: [217, 178, 106, 255],
  pink: [255, 110, 199, 255],
  brown: [201, 138, 74, 255],
  orange: [255, 166, 0, 255],
  red: [240, 90, 90, 255],
  purple: [190, 120, 255, 255],
  blue: [120, 180, 255, 255],
  cyan: [90, 220, 220, 255],
  green: [120, 230, 140, 255],
  yellow: [255, 255, 119, 255],
  nearBlack: [9, 9, 0, 255],
  divineGold: [255, 223, 0, 255],
  divineBorder: [255, 48, 48, 255],
  ember: [255, 138, 96, 255],
  gem: [27, 162, 155, 255],
  map: [226, 214, 176, 255],
  card: [176, 196, 222, 255],
  darkBrown: [40, 28, 12, 255],
  darkBlue: [10, 28, 48, 255],
  darkGreen: [8, 32, 18, 255],
  darkPurple: [40, 10, 55, 255],
  darkRed: [55, 8, 8, 255],
  // Category backgrounds for the rarity theme. Dark enough for white text.
  chaseBg: [138, 10, 74, 255],
  sTier: [58, 11, 46, 255],
  jewelBest: [36, 16, 58, 255],
  cardBg: [10, 26, 51, 255],
  flaskBg: [6, 42, 26, 255],
  fragmentBg: [42, 30, 8, 255],
  gemBg: [6, 42, 42, 255],
  goldBg: [58, 42, 0, 255],
  jewelBg: [20, 26, 58, 255],
  leagueBg: [58, 22, 0, 255],
  black: [0, 0, 0, 255],
} as const satisfies Record<string, Color>;

export const SLOT_STYLES = {
  weapon: {
    textColor: COLORS.white,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.darkBrown,
    fontSize: 32,
    alertSound: 1,
    alertVolume: 300,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Kite' },
  },
  armour: {
    textColor: COLORS.white,
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.darkBlue,
    fontSize: 32,
    alertSound: 2,
    alertVolume: 220,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Square' },
  },
  accessory: {
    textColor: COLORS.white,
    borderColor: COLORS.green,
    backgroundColor: COLORS.darkGreen,
    fontSize: 32,
    alertSound: 3,
    alertVolume: 150,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Circle' },
  },
  jewel: {
    textColor: COLORS.white,
    borderColor: COLORS.green,
    backgroundColor: COLORS.jewelBg,
    fontSize: 32,
  },
  flask: {
    textColor: COLORS.white,
    borderColor: COLORS.green,
    backgroundColor: COLORS.flaskBg,
    fontSize: 32,
    alertSound: 3,
    alertVolume: 150,
    minimapIcon: { size: 1, color: 'Blue', shape: 'Triangle' },
  },
  uniqueFlask: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.flaskBg,
    fontSize: 32,
    alertSound: 4,
    alertVolume: 200,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Triangle' },
  },
  flaskQuality: {
    textColor: COLORS.blue,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.flaskBg,
    fontSize: 45,
    alertSound: 3,
    alertVolume: 200,
    minimapIcon: { size: 2, color: 'Cyan', shape: 'Triangle' },
  },
  link: {
    textColor: COLORS.white,
    borderColor: COLORS.green,
    backgroundColor: COLORS.darkGreen,
    fontSize: 45,
    alertSound: 2,
    alertVolume: 220,
    minimapIcon: { size: 2, color: 'Green', shape: 'Star' },
  },
  currencyTop: {
    textColor: COLORS.white,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldBg,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Yellow', shape: 'Star' },
  },
  currencyMid: {
    textColor: COLORS.white,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldBg,
    fontSize: 38,
    alertSound: 5,
    alertVolume: 220,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Diamond' },
  },
  currencyExalted: {
    textColor: COLORS.yellow,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.darkBrown,
    fontSize: 45,
    alertSound: 7,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Yellow', shape: 'Star' },
  },
  currencyChaos: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.darkBrown,
    fontSize: 45,
    alertSound: 8,
    alertVolume: 220,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Diamond' },
    playEffect: 'Orange',
  },
  signaturePurple: {
    textColor: COLORS.white,
    borderColor: COLORS.purple,
    backgroundColor: COLORS.darkPurple,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Purple', shape: 'Star' },
    playEffect: 'Purple',
  },
  signatureEmber: {
    textColor: COLORS.white,
    borderColor: COLORS.ember,
    backgroundColor: COLORS.darkBrown,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
    playEffect: 'Red',
  },
  essence: {
    textColor: COLORS.purple,
    borderColor: COLORS.purple,
    backgroundColor: COLORS.darkPurple,
    fontSize: 38,
    alertSound: 4,
    alertVolume: 180,
    minimapIcon: { size: 1, color: 'Purple', shape: 'Hexagon' },
  },
  vaal: {
    textColor: COLORS.red,
    borderColor: COLORS.red,
    backgroundColor: COLORS.darkRed,
    fontSize: 38,
    alertSound: 5,
    alertVolume: 200,
    minimapIcon: { size: 1, color: 'Red', shape: 'Diamond' },
  },
  league: {
    textColor: COLORS.ember,
    borderColor: COLORS.ember,
    backgroundColor: COLORS.leagueBg,
    fontSize: 38,
    alertSound: 4,
    alertVolume: 180,
    minimapIcon: { size: 1, color: 'Orange', shape: 'Moon' },
  },
  currencyLow: {
    textColor: COLORS.grey,
    borderColor: COLORS.gold,
    fontSize: 32,
    minimapIcon: { size: 0, color: 'Yellow', shape: 'Diamond' },
  },
  cardTop: {
    textColor: COLORS.card,
    borderColor: COLORS.card,
    backgroundColor: COLORS.cardBg,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Blue', shape: 'Star' },
  },
  card: {
    textColor: COLORS.card,
    borderColor: COLORS.card,
    backgroundColor: COLORS.cardBg,
    fontSize: 32,
    minimapIcon: { size: 0, color: 'Blue', shape: 'Hexagon' },
  },
  chase: {
    textColor: COLORS.white,
    borderColor: COLORS.pink,
    backgroundColor: COLORS.chaseBg,
    fontSize: 45,
    minimapIcon: { size: 2, color: 'Pink', shape: 'Star' },
  },
  divine: {
    textColor: COLORS.nearBlack,
    borderColor: COLORS.divineBorder,
    backgroundColor: COLORS.divineGold,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Yellow', shape: 'Star' },
  },
  gem: {
    textColor: COLORS.cyan,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.gemBg,
    fontSize: 32,
    alertSound: 8,
    alertVolume: 180,
    minimapIcon: { size: 0, color: 'Cyan', shape: 'Hexagon' },
  },
  gemXp: {
    textColor: COLORS.cyan,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.gemBg,
    fontSize: 45,
    alertSound: 8,
    alertVolume: 220,
    minimapIcon: { size: 2, color: 'Cyan', shape: 'Star' },
  },
  gemQuality: {
    textColor: COLORS.cyan,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.gemBg,
    fontSize: 45,
    alertSound: 8,
    alertVolume: 200,
    minimapIcon: { size: 1, color: 'Cyan', shape: 'Hexagon' },
  },
  unique: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.darkBrown,
    fontSize: 32,
    alertSound: 4,
    alertVolume: 200,
    minimapIcon: { size: 1, color: 'Orange', shape: 'Star' },
  },
  map: {
    textColor: COLORS.white,
    borderColor: COLORS.blue,
    fontSize: 32,
    minimapIcon: { size: 1, color: 'White', shape: 'Moon' },
  },
  mapWhite: {
    textColor: COLORS.white,
    borderColor: COLORS.white,
    fontSize: 32,
    minimapIcon: { size: 1, color: 'White', shape: 'Moon' },
  },
  mapYellow: {
    textColor: COLORS.white,
    borderColor: COLORS.yellow,
    fontSize: 34,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Moon' },
  },
  mapRed: {
    textColor: COLORS.white,
    borderColor: COLORS.red,
    fontSize: 38,
    minimapIcon: { size: 1, color: 'Red', shape: 'Moon' },
  },
  mapT16: {
    textColor: COLORS.white,
    borderColor: COLORS.red,
    backgroundColor: COLORS.darkRed,
    fontSize: 45,
    minimapIcon: { size: 2, color: 'Red', shape: 'Star' },
  },
  fragment: {
    textColor: COLORS.gold,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.fragmentBg,
    fontSize: 32,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Moon' },
  },
  uniqueMap: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.darkBrown,
    fontSize: 45,
    alertSound: 4,
    alertVolume: 200,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
  },
  uniqueJewel: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.jewelBest,
    fontSize: 45,
    alertSound: 4,
    alertVolume: 200,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
  },
  uniqueHigh: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.sTier,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
  },
  unique6l: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.darkBrown,
    fontSize: 45,
    alertSound: 4,
    alertVolume: 200,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
  },
  awakenedGem: {
    textColor: COLORS.cyan,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.gemBg,
    fontSize: 45,
    alertSound: 8,
    alertVolume: 220,
    minimapIcon: { size: 2, color: 'Cyan', shape: 'Star' },
    playEffect: 'Cyan',
  },
  bossUnique: {
    textColor: COLORS.orange,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.sTier,
    fontSize: 45,
    alertSound: 6,
    alertVolume: 300,
    minimapIcon: { size: 2, color: 'Orange', shape: 'Star' },
  },
  bossFragment: {
    textColor: COLORS.gold,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.fragmentBg,
    fontSize: 45,
    minimapIcon: { size: 1, color: 'Yellow', shape: 'Moon' },
  },
} satisfies Record<string, Style>;
