import { type Color, type Rarity, type Rule, type Style, type StyleKind } from './types.ts';

export type ThemeId =
  | 'rarity'
  | 'contrast'
  | 'muted'
  | 'catppuccin'
  | 'dracula'
  | 'nord'
  | 'solarized-dark'
  | 'tokyo-night';

/** Rarity is the base every other theme recolours. */
export const DEFAULT_THEME: ThemeId = 'rarity';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  hint: string;
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'rarity',
    label: 'Rarity',
    hint: 'Rarity text and borders, category backgrounds',
  },
  {
    id: 'contrast',
    label: 'High contrast',
    hint: 'White labels, black background, louder text',
  },
  {
    id: 'muted',
    label: 'Muted',
    hint: 'Grey labels, no sounds or minimap icons',
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    hint: 'Catppuccin Mocha palette',
  },
  {
    id: 'dracula',
    label: 'Dracula',
    hint: 'Dracula palette',
  },
  {
    id: 'nord',
    label: 'Nord',
    hint: 'Nord palette',
  },
  {
    id: 'solarized-dark',
    label: 'Solarized Dark',
    hint: 'Solarized dark palette',
  },
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    hint: 'Tokyo Night palette',
  },
];

const THEME_IDS = THEMES.map((theme) => theme.id);

/** Old share links and hashes used `classic` for the Rarity theme. */
const THEME_ALIASES: Record<string, ThemeId> = { classic: 'rarity' };

export function isThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === 'string' &&
    (THEME_IDS as readonly string[]).includes(value)
  );
}

/** Canonical id for anything a link, hash or share code may carry. */
export function coerceThemeId(value: unknown): ThemeId {
  if (isThemeId(value)) return value;
  if (typeof value === 'string' && Object.hasOwn(THEME_ALIASES, value)) {
    return THEME_ALIASES[value];
  }
  return DEFAULT_THEME;
}

/** StyleKinds that get a category background. Anything else keeps `base`. */
const BACKGROUND_KINDS: { kind: StyleKind; accent: AccentKey; weight: number }[] =
  [
    { kind: 's-tier', accent: 'unique', weight: 0.6 },
    { kind: 'jewel-best', accent: 'purple', weight: 0.6 },
    { kind: 'card', accent: 'card', weight: 0.22 },
    { kind: 'card-top', accent: 'card', weight: 0.6 },
    { kind: 'flask', accent: 'green', weight: 0.22 },
    { kind: 'flask-quality', accent: 'green', weight: 0.6 },
    { kind: 'fragment', accent: 'gold', weight: 0.22 },
    { kind: 'gem', accent: 'gem', weight: 0.22 },
    { kind: 'gem-xp', accent: 'gem', weight: 0.6 },
    { kind: 'gem-quality', accent: 'gem', weight: 0.6 },
    { kind: 'awakened-gem', accent: 'gem', weight: 0.6 },
    { kind: 'gold', accent: 'gold', weight: 0.22 },
    { kind: 'jewel', accent: 'magic', weight: 0.22 },
    { kind: 'jewel-build', accent: 'purple', weight: 0.6 },
    { kind: 'jewel-cluster', accent: 'magic', weight: 0.6 },
    { kind: 'jewel-other', accent: 'magic', weight: 0.22 },
    { kind: 'league', accent: 'league', weight: 0.35 },
    { kind: 'currency-top', accent: 'gold', weight: 0.22 },
    { kind: 'currency-exalted', accent: 'exalted', weight: 0.35 },
    { kind: 'currency-chaos', accent: 'chaos', weight: 0.35 },
    { kind: 'signature-purple', accent: 'purple', weight: 0.45 },
    { kind: 'signature-ember', accent: 'red', weight: 0.45 },
    { kind: 'essence', accent: 'purple', weight: 0.35 },
    { kind: 'vaal', accent: 'red', weight: 0.35 },
    { kind: 'abyss-currency', accent: 'green', weight: 0.28 },
    { kind: 'link', accent: 'gold', weight: 0.6 },
    { kind: 'gear-high', accent: 'gold', weight: 0.6 },
    { kind: 'map-t16', accent: 'mapRed', weight: 0.6 },
    { kind: 'unique-map', accent: 'unique', weight: 0.6 },
    { kind: 'unique-jewel', accent: 'purple', weight: 0.6 },
    { kind: 'unique-high', accent: 'unique', weight: 0.6 },
    { kind: 'unique-6l', accent: 'unique', weight: 0.6 },
    { kind: 'boss-unique', accent: 'unique', weight: 0.6 },
    { kind: 'boss-fragment', accent: 'gold', weight: 0.6 },
  ];

interface ThemeColors {
  currency: Color;
  card: Color;
  gem: Color;
  map: Color;
  mapWhite: Color;
  mapYellow: Color;
  mapRed: Color;
  mapT16: Color;
  unique: Color;
  gold: Color;
  purple: Color;
  green: Color;
  magic: Color;
  pink: Color;
  brown: Color;
  red: Color;
  exalted: Color;
  chaos: Color;
  league: Color;
}

type AccentKey = keyof ThemeColors;

interface ThemePalette {
  /** Backdrop for anything without a category background. */
  base: Color;
  rarity: Record<Rarity, Color>;
  colors: ThemeColors;
  quest: { text: Color; border: Color; background: Color };
  veiled: { text: Color; border: Color; background: Color };
  chase: { text: Color; border: Color; background: Color };
  divine: { text: Color; border: Color; background: Color };
  backgrounds: Partial<Record<StyleKind, Color>>;
}

/** Text/border/background triple for a category that ignores rarity colour. */
interface TintSpec {
  text: string;
  border: string;
  background?: string;
}

/** Human-readable palette description; colours are hex, resolved once. */
interface PaletteSpec {
  base: string;
  normal: string;
  magic: string;
  rare: string;
  unique: string;
  currency: string;
  card: string;
  gem: string;
  map: string;
  mapWhite?: string;
  mapYellow?: string;
  mapRed?: string;
  red: string;
  brown: string;
  pink: string;
  gold: string;
  purple: string;
  green: string;
  quest: TintSpec;
  veiled: TintSpec;
  chase: { text: string; border?: string; background: string };
  /** Divine defaults to the theme gold fill with the base colour as text. */
  divine?: { text?: string; border?: string; background?: string };
  /** Force every category background to one colour (contrast, muted). */
  flatBackgrounds?: string;
  /** Exact category backgrounds, preserving the Rarity look. */
  backgrounds?: Partial<Record<StyleKind, string>>;
}

function hex(value: string): Color {
  const n = Number.parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

/** Blend a bright accent into the theme base so text stays readable on it. */
function mix(base: Color, accent: Color, weight: number): Color {
  const at = (index: number) =>
    Math.round(base[index]! * (1 - weight) + accent[index]! * weight);
  return [at(0), at(1), at(2), 255];
}

function buildPalette(spec: PaletteSpec): ThemePalette {
  const base = hex(spec.base);
  const colors: ThemeColors = {
    currency: hex(spec.currency),
    card: hex(spec.card),
    gem: hex(spec.gem),
    map: hex(spec.map),
    mapWhite: hex(spec.mapWhite ?? spec.normal),
    mapYellow: hex(spec.mapYellow ?? spec.rare),
    mapRed: hex(spec.mapRed ?? spec.red),
    mapT16: hex(spec.mapRed ?? spec.red),
    unique: hex(spec.unique),
    gold: hex(spec.gold),
    purple: hex(spec.purple),
    green: hex(spec.green),
    magic: hex(spec.magic),
    pink: hex(spec.pink),
    brown: hex(spec.brown),
    red: hex(spec.red),
    exalted: mix(hex(spec.gold), hex(spec.unique), 0.3),
    chaos: mix(hex(spec.unique), hex(spec.red), 0.55),
    league: mix(hex(spec.red), hex(spec.pink), 0.3),
  };

  const backgrounds: Partial<Record<StyleKind, Color>> = {};
  for (const { kind, accent, weight } of BACKGROUND_KINDS) {
    const override = spec.backgrounds?.[kind];
    if (override) backgrounds[kind] = hex(override);
    else if (spec.flatBackgrounds) backgrounds[kind] = hex(spec.flatBackgrounds);
    else backgrounds[kind] = mix(base, colors[accent], weight);
  }

  const questBorder = hex(spec.quest.border);
  const veiledBorder = hex(spec.veiled.border);
  return {
    base,
    rarity: {
      Normal: hex(spec.normal),
      Magic: hex(spec.magic),
      Rare: hex(spec.rare),
      Unique: hex(spec.unique),
    },
    colors,
    quest: {
      text: hex(spec.quest.text),
      border: questBorder,
      background: spec.quest.background
        ? hex(spec.quest.background)
        : mix(base, questBorder, 0.32),
    },
    veiled: {
      text: hex(spec.veiled.text),
      border: veiledBorder,
      background: spec.veiled.background
        ? hex(spec.veiled.background)
        : mix(base, veiledBorder, 0.32),
    },
    chase: {
      text: hex(spec.chase.text),
      border: hex(spec.chase.border ?? spec.chase.text),
      background: hex(spec.chase.background),
    },
    divine: {
      text: hex(spec.divine?.text ?? spec.base),
      border: hex(spec.divine?.border ?? spec.divine?.text ?? spec.base),
      background: hex(spec.divine?.background ?? spec.gold),
    },
    backgrounds,
  };
}

const RARITY_PALETTE = buildPalette({
  base: '#000000',
  normal: '#ffffff',
  magic: '#78b4ff',
  rare: '#ffff77',
  unique: '#ffa600',
  currency: '#d9b26a',
  card: '#b0c4de',
  gem: '#1ba29b',
  map: '#e2d6b0',
  mapWhite: '#ffffff',
  mapYellow: '#ffe14d',
  mapRed: '#ff5c5c',
  red: '#ff5c5c',
  brown: '#c98a4a',
  pink: '#ff6ec7',
  gold: '#d9b26a',
  purple: '#be78ff',
  green: '#78e68c',
  quest: { text: '#ffffff', border: '#d9b26a', background: '#3a2600' },
  veiled: { text: '#ffb8f0', border: '#ff5cd6', background: '#2a0a24' },
  chase: {
    text: '#ffffff',
    border: '#ff6ec7',
    background: '#8a0a4a',
  },
  divine: {
    text: '#090900',
    border: '#ff3030',
    background: '#ffdf00',
  },
  backgrounds: {
    's-tier': '#8a1a4a',
    'jewel-best': '#5a1a8a',
    card: '#0a1a33',
    'card-top': '#1a4a7a',
    flask: '#062a1a',
    'flask-quality': '#0a6a2a',
    fragment: '#2a1e08',
    gem: '#062a2a',
    'gem-xp': '#0a6a6a',
    'gem-quality': '#0a6a6a',
    'awakened-gem': '#0a6a6a',
    gold: '#3a2a00',
    jewel: '#141a3a',
    'jewel-build': '#5a1a8a',
    'jewel-cluster': '#1a3a6a',
    'jewel-other': '#141a3a',
    'currency-top': '#3a2600',
    link: '#8a6a00',
    'gear-high': '#8a6a00',
    'map-t16': '#8a0a0a',
    'unique-map': '#8a4a00',
    'unique-jewel': '#5a1a8a',
    'unique-high': '#8a1a4a',
    'unique-6l': '#8a4a00',
    'boss-unique': '#8a1a4a',
    'boss-fragment': '#8a6a00',
  },
});

const CATPPUCCIN_PALETTE = buildPalette({
  base: '#1e1e2e',
  normal: '#cdd6f4',
  magic: '#89b4fa',
  rare: '#f9e2af',
  unique: '#fab387',
  currency: '#f9e2af',
  card: '#b4befe',
  gem: '#94e2d5',
  map: '#cdd6f4',
  mapWhite: '#cdd6f4',
  mapYellow: '#f9e2af',
  mapRed: '#f38ba8',
  red: '#f38ba8',
  brown: '#fab387',
  pink: '#f5c2e7',
  gold: '#f9e2af',
  purple: '#cba6f7',
  green: '#a6e3a1',
  quest: { text: '#cdd6f4', border: '#fab387' },
  veiled: { text: '#f5c2e7', border: '#f5a9e0' },
  chase: { text: '#ffffff', border: '#ea76cb', background: '#6a1a52' },
});

const DRACULA_PALETTE = buildPalette({
  base: '#282a36',
  normal: '#f8f8f2',
  magic: '#8be9fd',
  rare: '#f1fa8c',
  unique: '#ffb86c',
  currency: '#f1fa8c',
  card: '#bd93f9',
  gem: '#50fa7b',
  map: '#f8f8f2',
  mapWhite: '#f8f8f2',
  mapYellow: '#f1fa8c',
  mapRed: '#ff5555',
  red: '#ff5555',
  brown: '#ffb86c',
  pink: '#ff79c6',
  gold: '#f1fa8c',
  purple: '#bd93f9',
  green: '#50fa7b',
  quest: { text: '#f8f8f2', border: '#ffb86c' },
  veiled: { text: '#ffb8de', border: '#ff79c6' },
  chase: { text: '#ffffff', border: '#ff79c6', background: '#6a1a4a' },
});

const NORD_PALETTE = buildPalette({
  base: '#2e3440',
  normal: '#d8dee9',
  magic: '#81a1c1',
  rare: '#ebcb8b',
  unique: '#d08770',
  currency: '#ebcb8b',
  card: '#5e81ac',
  gem: '#8fbcbb',
  map: '#d8dee9',
  mapWhite: '#d8dee9',
  mapYellow: '#ebcb8b',
  mapRed: '#bf616a',
  red: '#bf616a',
  brown: '#d08770',
  pink: '#b48ead',
  gold: '#ebcb8b',
  purple: '#b48ead',
  green: '#a3be8c',
  quest: { text: '#eceff4', border: '#d08770' },
  veiled: { text: '#e3c2dc', border: '#b48ead' },
  chase: { text: '#ffffff', border: '#b48ead', background: '#4a2a3a' },
});

const SOLARIZED_PALETTE = buildPalette({
  base: '#002b36',
  normal: '#93a1a1',
  magic: '#268bd2',
  rare: '#b58900',
  unique: '#cb4b16',
  currency: '#b58900',
  card: '#6c71c4',
  gem: '#2aa198',
  map: '#839496',
  mapWhite: '#93a1a1',
  mapYellow: '#b58900',
  mapRed: '#dc322f',
  red: '#dc322f',
  brown: '#cb4b16',
  pink: '#d33682',
  gold: '#b58900',
  purple: '#d33682',
  green: '#859900',
  quest: { text: '#eee8d5', border: '#cb4b16' },
  veiled: { text: '#e8a0c8', border: '#d33682' },
  chase: { text: '#ffffff', border: '#d33682', background: '#6a1a42' },
  divine: { text: '#002b36', border: '#002b36', background: '#e0b43c' },
});

const TOKYO_PALETTE = buildPalette({
  base: '#1a1b26',
  normal: '#c0caf5',
  magic: '#7aa2f7',
  rare: '#e0af68',
  unique: '#ff9e64',
  currency: '#e0af68',
  card: '#bb9af7',
  gem: '#73daca',
  map: '#c0caf5',
  mapWhite: '#c0caf5',
  mapYellow: '#e0af68',
  mapRed: '#f7768e',
  red: '#f7768e',
  brown: '#ff9e64',
  pink: '#ff5c9e',
  gold: '#e0af68',
  purple: '#bb9af7',
  green: '#9ece6a',
  quest: { text: '#c0caf5', border: '#ff9e64' },
  veiled: { text: '#f5b8e0', border: '#ff5c9e' },
  chase: { text: '#ffffff', border: '#ff007c', background: '#6a0a3a' },
});

const CONTRAST_PALETTE = buildPalette({
  base: '#000000',
  normal: '#ffffff',
  magic: '#ffffff',
  rare: '#ffffff',
  unique: '#ffffff',
  currency: '#ffffff',
  card: '#ffffff',
  gem: '#ffffff',
  map: '#ffffff',
  red: '#ffffff',
  brown: '#ffffff',
  pink: '#ffffff',
  gold: '#ffffff',
  purple: '#ffffff',
  green: '#ffffff',
  quest: { text: '#ffffff', border: '#ffffff', background: '#000000' },
  veiled: { text: '#ffffff', border: '#ffffff', background: '#000000' },
  chase: { text: '#ffffff', border: '#ffffff', background: '#000000' },
  divine: { text: '#ffffff', border: '#ff3030', background: '#000000' },
  flatBackgrounds: '#000000',
});

const MUTED_PALETTE = buildPalette({
  base: '#000000',
  normal: '#bebebe',
  magic: '#bebebe',
  rare: '#bebebe',
  unique: '#bebebe',
  currency: '#bebebe',
  card: '#bebebe',
  gem: '#bebebe',
  map: '#bebebe',
  red: '#bebebe',
  brown: '#bebebe',
  pink: '#bebebe',
  gold: '#bebebe',
  purple: '#bebebe',
  green: '#bebebe',
  quest: { text: '#bebebe', border: '#bebebe', background: '#000000' },
  veiled: { text: '#bebebe', border: '#bebebe', background: '#000000' },
  chase: { text: '#bebebe', border: '#bebebe', background: '#000000' },
  divine: { text: '#bebebe', border: '#bebebe', background: '#000000' },
  flatBackgrounds: '#000000',
});

const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  rarity: RARITY_PALETTE,
  contrast: CONTRAST_PALETTE,
  muted: MUTED_PALETTE,
  catppuccin: CATPPUCCIN_PALETTE,
  dracula: DRACULA_PALETTE,
  nord: NORD_PALETTE,
  'solarized-dark': SOLARIZED_PALETTE,
  'tokyo-night': TOKYO_PALETTE,
};

interface ThemeModifier {
  fontBump?: number;
  fontSize?: number;
  stripMedia?: boolean;
}

const THEME_MODIFIERS: Partial<Record<ThemeId, ThemeModifier>> = {
  contrast: { fontBump: 2 },
  muted: { fontSize: 32, stripMedia: true },
};

function backgroundFor(rule: Rule, palette: ThemePalette): Color {
  return rule.styleKind && Object.hasOwn(palette.backgrounds, rule.styleKind)
    ? (palette.backgrounds[rule.styleKind] ?? palette.base)
    : palette.base;
}

function withColors(
  rule: Rule,
  text: Color,
  border: Color,
  background: Color,
): Rule {
  return {
    ...rule,
    style: {
      ...rule.style,
      textColor: text,
      borderColor: border,
      backgroundColor: background,
    },
  };
}

/** Rarity first; currencies, gems, maps and cards keep their category colour. */
function paintRule(rule: Rule, palette: ThemePalette): Rule {
  if (!rule.style || rule.action === 'Hide') return rule;

  const background = backgroundFor(rule, palette);

  switch (rule.styleKind) {
    case 'quest':
      return withColors(
        rule,
        palette.quest.text,
        palette.quest.border,
        palette.quest.background,
      );
    case 'veiled':
      return withColors(
        rule,
        palette.veiled.text,
        palette.veiled.border,
        palette.veiled.background,
      );
    case 'map-white':
      return withColors(rule, palette.rarity.Normal, palette.colors.mapWhite, background);
    case 'map-yellow':
      return withColors(rule, palette.rarity.Normal, palette.colors.mapYellow, background);
    case 'map-red':
    case 'map-t16':
      return withColors(rule, palette.rarity.Normal, palette.colors.mapRed, background);
    case 'unique':
    case 'unique-map':
    case 'unique-jewel':
    case 'unique-high':
    case 'unique-6l':
    case 'boss-unique':
    case 's-tier':
    case 'jewel-best':
      return withColors(rule, palette.colors.unique, palette.colors.unique, background);
    case 'jewel-build':
      return withColors(rule, palette.rarity.Normal, palette.colors.pink, background);
    case 'chase':
      return withColors(
        rule,
        palette.chase.text,
        palette.chase.border,
        palette.chase.background,
      );
    case 'divine':
      return withColors(
        rule,
        palette.divine.text,
        palette.divine.border,
        palette.divine.background,
      );
    case 'jewel-cluster':
    case 'jewel-other':
      return withColors(rule, palette.rarity.Normal, palette.colors.green, background);
    case 'currency-top':
    case 'currency-mid':
      return withColors(rule, palette.colors.currency, palette.colors.currency, background);
    case 'currency-exalted':
      return withColors(rule, palette.colors.exalted, palette.colors.exalted, background);
    case 'currency-chaos':
      return withColors(rule, palette.colors.chaos, palette.colors.chaos, background);
    case 'signature-purple':
      return withColors(rule, palette.colors.purple, palette.colors.purple, background);
    case 'signature-ember':
      return withColors(rule, palette.colors.red, palette.colors.red, background);
    case 'essence':
      return withColors(rule, palette.colors.purple, palette.colors.purple, background);
    case 'vaal':
      return withColors(rule, palette.colors.red, palette.colors.red, background);
    case 'abyss-currency':
      return withColors(rule, palette.colors.green, palette.colors.green, background);
    case 'card':
    case 'card-top':
      return withColors(rule, palette.colors.card, palette.colors.card, background);
    case 'gem':
    case 'gem-xp':
    case 'gem-quality':
    case 'awakened-gem':
      return withColors(rule, palette.colors.gem, palette.colors.gem, background);
    case 'fragment':
    case 'boss-fragment':
      return withColors(rule, palette.colors.gold, palette.colors.gold, background);
    case 'gold':
      return withColors(rule, palette.colors.gold, palette.colors.gold, background);
    case 'gold-plain':
      return rule;
    case 'league':
      return withColors(rule, palette.colors.league, palette.colors.league, background);
    case 'flask':
    case 'flask-quality':
    case 'link':
    case 'gear-high':
      if (rule.rarity) {
        const color = palette.rarity[rule.rarity];
        return withColors(rule, color, color, background);
      }
      return { ...rule, style: { ...rule.style, backgroundColor: background } };
  }

  switch (rule.section) {
    case 'currency':
      return rule.comment?.startsWith('Divination cards')
        ? withColors(rule, palette.colors.card, palette.colors.card, background)
        : withColors(
            rule,
            palette.colors.currency,
            palette.colors.currency,
            background,
          );
    case 'gems':
      return withColors(rule, palette.colors.gem, palette.colors.gem, background);
    case 'maps':
      return rule.comment === 'Map fragments'
        ? withColors(rule, palette.colors.gold, palette.colors.gold, background)
        : withColors(rule, palette.colors.map, palette.colors.map, background);
    case 'uniques':
      return withColors(
        rule,
        palette.colors.unique,
        palette.colors.unique,
        background,
      );
    case 'league':
      return withColors(rule, palette.colors.league, palette.colors.league, background);
    case 'custom': {
      // A custom rule's own colours are the user's choice; the theme only fills
      // what the rule leaves unset.
      if (!rule.style) return rule;
      const text =
        rule.style.textColor ??
        (rule.rarity ? palette.rarity[rule.rarity] : undefined);
      const border = rule.style.borderColor ?? text;
      const style = { ...rule.style };
      if (text) style.textColor = text;
      if (border) style.borderColor = border;
      style.backgroundColor = rule.style.backgroundColor ?? background;
      return { ...rule, style };
    }
    default:
      if (rule.rarity) {
        const color = palette.rarity[rule.rarity];
        return withColors(rule, color, color, background);
      }
      // The six-socket rule intentionally keeps its link highlight colour.
      return {
        ...rule,
        style: { ...rule.style, backgroundColor: background },
      };
  }
}

function applyModifier(rule: Rule, modifier: ThemeModifier | undefined): Rule {
  if (!rule.style || rule.action === 'Hide') return rule;

  if (modifier?.stripMedia) {
    const {
      alertSound: _alertSound,
      minimapIcon: _minimapIcon,
      playEffect: _playEffect,
      ...rest
    } = rule.style;
    return { ...rule, style: { ...rest, fontSize: modifier.fontSize ?? 32 } };
  }

  if (modifier?.fontSize !== undefined) {
    return { ...rule, style: { ...rule.style, fontSize: modifier.fontSize } };
  }

  if (modifier?.fontBump) {
    return {
      ...rule,
      style: {
        ...rule.style,
        fontSize: Math.min(45, (rule.style.fontSize ?? 40) + modifier.fontBump),
      },
    };
  }

  return rule;
}

export function applyTheme(rules: readonly Rule[], theme: ThemeId): Rule[] {
  const palette = THEME_PALETTES[theme];
  const modifier = THEME_MODIFIERS[theme];
  return rules.map((rule) => applyModifier(paintRule(rule, palette), modifier));
}

export type ThemeColorRole =
  | 'normal'
  | 'magic'
  | 'rare'
  | 'unique'
  | 'currency'
  | 'valuable-currency'
  | 'chase'
  | 'divine'
  | 'exalted'
  | 'chaos'
  | 'signature-purple'
  | 'signature-ember'
  | 'essence'
  | 'vaal'
  | 'league'
  | 'abyss'
  | 'gold'
  | 'card'
  | 'gem'
  | 'map'
  | 'map-white'
  | 'map-yellow'
  | 'map-red'
  | 'map-t16'
  | 'fragment'
  | 'quest'
  | 'equipment'
  | 'fallback';

/**
 * Read the authoritative PoE 1 painter's colors for shared preview surfaces
 * and PoE 2's local candidate adapter. Media and font modifiers are
 * deliberately excluded: changing a palette must not alter rule behavior.
 */
export function themeColors(
  theme: ThemeId,
  role: ThemeColorRole,
): Pick<Style, 'textColor' | 'borderColor' | 'backgroundColor'> {
  const rarity: Partial<Record<ThemeColorRole, Rarity>> = {
    normal: 'Normal',
    magic: 'Magic',
    rare: 'Rare',
    unique: 'Unique',
    equipment: 'Rare',
    fallback: 'Normal',
  };
  const roleRule: Partial<Record<ThemeColorRole, Pick<Rule, 'section' | 'styleKind' | 'comment'>>> = {
    currency: { section: 'currency' },
    abyss: { styleKind: 'abyss-currency' },
    gold: { styleKind: 'gold' },
    'valuable-currency': { styleKind: 'currency-top' },
    chase: { styleKind: 'chase' },
    divine: { styleKind: 'divine' },
    exalted: { styleKind: 'currency-exalted' },
    chaos: { styleKind: 'currency-chaos' },
    'signature-purple': { styleKind: 'signature-purple' },
    'signature-ember': { styleKind: 'signature-ember' },
    essence: { styleKind: 'essence' },
    vaal: { styleKind: 'vaal' },
    league: { styleKind: 'league' },
    card: { section: 'currency', comment: 'Divination cards' },
    gem: { section: 'gems' },
    map: { section: 'maps' },
    'map-white': { styleKind: 'map-white' },
    'map-yellow': { styleKind: 'map-yellow' },
    'map-red': { styleKind: 'map-red' },
    'map-t16': { styleKind: 'map-t16' },
    fragment: { styleKind: 'fragment' },
    quest: { styleKind: 'quest' },
    equipment: {},
    fallback: {},
  };
  const rule: Rule = {
    action: 'Show',
    ...roleRule[role],
    ...(rarity[role] ? { rarity: rarity[role] } : {}),
    style: {
      textColor: [255, 255, 255, 255],
      borderColor: [255, 255, 255, 255],
      backgroundColor: [0, 0, 0, 255],
    },
  };
  const painted = paintRule(rule, THEME_PALETTES[theme]).style!;
  return {
    textColor: painted.textColor,
    borderColor: painted.borderColor,
    backgroundColor: painted.backgroundColor,
  };
}

/** Palette-derived swatches; selectors never duplicate theme color values. */
export function themePreviewColors(theme: ThemeId): readonly Color[] {
  const palette = THEME_PALETTES[theme];
  return [
    palette.rarity.Normal,
    palette.rarity.Magic,
    palette.rarity.Rare,
    palette.rarity.Unique,
    palette.colors.currency,
    palette.colors.gem,
  ];
}

/** Enumerate the visual directives emitted by shared theme painting. */
export function allThemeStyleColors(): readonly Color[] {
  const colors = THEMES.flatMap(({ id }) =>
    (['normal', 'magic', 'rare', 'unique', 'currency', 'valuable-currency',
      'chase', 'divine', 'exalted', 'chaos', 'signature-purple',
      'signature-ember', 'essence', 'vaal', 'league', 'gold',
      'abyss', 'card', 'gem', 'map', 'map-white', 'map-yellow', 'map-red',
      'map-t16', 'fragment', 'quest', 'equipment', 'fallback'] as const)
      .flatMap((role) => {
        const colors = themeColors(id, role);
        return [colors.textColor, colors.borderColor, colors.backgroundColor]
          .filter((color): color is Color => color !== undefined);
      }),
  );
  return [...new Map(colors.map((color) => [color.join(','), color])).values()];
}
