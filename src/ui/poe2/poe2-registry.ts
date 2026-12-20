import registry from '../../core/data/poe2-registry.json';
import evidence from '../../core/data/poe2-registry-review.json';
import {
  isPoe2ItemBaseName,
  poe2BaseItem,
  poe2BaseItemNames,
} from '../../core/data/poe2-items.ts';
import { isPoe2CandidateAppearance } from '../../core/filter/poe2/appearance.ts';
import { isPoe2DefenceTag } from '../../core/filter/poe2/defence.ts';
import { validatePoe2Condition } from '../../core/filter/poe2/validation.ts';
import type { Poe2Condition } from '../../core/filter/poe2/types.ts';

export interface Poe2Registry {
  classes: readonly string[];
  bases: readonly string[];
  /** Reviewed bases grouped by their filter item class for the rule editor. */
  basesByClass: Readonly<Record<string, readonly string[]>>;
  /** Names with a positive target-client match, not merely load acceptance. */
  matched: readonly string[];
}

const ITEM_CLASS_TO_FILTER_CLASS: Readonly<Record<string, string>> = {
  Amulet: 'Amulets',
  Belt: 'Belts',
  'Body Armour': 'Body Armours',
  Boots: 'Boots',
  Bow: 'Bows',
  Buckler: 'Bucklers',
  Charm: 'Charms',
  Claw: 'Claws',
  CrestShield: 'Crest Shields',
  Crossbow: 'Crossbows',
  Currency: 'Stackable Currency',
  Dagger: 'Daggers',
  DelveSocketableCurrency: 'Stackable Currency',
  DivinationCard: 'Divination Cards',
  Flail: 'Flails',
  Focus: 'Foci',
  Gloves: 'Gloves',
  Helmet: 'Helmets',
  IncubatorStackable: 'Stackable Currency',
  Jewel: 'Jewels',
  LifeFlask: 'Life Flasks',
  ManaFlask: 'Mana Flasks',
  Map: 'Waystones',
  MapFragment: 'Map Fragments',
  'One Hand Axe': 'One Hand Axes',
  'One Hand Mace': 'One Hand Maces',
  'One Hand Sword': 'One Hand Swords',
  Quarterstaff: 'Quarterstaves',
  QuestItem: 'Quest Items',
  Quiver: 'Quivers',
  Relic: 'Relics',
  Ring: 'Rings',
  Sceptre: 'Sceptres',
  SoulCore: 'Augment',
  Spear: 'Spears',
  Staff: 'Staves',
  StackableCurrency: 'Stackable Currency',
  Targe: 'Targes',
  Talisman: 'Talismans',
  TowerAugmentation: 'Augment',
  TowerShield: 'Tower Shields',
  TrapTool: 'Traps',
  'Two Hand Axe': 'Two Hand Axes',
  'Two Hand Mace': 'Two Hand Maces',
  'Two Hand Sword': 'Two Hand Swords',
  UncutReservationGemStackable: 'Uncut Spirit Gems',
  UncutReservationGem_OLD: 'Uncut Spirit Gems',
  UncutSkillGemStackable: 'Uncut Skill Gems',
  UncutSkillGem_OLD: 'Uncut Skill Gems',
  UncutSupportGemStackable: 'Uncut Support Gems',
  UncutSupportGem_OLD: 'Uncut Support Gems',
  Wand: 'Wands',
  Warstaff: 'Quarterstaves',
};

const COMPLETE_BASE_NAMES = [...new Set([
  ...poe2BaseItemNames(),
  ...registry.bases,
])].sort((a, b) => a.localeCompare(b));

function buildBasesByClass(): Record<string, readonly string[]> {
  const grouped = new Map<string, string[]>();
  for (const name of COMPLETE_BASE_NAMES) {
    const item = poe2BaseItem(name);
    const internalClass = item?.artClass ?? item?.itemClass;
    const filterClass = internalClass
      ? ITEM_CLASS_TO_FILTER_CLASS[internalClass] ?? internalClass
      : undefined;
    const group = filterClass ?? 'Other';
    const list = grouped.get(group) ?? [];
    list.push(name);
    grouped.set(group, list);
  }
  return Object.fromEntries(
    [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([group, bases]) => [
        group,
        [...bases].sort((a, b) => a.localeCompare(b)),
      ]),
  );
}

const basesByClass = buildBasesByClass();

const matched = [
  ...evidence.classes
    .filter(({ clientMatch }) => clientMatch === 'matched')
    .map(({ name }) => name),
  ...evidence.bases
    .filter(({ clientMatch }) => clientMatch === 'matched')
    .map(({ name }) => name),
];

/**
 * Returns the reviewed PoE 2 filter registry (classes and base types).
 * `matched` narrows that list to names with a positive target-client match;
 * wiki-derived entries are load-unverified and labelled as such by the
 * candidate compiler.
 */
export function getPoe2Registry(): Poe2Registry {
  return {
    classes: registry.classes,
    bases: COMPLETE_BASE_NAMES,
    basesByClass,
    matched,
  };
}

/**
 * Validates that a Class name is in the reviewed registry.
 */
export function isValidPoe2Class(name: string): boolean {
  return registry.classes.includes(name);
}

/**
 * Validates that a BaseType name is in the reviewed registry.
 */
export function isValidPoe2BaseType(name: string): boolean {
  return registry.bases.includes(name) || isPoe2ItemBaseName(name);
}

/**
 * Validates a single PoE 2 My Rule. A rule needs at least one target or
 * condition and may also carry an exact reviewed appearance.
 */
export interface Poe2RuleValidation {
  ok: boolean;
  message?: string;
}

const MY_RULE_RANGES: Readonly<Record<string, Poe2Condition['condition']>> = {
  itemLevel: 'ItemLevel',
  areaLevel: 'AreaLevel',
  stackSize: 'StackSize',
  quality: 'Quality',
  sockets: 'Sockets',
  linkedSockets: 'LinkedSockets',
  mapTier: 'WaystoneTier',
};

const MY_RULE_RARITIES = new Set(['Normal', 'Magic', 'Rare', 'Unique']);
const STYLE_COLORS = new Set([
  'Red', 'Green', 'Blue', 'Brown', 'White', 'Yellow',
  'Cyan', 'Grey', 'Orange', 'Pink', 'Purple',
]);
const STYLE_SHAPES = new Set([
  'Circle', 'Diamond', 'Hexagon', 'Square', 'Star',
  'Triangle', 'Kite', 'Moon', 'Pentagon',
]);

function isStyleColor(value: unknown): boolean {
  return Array.isArray(value) &&
    (value.length === 3 || value.length === 4) &&
    value.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255);
}

function hasOnlyKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(record).every((key) => keys.includes(key));
}

function validMyRuleStyle(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const style = value as Record<string, unknown>;
  if (!hasOnlyKeys(style, [
    'textColor', 'borderColor', 'backgroundColor', 'fontSize',
    'alertSound', 'alertVolume', 'playEffect', 'minimapIcon',
  ])) return false;
  if (
    (style.textColor !== undefined && !isStyleColor(style.textColor)) ||
    (style.borderColor !== undefined && !isStyleColor(style.borderColor)) ||
    (style.backgroundColor !== undefined && !isStyleColor(style.backgroundColor))
  ) return false;
  if (
    style.fontSize !== undefined &&
    !(Number.isInteger(style.fontSize) && (style.fontSize as number) >= 0 &&
      (style.fontSize as number) <= 999)
  ) return false;
  if (
    style.alertSound !== undefined &&
    !(
      style.alertSound === 'None' ||
      (Number.isInteger(style.alertSound) && (style.alertSound as number) >= 1 &&
        (style.alertSound as number) <= 16)
    )
  ) return false;
  if (
    style.alertVolume !== undefined &&
    !(Number.isInteger(style.alertVolume) && (style.alertVolume as number) >= 0 &&
      (style.alertVolume as number) <= 300)
  ) return false;
  if (
    style.playEffect !== undefined &&
    !(typeof style.playEffect === 'string' && STYLE_COLORS.has(style.playEffect))
  ) return false;
  if (style.minimapIcon !== undefined) {
    if (!style.minimapIcon || typeof style.minimapIcon !== 'object' ||
        Array.isArray(style.minimapIcon)) return false;
    const icon = style.minimapIcon as Record<string, unknown>;
    if (!hasOnlyKeys(icon, ['size', 'color', 'shape'])) return false;
    if (!(icon.size === 0 || icon.size === 1 || icon.size === 2)) return false;
    if (typeof icon.color !== 'string' || !STYLE_COLORS.has(icon.color)) return false;
    if (typeof icon.shape !== 'string' || !STYLE_SHAPES.has(icon.shape)) return false;
  }
  return true;
}

function validateMyRuleRange(
  key: string,
  value: unknown,
  condition: Poe2Condition['condition'],
): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return `${key} must be a min/max object.`;
  }
  const range = value as Record<string, unknown>;
  const extra = Object.keys(range).filter((entry) => entry !== 'min' && entry !== 'max');
  if (extra.length > 0) return `${key} has unsupported keys: ${extra.join(', ')}.`;
  if (range.min === undefined && range.max === undefined) {
    return `${key} must set a min or max value.`;
  }
  for (const [bound, operator] of [['min', '>='], ['max', '<=']] as const) {
    const raw = range[bound];
    if (raw === undefined) continue;
    const parsed = validatePoe2Condition({
      condition,
      operator,
      value: raw,
    });
    if (typeof parsed === 'string') return `${key}.${bound}: ${parsed}`;
  }
  return null;
}

export function validatePoe2MyRule(rule: Record<string, unknown>): Poe2RuleValidation {
  // Must be a plain object
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
    return { ok: false, message: 'Rule must be a plain object.' };
  }

  if (rule.action !== 'Show' && rule.action !== 'Hide') {
    return {
      ok: false,
      message: 'Action must be Show or Hide.',
    };
  }

  const hasClass = 'Class' in rule;
  const hasBaseType = 'BaseType' in rule;
  const hasDefence = 'defence' in rule;
  const rangeKeys = Object.keys(MY_RULE_RANGES).filter(
    (key) => rule[key] !== undefined,
  );
  const hasCondition =
    hasClass || hasBaseType || hasDefence || rule.rarity !== undefined || rangeKeys.length > 0;

  if (!hasCondition) {
    return {
      ok: false,
      message: 'Rule must have a Class, BaseType, rarity or range condition, or a defence tag.',
    };
  }

  // Validate the condition value
  if (hasClass) {
    const className = rule.Class;
    if (typeof className !== 'string' || className.trim() === '') {
      return { ok: false, message: 'Class must be a non-empty string.' };
    }
    if (!isValidPoe2Class(className)) {
      return { ok: false, message: `Class "${className}" is not in the reviewed PoE 2 registry.` };
    }
  }

  if (hasBaseType) {
    const baseType = rule.BaseType;
    if (typeof baseType !== 'string' || baseType.trim() === '') {
      return { ok: false, message: 'BaseType must be a non-empty string.' };
    }
    if (!isValidPoe2BaseType(baseType)) {
      return { ok: false, message: `BaseType "${baseType}" is not in the reviewed PoE 2 registry.` };
    }
  }

  if (hasDefence && !isPoe2DefenceTag(rule.defence)) {
    return {
      ok: false,
      message: `Defence "${String(rule.defence)}" is not a known base defence tag.`,
    };
  }

  if (rule.rarity !== undefined) {
    if (typeof rule.rarity !== 'string' || !MY_RULE_RARITIES.has(rule.rarity)) {
      return { ok: false, message: 'Rarity must be Normal, Magic, Rare or Unique.' };
    }
  }

  for (const key of rangeKeys) {
    const problem = validateMyRuleRange(key, rule[key], MY_RULE_RANGES[key]!);
    if (problem) return { ok: false, message: problem };
  }

  if (rule.continue !== undefined && typeof rule.continue !== 'boolean') {
    return { ok: false, message: 'Continue must be true or false.' };
  }

  if (rule.disabled !== undefined && typeof rule.disabled !== 'boolean') {
    return { ok: false, message: 'Disabled must be true or false.' };
  }

  if (rule.action === 'Hide' && 'appearance' in rule) {
    return { ok: false, message: 'Hide rules cannot have an appearance.' };
  }
  if ('style' in rule && !validMyRuleStyle(rule.style)) {
    return {
      ok: false,
      message: 'Style must contain valid text, border, background, font, sound or minimap values.',
    };
  }

  if (rule.comment !== undefined && typeof rule.comment !== 'string') {
    return { ok: false, message: 'Comment must be a string.' };
  }

  const allowedKeys = [
    'action',
    'Class',
    'BaseType',
    'defence',
    'rarity',
    'appearance',
    'style',
    'comment',
    'continue',
    'disabled',
    ...Object.keys(MY_RULE_RANGES),
  ];
  const extraKeys = Object.keys(rule).filter((key) => !allowedKeys.includes(key));
  if (extraKeys.length > 0) {
    return { ok: false, message: `Unsupported keys: ${extraKeys.join(', ')}. Only action, Class, BaseType, defence, rarity, range conditions, continue, a comment, a style, and an exact-probe appearance are allowed.` };
  }
  if ('appearance' in rule && !isPoe2CandidateAppearance(rule.appearance)) {
    return { ok: false, message: 'Appearance is not an exact reviewed PoE 2 probe variant.' };
  }

  return { ok: true };
}

/**
 * Result of validating a list of PoE 2 My Rules.
 * Valid rules are returned; invalid rules are rejected with per-rule diagnostics.
 * The original input is never mutated or silently coerced.
 */
export interface Poe2RulesValidationResult {
  ok: boolean;
  validRules: readonly Record<string, unknown>[];
  errors: readonly string[];
}

/**
 * Validates a list of PoE 2 My Rules against the reviewed registry.
 * Returns only the valid rules and a list of error messages for invalid ones.
 * This is the single shared validation used on save, load, encode, and decode.
 */
export function validatePoe2MyRules(
  rules: readonly Record<string, unknown>[]
): Poe2RulesValidationResult {
  const validRules: Record<string, unknown>[] = [];
  const errors: string[] = [];

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    const validation = validatePoe2MyRule(rule);
    if (validation.ok) {
      validRules.push(rule);
    } else {
      errors.push(`Rule ${i + 1}: ${validation.message}`);
    }
  }

  return {
    ok: errors.length === 0,
    validRules,
    errors,
  };
}
