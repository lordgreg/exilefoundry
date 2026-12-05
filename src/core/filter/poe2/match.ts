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
  itemLevel?: number
  stackSize?: number
}

type RuleMatch =
  | { matched: true }
  | { matched: false }
  | { missing: string }
  | { unsupported: string };

function validItemUnsafe(item: unknown): item is Poe2Item {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return false;
  const prototype = Object.getPrototypeOf(item);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const record = item as Record<string, unknown>;
  for (const key of Reflect.ownKeys(record)) {
    if (typeof key !== 'string' || !['className', 'rarity', 'baseType', 'waystoneTier', 'itemLevel', 'stackSize'].includes(key)) return false;
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !('value' in descriptor)) return false;
  }
  if (record.className !== undefined && typeof record.className !== 'string') return false;
  if (record.baseType !== undefined && typeof record.baseType !== 'string') return false;
  if (record.rarity !== undefined && typeof record.rarity !== 'string') return false;
  if (record.waystoneTier !== undefined &&
      (typeof record.waystoneTier !== 'number' || !Number.isSafeInteger(record.waystoneTier) ||
        record.waystoneTier < 0 || record.waystoneTier > 999)) return false;
  if (record.itemLevel !== undefined &&
      (typeof record.itemLevel !== 'number' || !Number.isSafeInteger(record.itemLevel) ||
       record.itemLevel < 0 || record.itemLevel > 999)) return false;
  if (record.stackSize !== undefined &&
      (typeof record.stackSize !== 'number' || !Number.isSafeInteger(record.stackSize) ||
       record.stackSize < 1 || record.stackSize > 999999)) return false;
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
      if (item.className === undefined) return { missing: 'className' };
      if (item.className !== condition.value) return { matched: false };
    } else if (condition.condition === 'BaseType') {
      if (item.baseType === undefined) return { missing: 'baseType' };
      if (item.baseType !== condition.value) return { matched: false };
    } else if (condition.condition === 'WaystoneTier') {
      if (item.waystoneTier === undefined) return { missing: 'waystoneTier' };
      if (condition.operator === '>=') {
        if (!(item.waystoneTier >= condition.value)) return { matched: false };
      } else if (condition.operator === '<=') {
        if (!(item.waystoneTier <= condition.value)) return { matched: false };
      } else {
        const unsupported = condition as { operator: string };
        return { unsupported: `WaystoneTier operator "${unsupported.operator}"` };
      }
    } else {
      const unsupported = condition as { condition: string };
      return { unsupported: `condition "${unsupported.condition}"` };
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
      'Item must be a plain object with optional className, baseType, and waystoneTier fields',
    );
  }
  const notices = policy.notices(validated.value);
  let continued: Poe2Match | null = null;
  for (let index = 0; index < validated.value.rules.length; index += 1) {
    const rule = validated.value.rules[index]!;
    const result = matches(rule, rawItem);
    if ('missing' in result) {
      return evaluationFailure(
        `Item is missing ${result.missing} required by rule ${index + 1}; refusing to evaluate an incomplete item`,
        index + 1,
        notices,
      );
    }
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
