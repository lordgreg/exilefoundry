import {
  getGameCapabilityContract,
  isCapabilityEnabled,
} from '../../games/capabilities.ts';
import type { CapabilityId } from '../../games/capabilities.ts';
import { isPoe2RegistryName } from './registry.ts';
import { isPoe2ItemBaseName } from '../../data/poe2-items.ts';
import type {
  Poe2Condition,
  Poe2Color,
  Poe2Filter,
  Poe2NumericConditionName,
  Poe2Policy,
  Poe2Result,
  Poe2Rule,
  Poe2Shape,
  Poe2StyleAction,
} from './types.ts';

const HEADER_LINE = /^# [A-Za-z0-9][A-Za-z0-9 ._:/=?&%+-]{0,16382}$/;
const COLORS = ['Red', 'Green', 'Blue', 'Brown', 'White', 'Yellow', 'Cyan', 'Grey', 'Orange', 'Pink', 'Purple'];
const SHAPES = ['Circle', 'Diamond', 'Hexagon', 'Square', 'Star', 'Triangle', 'Kite', 'Moon', 'Pentagon'];
const CAPABILITY: Record<Poe2Condition['condition'], CapabilityId> = {
  Class: 'class',
  BaseType: 'basetype',
  Rarity: 'rarity',
  WaystoneTier: 'map-tier',
  AreaLevel: 'area-level',
  ItemLevel: 'item-level',
  StackSize: 'stack-size',
  Quality: 'quality',
  GemLevel: 'gem-level',
  Sockets: 'sockets',
  LinkedSockets: 'linked-sockets',
  BaseArmour: 'base-armour',
  BaseEvasion: 'base-evasion',
  BaseEnergyShield: 'base-energy-shield',
};
const RARITIES = ['Normal', 'Magic', 'Rare', 'Unique'];
const NUMERIC_CONDITIONS = new Set([
  'WaystoneTier',
  'AreaLevel',
  'ItemLevel',
  'StackSize',
  'Quality',
  'GemLevel',
  'Sockets',
  'LinkedSockets',
  'BaseArmour',
  'BaseEvasion',
  'BaseEnergyShield',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Reflect.ownKeys(value).every((key) => {
    if (typeof key !== 'string' || !allowed.includes(key)) return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor !== undefined && 'value' in descriptor;
  });
}

function denseArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== 'string')) return false;
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !('value' in descriptor)) return false;
  }
  return true;
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function fail<T>(message: string, line = 0): Poe2Result<T> {
  return { ok: false, diagnostics: [{ line, message }], notices: [] };
}

export function validatePoe2Style(input: unknown): Poe2StyleAction | string {
  if (!isRecord(input) || !hasOnlyKeys(input, ['action', 'values']) ||
      typeof input.action !== 'string' || !denseArray(input.values)) {
    return 'Malformed style action';
  }
  const values = input.values;
  switch (input.action) {
    case 'SetFontSize':
      return values.length === 1 && integer(values[0], 0, 999)
        ? { action: input.action, values: [values[0]] }
        : 'SetFontSize requires one safe integer from 0 through 999';
    case 'SetTextColor':
    case 'SetBorderColor':
    case 'SetBackgroundColor':
      return (values.length === 3 || values.length === 4) &&
          values.every((value) => integer(value, 0, 255))
        ? { action: input.action, values: values as [number, number, number] | [number, number, number, number] }
        : `${input.action} requires three or four integers from 0 through 255`;
    case 'PlayAlertSound':
      return values.length === 2 && integer(values[0], 0, 999) && integer(values[1], 0, 999)
        ? { action: input.action, values: [values[0], values[1]] }
        : 'PlayAlertSound requires two safe integers from 0 through 999';
    case 'PlayEffect':
      return values.length === 1 && typeof values[0] === 'string' && COLORS.includes(values[0])
        ? { action: input.action, values: [values[0] as Poe2Color] }
        : 'PlayEffect requires one known color';
    case 'MinimapIcon':
      return values.length === 3 && integer(values[0], 0, 2) &&
          typeof values[1] === 'string' && COLORS.includes(values[1]) &&
          typeof values[2] === 'string' && SHAPES.includes(values[2])
        ? { action: input.action, values: [values[0] as 0 | 1 | 2, values[1] as Poe2Color, values[2] as Poe2Shape] }
        : 'MinimapIcon requires a size, known color, and known shape';
    default:
      return `Unsupported style action "${input.action}"`;
  }
}

export function validatePoe2Condition(input: unknown): Poe2Condition | string {
  if (!isRecord(input) || !hasOnlyKeys(input, ['condition', 'operator', 'value'])) {
    return 'Malformed condition';
  }
  if (input.condition === 'Class' || input.condition === 'BaseType') {
    if (input.operator !== '==' || typeof input.value !== 'string' ||
        input.value.trim() !== input.value || !/^[\x20-\x7E]+$/.test(input.value) ||
        input.value.includes('"') ||
        !(
          isPoe2RegistryName(input.condition, input.value) ||
          (input.condition === 'BaseType' && isPoe2ItemBaseName(input.value))
        )) {
      return `Invalid or unknown ${String(input.condition)} condition name/operator`;
    }
    return { condition: input.condition, operator: '==', value: input.value };
  }
  if (input.condition === 'Rarity') {
    if (input.operator !== '==' || typeof input.value !== 'string' ||
        !RARITIES.includes(input.value)) {
      return 'Rarity requires == and Normal, Magic, Rare or Unique';
    }
    return { condition: input.condition, operator: '==', value: input.value as 'Normal' | 'Magic' | 'Rare' | 'Unique' };
  }
  if (typeof input.condition === 'string' && NUMERIC_CONDITIONS.has(input.condition)) {
    const max = input.condition === 'StackSize'
      ? 999999
      : ['BaseArmour', 'BaseEvasion', 'BaseEnergyShield'].includes(input.condition)
        ? 99999
        : 999;
    if ((input.operator !== '<=' && input.operator !== '>=') ||
        !integer(input.value, 0, max)) {
      return `${input.condition} requires <= or >= and a safe integer from 0 through ${max}`;
    }
    return {
      condition: input.condition as Poe2NumericConditionName,
      operator: input.operator,
      value: input.value,
    };
  }
  return `Unsupported condition "${String(input.condition)}"`;
}

function validatePoe2StructureUnsafe(input: unknown): Poe2Result<Poe2Filter> {
  if (!isRecord(input) || !hasOnlyKeys(input, ['rules', 'header'])) {
    return fail('Filter must be an object with only rules and optional header');
  }
  if (!denseArray(input.rules) || input.rules.length === 0 || input.rules.length > 1000) {
    return fail('Filter rules must contain between 1 and 1000 rules');
  }
  let header: string[] | undefined;
  if (input.header !== undefined) {
    // Parity with the PoE 1 header: app/version, game, build, phase, the
    // campaign stage note, selection, presets, generated-at, disclaimer and the
    // restore metadata comment, with headroom for future note lines.
    if (!denseArray(input.header) || input.header.length > 16 ||
        !input.header.every((line) => typeof line === 'string' && HEADER_LINE.test(line))) {
      return fail('Header must contain at most 16 safe ASCII metadata comment lines');
    }
    header = [...input.header] as string[];
  }
  const rules: Poe2Rule[] = [];
  for (let index = 0; index < input.rules.length; index += 1) {
    const raw = input.rules[index];
    if (!isRecord(raw) || !hasOnlyKeys(raw, ['action', 'conditions', 'styles', 'continue']) ||
        (raw.action !== 'Show' && raw.action !== 'Hide') ||
        !denseArray(raw.conditions) || !denseArray(raw.styles) ||
        raw.conditions.length > 20 || raw.styles.length > 20 ||
        (raw.conditions.length === 0 && raw.styles.length === 0) ||
        (raw.continue !== undefined && typeof raw.continue !== 'boolean')) {
      return fail('Malformed rule object; each rule requires at least one condition or style', index + 1);
    }
    const conditions: Poe2Condition[] = [];
    for (const rawCondition of raw.conditions) {
      const condition = validatePoe2Condition(rawCondition);
      if (typeof condition === 'string') return fail(condition, index + 1);
      conditions.push(condition);
    }
    const styles: Poe2StyleAction[] = [];
    for (const rawStyle of raw.styles) {
      const style = validatePoe2Style(rawStyle);
      if (typeof style === 'string') return fail(style, index + 1);
      styles.push(style);
    }
    rules.push({
      action: raw.action,
      conditions,
      styles,
      ...(raw.continue === true ? { continue: true } : {}),
    });
  }
  return {
    ok: true,
    value: { rules, ...(header ? { header } : {}) },
    diagnostics: [],
    notices: [],
  };
}

export function validatePoe2Structure(input: unknown): Poe2Result<Poe2Filter> {
  try {
    return validatePoe2StructureUnsafe(input);
  } catch {
    return fail('Malformed filter payload');
  }
}

export function contractPoe2Policy(channel: 'beta' | 'production'): Poe2Policy {
  const contract = getGameCapabilityContract('poe2');
  const enabled = (id: CapabilityId) =>
    isCapabilityEnabled(contract.capabilities[id].state, channel);
  return {
    id: 'contract',
    channel,
    authorizeCondition(condition) {
      if (!enabled(CAPABILITY[condition.condition])) {
        return `${condition.condition} is not enabled on the ${channel} contract`;
      }
      if (condition.operator !== '==' && !enabled('operators')) {
        return `Operator ${condition.operator} is not enabled on the ${channel} contract`;
      }
      return null;
    },
    authorizeRuleAction(rule) {
      if (!enabled('show-hide')) return 'Show/Hide is not enabled on this channel';
      if (rule.conditions.length === 0) {
        return 'A rule without conditions is not enabled by the evidence contract';
      }
      if (rule.continue && !enabled('continue')) {
        return 'Continue is not enabled on this channel';
      }
      return null;
    },
    authorizeStyle() {
      return enabled('styling') ? null : 'Style actions are not enabled on this channel';
    },
    notices(filter) {
      const notices = new Set<string>();
      const addAssumption = (id: CapabilityId) => {
        const assumption = contract.capabilities[id].assumption;
        if (assumption) notices.add(assumption);
      };
      for (const rule of filter.rules) {
        addAssumption('show-hide');
        if (rule.continue) addAssumption('continue');
        if (rule.styles.length) addAssumption('styling');
        for (const condition of rule.conditions) {
          addAssumption(CAPABILITY[condition.condition]);
          if (condition.operator !== '==') addAssumption('operators');
        }
      }
      return [...notices];
    },
  };
}

export function authorizePoe2Filter(
  filter: Poe2Filter,
  policy: Poe2Policy,
): Poe2Result<Poe2Filter> {
  if (policy.channel === 'production' && policy.id !== 'contract') {
    return fail('Offline candidate policies are never available in production');
  }
  for (let ri = 0; ri < filter.rules.length; ri += 1) {
    const rule = filter.rules[ri]!;
    const actionIssue = policy.authorizeRuleAction(rule);
    if (actionIssue) return fail(actionIssue, ri + 1);
    for (const condition of rule.conditions) {
      const issue = policy.authorizeCondition(condition);
      if (issue) return fail(issue, ri + 1);
    }
    for (const style of rule.styles) {
      const issue = policy.authorizeStyle(style);
      if (issue) return fail(issue, ri + 1);
    }
  }
  if (policy.authorizeFilter) {
    const filterIssue = policy.authorizeFilter(filter);
    if (filterIssue) return fail(filterIssue, 0);
  }
  return { ok: true, value: filter, diagnostics: [], notices: [] };
}
