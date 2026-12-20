import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import type { Range, Rarity, Style } from '../../core/filter/types.ts';
import type { Poe2DefenceTag } from '../../core/filter/poe2/defence.ts';
import {
  POE2_CANDIDATE_APPEARANCES,
  type Poe2CandidateAppearanceId,
} from '../../core/filter/poe2/appearance.ts';
import { getPoe2Registry, validatePoe2MyRule } from './poe2-registry.ts';

export interface Poe2MyRule extends Record<string, unknown> {
  action: 'Show' | 'Hide';
  Class?: string;
  BaseType?: string;
  defence?: Poe2DefenceTag;
  rarity?: Rarity;
  itemLevel?: Range;
  areaLevel?: Range;
  stackSize?: Range;
  quality?: Range;
  sockets?: Range;
  linkedSockets?: Range;
  mapTier?: Range;
  continue?: boolean;
  disabled?: boolean;
  comment?: string;
  appearance?: Poe2CandidateAppearanceId;
  style?: Style;
}

const MY_RULE_KEYS = [
  'action',
  'Class',
  'BaseType',
  'defence',
  'rarity',
  'itemLevel',
  'areaLevel',
  'stackSize',
  'quality',
  'sockets',
  'linkedSockets',
  'mapTier',
  'continue',
  'disabled',
  'comment',
  'appearance',
  'style',
];

export function isPoe2MyRule(value: unknown): value is Poe2MyRule {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !MY_RULE_KEYS.includes(key))) {
    return false;
  }
  return validatePoe2MyRule(record).ok;
}

function stable(value: unknown): string {
  return JSON.stringify(value);
}

export function poe2RuleSignature(rule: Record<string, unknown>): string {
  return stable([
    rule.action ?? 'Show',
    rule.Class ?? null,
    rule.BaseType ?? null,
    rule.defence ?? null,
  ]);
}

export function poe2RuleProblem(rule: Record<string, unknown>): string | null {
  const result = validatePoe2MyRule(rule);
  return result.ok ? null : result.message ?? 'Invalid PoE 2 My rule.';
}

/** Copies only exactly representable rules; never drops a condition or style. */
export function poe2PresetRuleToMyRule(
  rule: Poe2Rule,
): { ok: true; rule: Poe2MyRule } | { ok: false; message: string } {
  if (rule.continue) {
    return { ok: false, message: 'Continue rules cannot be represented as a My rule.' };
  }
  if (rule.conditions.length !== 1) {
    return { ok: false, message: 'Only one exact Class or BaseType condition can be copied.' };
  }
  const condition = rule.conditions[0]!;
  if (rule.action === 'Hide' &&
      (condition.condition !== 'Class' || condition.value !== 'Waystones' ||
       rule.styles.length > 0)) {
    return {
      ok: false,
      message: 'Only the exact unstyled Hide Class == "Waystones" probe can be copied.',
    };
  }
  if (rule.action !== 'Show' && rule.action !== 'Hide') {
    return { ok: false, message: 'This action is unavailable in PoE 2 My rules.' };
  }
  if (
    condition.condition !== 'Class' &&
    condition.condition !== 'BaseType'
  ) {
    return { ok: false, message: 'This condition is not available in PoE 2 My rules.' };
  }
  const registry = getPoe2Registry();
  const names = condition.condition === 'Class' ? registry.classes : registry.bases;
  if (!names.includes(condition.value)) {
    return { ok: false, message: 'This name is not in the reviewed PoE 2 registry.' };
  }

  let appearance: Poe2CandidateAppearanceId | undefined;
  if (rule.styles.length > 0) {
    appearance = POE2_CANDIDATE_APPEARANCES.find(
      (candidate) => stable(candidate.styles) === stable(rule.styles),
    )?.id;
    if (!appearance) {
      return {
        ok: false,
        message: 'This preset style cannot be represented by one exact candidate appearance.',
      };
    }
  }
  const result: Poe2MyRule = {
    action: rule.action,
    [condition.condition]: condition.value,
    ...(appearance ? { appearance } : {}),
  };
  const validation = validatePoe2MyRule(result);
  return validation.ok
    ? { ok: true, rule: result }
    : { ok: false, message: validation.message ?? 'The copied rule failed validation.' };
}
