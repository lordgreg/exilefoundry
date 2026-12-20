import {
  deleteGameCustomRules,
  listGameCustomRuleKeys,
  loadGameCustomRulesWithNotices,
  saveGameCustomRules,
} from '../rules/storage.ts';
import {
  isPoe2OpaqueRules,
  poe2SelectionKey,
  type Poe2CandidateState,
} from './candidate-state.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';

export const POE2_RULES_NOTICE =
  'My rules are stored only for Path of Exile 2 selections and never applied to PoE 1 filters.';

export interface Poe2RulesLoadResult {
  rules: readonly Record<string, unknown>[];
  notices: readonly string[];
}

/**
 * Reads opaque PoE 2 rules for one selection. Validates each rule against
 * the reviewed registry. Invalid rules are reported and excluded from the
 * returned list; the stored data is left untouched.
 */
export function loadPoe2Rules(state: Poe2CandidateState): Poe2RulesLoadResult {
  const key = poe2SelectionKey(state);
  let loaded = loadGameCustomRulesWithNotices('poe2', key);
  // Migrate pre-canonical phase/strictness-scoped records on first read.
  if (loaded.rules.length === 0) {
    const legacyPrefix = `${key}:`;
    const legacyKeys = listGameCustomRuleKeys('poe2')
      .filter((entry) => entry.startsWith(legacyPrefix))
      .sort();
    if (legacyKeys.length > 0) {
      const exact = `${legacyPrefix}${state.phase}:${state.strictness}`;
      const phaseKey = `${legacyPrefix}${state.phase}:`;
      const candidates = [
        exact,
        ...legacyKeys.filter((entry) => entry.startsWith(phaseKey)),
        ...legacyKeys,
      ];
      for (const source of [...new Set(candidates)]) {
        const legacy = loadGameCustomRulesWithNotices('poe2', source);
        if (legacy.rules.length === 0) continue;
        saveGameCustomRules('poe2', key, legacy.rules as unknown[]);
        for (const entry of legacyKeys) deleteGameCustomRules('poe2', entry);
        loaded = legacy;
        break;
      }
    }
  }
  if (loaded.rules.length === 0) {
    return { rules: [], notices: loaded.notices };
  }
  if (!isPoe2OpaqueRules(loaded.rules)) {
    return {
      rules: [],
      notices: [
        ...loaded.notices,
        'Stored My rules could not be read safely. They were left untouched; clear them or re-import the build.',
      ],
    };
  }
  const validation = validatePoe2MyRules(loaded.rules);
  if (!validation.ok) {
    return {
      rules: validation.validRules,
      notices: [
        ...loaded.notices,
        ...validation.errors,
        'Invalid My rules were left in storage. Edit or clear them to resolve.',
      ],
    };
  }
  return { rules: validation.validRules, notices: loaded.notices };
}

export type Poe2RulesSaveResult =
  | { ok: true }
  | { ok: false; message: string };

export function savePoe2Rules(
  state: Poe2CandidateState,
  rules: readonly Record<string, unknown>[],
): Poe2RulesSaveResult {
  if (!isPoe2OpaqueRules(rules)) {
    return {
      ok: false,
      message:
        'Those My rules are not plain JSON, so they were not saved. Fix malformed values and try again.',
    };
  }
  const validation = validatePoe2MyRules(rules);
  if (!validation.ok) {
    return {
      ok: false,
      message: `Cannot save: ${validation.errors.join('; ')}`,
    };
  }
  saveGameCustomRules('poe2', poe2SelectionKey(state), [...validation.validRules]);
  return { ok: true };
}

export function clearPoe2Rules(state: Poe2CandidateState): void {
  const key = poe2SelectionKey(state);
  deleteGameCustomRules('poe2', key);
  for (const legacy of listGameCustomRuleKeys('poe2')) {
    if (legacy.startsWith(`${key}:`)) deleteGameCustomRules('poe2', legacy);
  }
}
