import registry from '../../core/data/poe2-registry.json';
import evidence from '../../core/data/poe2-registry-review.json';
import { isPoe2CandidateAppearance } from '../../core/filter/poe2/appearance.ts';

export interface Poe2Registry {
  classes: readonly string[];
  bases: readonly string[];
  /** Names with a positive target-client match, not merely load acceptance. */
  matched: readonly string[];
}

/**
 * Returns the reviewed PoE 2 filter registry (classes and base types).
 * `matched` narrows that list to names with a positive target-client match;
 * wiki-derived entries are load-unverified and labelled as such by the
 * candidate compiler.
 */
export function getPoe2Registry(): Poe2Registry {
  return {
    classes: registry.classes,
    bases: registry.bases,
    matched: [
      ...evidence.classes
        .filter(({ clientMatch }) => clientMatch === 'matched')
        .map(({ name }) => name),
      ...evidence.bases
        .filter(({ clientMatch }) => clientMatch === 'matched')
        .map(({ name }) => name),
    ],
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
  return registry.bases.includes(name);
}

/**
 * Validates a single PoE 2 My Rule. Show accepts one reviewed Class/BaseType;
 * Hide accepts only the exact, unstyled Waystones candidate probe.
 */
export interface Poe2RuleValidation {
  ok: boolean;
  message?: string;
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

  // Must have exactly one condition: Class or BaseType
  const hasClass = 'Class' in rule;
  const hasBaseType = 'BaseType' in rule;

  if (!hasClass && !hasBaseType) {
    return { ok: false, message: 'Rule must have a Class or BaseType condition.' };
  }

  if (hasClass && hasBaseType) {
    return { ok: false, message: 'Rule cannot have both Class and BaseType. Use one condition per rule.' };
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

  // The offline starter candidate permits only the exact Hide Waystones
  // variant present in the reviewed target probe. Do not generalize Hide.
  if (rule.action === 'Hide') {
    if (!hasClass || rule.Class !== 'Waystones' || 'appearance' in rule) {
      return {
        ok: false,
        message: 'Offline Hide is limited to Class == "Waystones" with no style; other Hide variants are not verified.',
      };
    }
  }

  // No other conditions allowed
  const allowedKeys = ['action', 'Class', 'BaseType', 'appearance'];
  const extraKeys = Object.keys(rule).filter((key) => !allowedKeys.includes(key));
  if (extraKeys.length > 0) {
    return { ok: false, message: `Unsupported keys: ${extraKeys.join(', ')}. Only action, Class, BaseType, and an exact-probe appearance are allowed.` };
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
