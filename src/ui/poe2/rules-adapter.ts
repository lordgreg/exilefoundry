import type { Range, Rule, Style } from '../../core/filter/types.ts';
import type {
  Poe2Condition,
  Poe2Rule,
  Poe2StyleAction,
} from '../../core/filter/poe2/types.ts';
import {
  isPoe2DefenceTag,
  poe2DefenceTagForConditions,
} from '../../core/filter/poe2/defence.ts';
import {
  getPoe2CandidateAppearance,
  POE2_CANDIDATE_APPEARANCES,
} from '../../core/filter/poe2/appearance.ts';
import type { Poe2PresetRuleMeta } from '../../core/filter/poe2/presets.ts';
import type { PreviewItem } from '../../core/preview/match.ts';
import { parsePoe2ClipboardText } from '../../core/demo/poe2/parse-clipboard.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';
import type { Poe2MyRule } from './poe2-rules-model.ts';

function stable(value: unknown): string {
  return JSON.stringify(value);
}

function color(values: readonly number[]): [number, number, number, number] {
  return [
    values[0] ?? 255,
    values[1] ?? 255,
    values[2] ?? 255,
    values[3] ?? 255,
  ];
}

export function styleFromPoe2(actions: readonly Poe2StyleAction[]): Style | undefined {
  if (actions.length === 0) return undefined;
  const style: Style = {};
  for (const action of actions) {
    switch (action.action) {
      case 'SetTextColor':
        style.textColor = color(action.values);
        break;
      case 'SetBorderColor':
        style.borderColor = color(action.values);
        break;
      case 'SetBackgroundColor':
        style.backgroundColor = color(action.values);
        break;
      case 'SetFontSize':
        style.fontSize = action.values[0];
        break;
      case 'PlayAlertSound':
        style.alertSound = action.values[0] as Style['alertSound'];
        style.alertVolume = action.values[1];
        break;
      case 'PlayEffect':
        style.playEffect = action.values[0] as Style['playEffect'];
        break;
      case 'MinimapIcon':
        style.minimapIcon = {
          size: action.values[0],
          color: action.values[1] as NonNullable<Style['minimapIcon']>['color'],
          shape: action.values[2] as NonNullable<Style['minimapIcon']>['shape'],
        };
        break;
    }
  }
  return Object.keys(style).length > 0 ? style : undefined;
}

export function styleToPoe2(style: Style | undefined): Poe2StyleAction[] {
  if (!style) return [];
  const actions: Poe2StyleAction[] = [];
  if (style.textColor) actions.push({ action: 'SetTextColor', values: [...style.textColor] as [number, number, number, number] });
  if (style.borderColor) actions.push({ action: 'SetBorderColor', values: [...style.borderColor] as [number, number, number, number] });
  if (style.backgroundColor) actions.push({ action: 'SetBackgroundColor', values: [...style.backgroundColor] as [number, number, number, number] });
  if (style.fontSize !== undefined) actions.push({ action: 'SetFontSize', values: [style.fontSize] });
  if (typeof style.alertSound === 'number') {
    actions.push({ action: 'PlayAlertSound', values: [style.alertSound, style.alertVolume ?? 300] });
  }
  if (style.playEffect) actions.push({ action: 'PlayEffect', values: [style.playEffect as never] });
  if (style.minimapIcon) {
    actions.push({
      action: 'MinimapIcon',
      values: [style.minimapIcon.size, style.minimapIcon.color as never, style.minimapIcon.shape as never],
    });
  }
  return actions;
}

function range(condition: Extract<Poe2Condition, { operator: '<=' | '>=' }>) {
  return condition.operator === '>='
    ? { min: condition.value }
    : { max: condition.value };
}

function unsupportedCondition(condition: Poe2Condition): boolean {
  return condition.condition === 'GemLevel';
}

function describePoe2Rule(rule: Poe2Rule): string {
  const targets = rule.conditions.map((condition) =>
    condition.condition === 'Class' || condition.condition === 'BaseType'
      ? condition.value
      : `${condition.condition} ${condition.operator} ${condition.value}`,
  );
  return `${rule.action} ${targets.join(', ') || 'any item'}`;
}

/** Converts a compiled PoE 2 preset rule into the shared editor model. */
export function ruleFromPoe2(
  rule: Poe2Rule,
  index: number,
  meta?: Poe2PresetRuleMeta,
): Rule {
  const mapped: Rule = {
    action: rule.action,
    id: `poe2-preset-${index}`,
    section: meta?.section ?? 'custom',
    ...(rule.continue ? { continue: true } : {}),
    ...(styleFromPoe2(rule.styles) ? { style: styleFromPoe2(rule.styles) } : {}),
  };
  const unsupported: string[] = [];
  const defenceTag = poe2DefenceTagForConditions(rule.conditions);
  if (defenceTag) mapped.defence = defenceTag;
  for (const condition of rule.conditions) {
    switch (condition.condition) {
      case 'BaseArmour':
      case 'BaseEvasion':
      case 'BaseEnergyShield':
        if (!defenceTag) {
          unsupported.push(
            `${condition.condition} ${condition.operator} ${condition.value}`,
          );
        }
        break;
      case 'Class':
        mapped.classNames = [...(mapped.classNames ?? []), condition.value];
        break;
      case 'BaseType':
        mapped.baseTypes = [...(mapped.baseTypes ?? []), condition.value];
        break;
      case 'Rarity':
        mapped.rarity = condition.value;
        break;
      case 'ItemLevel':
        mapped.itemLevel = range(condition);
        break;
      case 'AreaLevel':
        mapped.areaLevel = range(condition);
        break;
      case 'StackSize':
        mapped.stackSize = range(condition);
        break;
      case 'Quality':
        mapped.quality = range(condition);
        break;
      case 'Sockets':
        mapped.sockets = range(condition);
        break;
      case 'LinkedSockets':
        mapped.linkedSockets = range(condition);
        break;
      case 'WaystoneTier':
        mapped.mapTier = range(condition);
        break;
      default:
        if (unsupportedCondition(condition)) {
          unsupported.push(
            `${condition.condition} ${condition.operator} ${condition.value}`,
          );
        }
    }
  }
  mapped.comment = meta?.comment ?? describePoe2Rule(rule);
  if (unsupported.length > 0) {
    mapped.comment = `${mapped.comment} - PoE 2 condition not editable here: ${unsupported.join(', ')}`;
  }
  return mapped;
}

const MY_RULE_RANGE_KEYS = [
  'itemLevel',
  'areaLevel',
  'stackSize',
  'quality',
  'sockets',
  'linkedSockets',
  'mapTier',
] as const;

function compactRange(range: Range | undefined): Range | undefined {
  if (!range) return undefined;
  const next: Range = {};
  if (range.min !== undefined) next.min = range.min;
  if (range.max !== undefined) next.max = range.max;
  return next.min === undefined && next.max === undefined ? undefined : next;
}

export function ruleFromPoe2MyRule(rule: Poe2MyRule, index: number): Rule {
  const actions = rule.appearance ? getPoe2CandidateAppearance(rule.appearance) : undefined;
  const style =
    rule.action === 'Show'
      ? rule.style ?? (actions ? styleFromPoe2(actions) : undefined)
      : undefined;
  return {
    action: rule.action,
    id: `poe2-my-${index}`,
    section: 'custom',
    ...(rule.comment?.trim() ? { comment: rule.comment } : {}),
    ...(rule.Class ? { classNames: [rule.Class] } : {}),
    ...(rule.BaseType ? { baseTypes: [rule.BaseType] } : {}),
    ...(isPoe2DefenceTag(rule.defence) ? { defence: rule.defence } : {}),
    ...(rule.rarity ? { rarity: rule.rarity } : {}),
    ...Object.fromEntries(
      MY_RULE_RANGE_KEYS.flatMap((key) =>
        rule[key] ? [[key, rule[key]]] : [],
      ),
    ),
    ...(rule.continue ? { continue: true } : {}),
    ...(rule.disabled ? { disabled: true } : {}),
    ...(style ? { style } : {}),
  };
}

function appearanceForStyle(style: Style | undefined): Poe2MyRule['appearance'] | undefined | null {
  if (!style) return undefined;
  const actions = styleToPoe2(style);
  const match = POE2_CANDIDATE_APPEARANCES.find(
    (candidate) => stable(candidate.styles) === stable(actions),
  );
  return match?.id ?? null;
}

function rulesToPoe2MyRules(rules: readonly Rule[]): {
  rules: Poe2MyRule[];
  error?: string;
} {
  const out: Poe2MyRule[] = [];
  for (const rule of rules) {
    if (rule.chips?.length) {
      return { rules: [], error: 'PoE 2 My rules do not support quick chips.' };
    }
    const classes = rule.classNames ?? [];
    const bases = rule.baseTypes ?? [];
    const ranges = Object.fromEntries(
      MY_RULE_RANGE_KEYS.flatMap((key) => {
        const range = compactRange(rule[key]);
        return range ? [[key, range]] : [];
      }),
    );
    if (
      classes.length === 0 &&
      bases.length === 0 &&
      rule.defence === undefined &&
      rule.rarity === undefined &&
      Object.keys(ranges).length === 0
    ) {
      return {
        rules: [],
        error: 'A PoE 2 My rule needs a Class, BaseType, defence tag, rarity or range condition.',
      };
    }
    const appearance =
      rule.action === 'Hide' ? undefined : appearanceForStyle(rule.style);
    const style =
      rule.action === 'Show' && rule.style && appearance === null
        ? rule.style
        : undefined;
    const comment = rule.comment?.trim();
    const classOptions = classes.length > 0 ? classes : [undefined];
    const baseOptions = bases.length > 0 ? bases : [undefined];
    for (const className of classOptions) {
      for (const baseType of baseOptions) {
        const candidate: Poe2MyRule = {
          action: rule.action,
          ...(className ? { Class: className } : {}),
          ...(baseType ? { BaseType: baseType } : {}),
          ...(isPoe2DefenceTag(rule.defence) ? { defence: rule.defence } : {}),
          ...(rule.rarity ? { rarity: rule.rarity } : {}),
          ...(ranges as Partial<Record<(typeof MY_RULE_RANGE_KEYS)[number], Range>>),
          ...(rule.continue ? { continue: true } : {}),
          ...(rule.disabled ? { disabled: true } : {}),
          ...(comment ? { comment } : {}),
          ...(style ? { style } : {}),
          ...(appearance ? { appearance } : {}),
        };
        const validation = validatePoe2MyRules([candidate]);
        if (!validation.ok) {
          return { rules: [], error: validation.errors.join('; ') };
        }
        out.push(candidate);
      }
    }
  }
  return { rules: out };
}

export function poe2CustomRulesToRules(
  rules: readonly Record<string, unknown>[],
): Rule[] {
  return rules.map((rule, index) => ruleFromPoe2MyRule(rule as Poe2MyRule, index));
}

export function rulesToPoe2CustomRules(
  rules: readonly Rule[],
): { rules: Record<string, unknown>[]; error?: string } {
  const result = rulesToPoe2MyRules(rules);
  return result.error
    ? { rules: [], error: result.error }
    : { rules: result.rules as unknown as Record<string, unknown>[] };
}

export function poe2PresetRulesToRules(
  rules: readonly Poe2Rule[],
  meta: readonly Poe2PresetRuleMeta[] = [],
): Rule[] {
  return rules.map((rule, index) => ruleFromPoe2(rule, index, meta[index]));
}

export function parsePoe2PreviewItem(
  text: string,
  options: { areaLevel?: number } = {},
): PreviewItem[] {
  return parsePoe2ClipboardText(text).flatMap(({ item, usable }) => {
    if (!usable) return [];
    const rarity = item.rarity === 'Magic' || item.rarity === 'Rare' || item.rarity === 'Unique'
      ? item.rarity
      : item.rarity === 'Normal'
        ? 'Normal'
        : 'Normal';
    return [{
      id: 'poe2-test-item',
      name: item.baseType ?? item.className ?? 'Item',
      itemClass: item.className ?? '',
      baseType: item.baseType ?? '',
      rarity,
      ...(item.itemLevel !== undefined ? { itemLevel: item.itemLevel } : {}),
      ...(options.areaLevel !== undefined ? { areaLevel: options.areaLevel } : {}),
      ...(item.stackSize !== undefined ? { stackSize: item.stackSize } : {}),
      ...(item.waystoneTier !== undefined ? { mapTier: item.waystoneTier } : {}),
      ...(item.baseArmour !== undefined ? { baseArmour: item.baseArmour } : {}),
      ...(item.baseEvasion !== undefined ? { baseEvasion: item.baseEvasion } : {}),
      ...(item.baseEnergyShield !== undefined
        ? { baseEnergyShield: item.baseEnergyShield }
        : {}),
    }];
  });
}
