import type {
  Poe2Match,
  Poe2MatchEvaluation,
  Poe2Policy,
  Poe2Rule,
} from './types.ts';
import {
  authorizePoe2Filter,
  contractPoe2Policy,
  validatePoe2Structure,
} from './validation.ts';

export interface Poe2Item {
  className?: string
  rarity?: string
  baseType?: string
  waystoneTier?: number
  areaLevel?: number
  itemLevel?: number
  stackSize?: number
  quality?: number
  gemLevel?: number
  sockets?: number
  linkedSockets?: number
  baseArmour?: number
  baseEvasion?: number
  baseEnergyShield?: number
}

type RuleMatch =
  | { matched: true }
  | { matched: false }
  | { unsupported: string };

function validItemUnsafe(item: unknown): item is Poe2Item {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return false;
  const prototype = Object.getPrototypeOf(item);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const record = item as Record<string, unknown>;
  const fields = [
    'className', 'rarity', 'baseType', 'waystoneTier', 'areaLevel', 'itemLevel',
    'stackSize', 'quality', 'gemLevel', 'sockets', 'linkedSockets',
    'baseArmour', 'baseEvasion', 'baseEnergyShield',
  ];
  for (const key of Reflect.ownKeys(record)) {
    if (typeof key !== 'string' || !fields.includes(key)) return false;
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !('value' in descriptor)) return false;
  }
  if (record.className !== undefined && typeof record.className !== 'string') return false;
  if (record.baseType !== undefined && typeof record.baseType !== 'string') return false;
  if (record.rarity !== undefined && typeof record.rarity !== 'string') return false;
  const bounded = (value: unknown, min: number, max: number) =>
    value === undefined ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max);
  if (!bounded(record.waystoneTier, 0, 999)) return false;
  if (!bounded(record.areaLevel, 0, 999)) return false;
  if (!bounded(record.itemLevel, 0, 999)) return false;
  if (!bounded(record.stackSize, 1, 999999)) return false;
  if (!bounded(record.quality, 0, 999)) return false;
  if (!bounded(record.gemLevel, 0, 999)) return false;
  if (!bounded(record.sockets, 0, 999)) return false;
  if (!bounded(record.linkedSockets, 0, 999)) return false;
  if (!bounded(record.baseArmour, 0, 99999)) return false;
  if (!bounded(record.baseEvasion, 0, 99999)) return false;
  if (!bounded(record.baseEnergyShield, 0, 99999)) return false;
  return true;
}

function validItem(item: unknown): item is Poe2Item {
  try {
    return validItemUnsafe(item);
  } catch {
    return false;
  }
}

function matches(rule: Poe2Rule, item: Poe2Item): RuleMatch {
  for (const condition of rule.conditions) {
    if (condition.condition === 'Class') {
      if (item.className === undefined || item.className !== condition.value) return { matched: false };
    } else if (condition.condition === 'BaseType') {
      if (item.baseType === undefined || item.baseType !== condition.value) return { matched: false };
    } else if (condition.condition === 'Rarity') {
      if (item.rarity === undefined || item.rarity !== condition.value) return { matched: false };
    } else {
      const field = condition.condition === 'WaystoneTier' ? 'waystoneTier'
        : condition.condition === 'AreaLevel' ? 'areaLevel'
          : condition.condition === 'ItemLevel' ? 'itemLevel'
            : condition.condition === 'StackSize' ? 'stackSize'
              : condition.condition === 'Quality' ? 'quality'
                : condition.condition === 'GemLevel' ? 'gemLevel'
                  : condition.condition === 'Sockets' ? 'sockets'
                    : condition.condition === 'LinkedSockets' ? 'linkedSockets'
                    : condition.condition === 'BaseArmour' ? 'baseArmour'
                      : condition.condition === 'BaseEvasion' ? 'baseEvasion'
                        : condition.condition === 'BaseEnergyShield' ? 'baseEnergyShield'
                          : null;
      if (!field) {
        const unsupported = condition as { condition: string };
        return { unsupported: `condition "${unsupported.condition}"` };
      }
      const actual = item[field];
      if (actual === undefined) return { matched: false };
      if (condition.operator === '>=') {
        if (!(actual >= condition.value)) return { matched: false };
      } else if (condition.operator === '<=') {
        if (!(actual <= condition.value)) return { matched: false };
      } else {
        const unsupported = condition as { operator: string };
        return { unsupported: `${condition.condition} operator "${unsupported.operator}"` };
      }
    }
  }
  return { matched: true };
}

function evaluationFailure(
  message: string,
  line = 0,
  notices: string[] = [],
): Poe2MatchEvaluation {
  return { ok: false, match: null, diagnostics: [{ line, message }], notices };
}

export function matchPoe2WithPolicy(
  input: unknown,
  rawItem: unknown,
  policy: Poe2Policy,
): Poe2MatchEvaluation {
  const validated = validatePoe2Structure(input);
  if (!validated.ok || !validated.value) {
    return { ok: false, match: null, diagnostics: validated.diagnostics, notices: [] };
  }
  const authorized = authorizePoe2Filter(validated.value, policy);
  if (!authorized.ok) {
    return { ok: false, match: null, diagnostics: authorized.diagnostics, notices: [] };
  }
  if (!validItem(rawItem)) {
    return evaluationFailure(
      'Item must be a plain object with optional filter fields',
    );
  }
  const notices = policy.notices(validated.value);
  let continued: Poe2Match | null = null;
  for (let index = 0; index < validated.value.rules.length; index += 1) {
    const rule = validated.value.rules[index]!;
    const result = matches(rule, rawItem);
    if ('unsupported' in result) {
      return evaluationFailure(
        `Unsupported ${result.unsupported} cannot be evaluated`,
        index + 1,
        notices,
      );
    }
    if (!result.matched) continue;
    const match: Poe2Match = {
      action: rule.action,
      ruleIndex: index,
      continued: rule.continue === true,
    };
    if (!rule.continue) {
      return { ok: true, match, diagnostics: [], notices };
    }
    continued = match;
  }
  return { ok: true, match: continued, diagnostics: [], notices };
}

export function matchPoe2Filter(
  filter: unknown,
  item: unknown,
  channel: 'beta' | 'production' = 'beta',
): Poe2MatchEvaluation {
  return matchPoe2WithPolicy(filter, item, contractPoe2Policy(channel));
}
