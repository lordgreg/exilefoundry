import {
  validateProgression,
  type ProgressionAdapter,
  type ProgressionInput,
  type ProgressionResult,
  type ScopeObligationRegistry,
} from '../../core/builds/progression.ts';
import { isValidPoe2Loadout } from './loadout-validation.ts';
import type { Poe2BuildSeed } from './types.ts';
import { assignPoe2ScopeLandmarks } from './progression-provider.ts';

export type Poe2ProgressionValidation =
  | { status: 'legacy-draft-unvalidated'; result: null; errors: string[] }
  | { status: 'invalid'; result: null; errors: string[] }
  | { status: 'validated'; result: ProgressionResult; errors: [] };

export interface Poe2ProgressionValidationOptions {
  registry: ScopeObligationRegistry;
  /** PoE 2-owned legality and playable-state checks. */
  adapter: ProgressionAdapter;
}

/**
 * Adapts authored PoE 2 states and transitions to the shared progression contract.
 * The PoE 2 adapter is mandatory: this module does not infer game-specific legality.
 */
function validatePoe2ProgressionInternal(
  value: unknown,
  options?: Poe2ProgressionValidationOptions,
): Poe2ProgressionValidation {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !isValidPoe2Loadout(value)) {
    return { status: 'invalid', result: null, errors: ['PoE 2 seed is malformed'] };
  }
  const seed = value as Poe2BuildSeed;
  const isSingleState = seed.scope === 'single-state';
  if (!isSingleState && !seed.transitions?.length) {
    const errors = ['authored transitions are required for progression validation'];
    if (seed.lifecycle === 'draft') {
      return { status: 'legacy-draft-unvalidated', result: null, errors };
    }
    return { status: 'invalid', result: null, errors };
  }
  if (!options) {
    return { status: 'invalid', result: null, errors: ['PoE 2 progression capabilities are unavailable'] };
  }
  if (!seed.scope || !seed.acquisitionMode ||
      seed.progression.some((step) => !step.phase || !step.state)) {
    return {
      status: 'invalid',
      result: null,
      errors: ['transition seeds require scope, acquisitionMode, and a phase/state on every progression step'],
    };
  }

  const checkpoints = assignPoe2ScopeLandmarks(seed.progression, options.registry, seed.scope!);
  if (!checkpoints) {
    return { status: 'invalid', result: null, errors: ['scope landmarks cannot be assigned to distinct authored checkpoints'] };
  }
  const stateById = new Map(checkpoints.map((checkpoint) => [checkpoint.id, checkpoint.state]));
  const paths = (seed.transitions ?? []).map((path) => {
    const from = stateById.get(path.from);
    const to = stateById.get(path.to);
    if (!from || !to || path.actions.length !== 1) return path;
    const keys = [...new Set([...Object.keys(from.fields), ...Object.keys(to.fields)])].sort();
    const changes = keys.filter((key) => JSON.stringify(from.fields[key]) !== JSON.stringify(to.fields[key]));
    return {
      ...path,
      actions: [{
        ...path.actions[0]!,
        // The serialized seed's "changes" are human guidance. The canonical
        // validator consumes the mechanically derived state delta instead.
        changes,
        expectedResult: to,
      }],
    };
  });
  const adapter: ProgressionAdapter = {
    ...options.adapter,
    applyAction: (action, state) => {
      if (!action.expectedResult) return options.adapter.applyAction(action, state);
      return { state: action.expectedResult, atomicity: action.atomicity };
    },
  };
  const input: ProgressionInput = {
    buildId: seed.id,
    game: 'poe2',
    dataVersion: seed.gameVersion,
    scope: seed.scope,
    mode: seed.acquisitionMode,
    checkpoints,
    paths,
    registry: options.registry,
    adapter,
  };
  const result = validateProgression(input);
  return result.errors.length
    ? { status: 'invalid', result: null, errors: result.errors }
    : { status: 'validated', result, errors: [] };
}

/** Untrusted runtime boundary: malformed seeds/options and thrown providers fail closed. */
export function validatePoe2Progression(
  value: unknown,
  options?: Poe2ProgressionValidationOptions,
): Poe2ProgressionValidation {
  try {
    return validatePoe2ProgressionInternal(value, options);
  } catch {
    return {
      status: 'invalid',
      result: null,
      errors: ['PoE 2 progression seed or specialist capability failed during validation'],
    };
  }
}
