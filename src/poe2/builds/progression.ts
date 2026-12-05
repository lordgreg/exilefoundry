import {
  validateProgression,
  type ProgressionAdapter,
  type ProgressionInput,
  type ProgressionResult,
  type ScopeObligationRegistry,
} from '../../core/builds/progression.ts';
import { isValidPoe2Loadout } from './loadout-validation.ts';
import type { Poe2BuildSeed } from './types.ts';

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

  const input: ProgressionInput = {
    buildId: seed.id,
    game: 'poe2',
    dataVersion: seed.gameVersion,
    scope: seed.scope,
    mode: seed.acquisitionMode,
    checkpoints: seed.progression.map((step) => ({
      id: step.id,
      order: step.order,
      phase: step.phase!,
      state: step.state!,
      measurementRequired: !!step.pobCode,
      obligations: (options.registry.scopes[seed.scope!] ?? [])
        .filter((obligation) =>
          obligation.phase === step.phase &&
          seed.progression.find((candidate) => candidate.phase === obligation.phase)?.id === step.id)
        .map(({ key }) => key),
    })),
    paths: seed.transitions ?? [],
    registry: options.registry,
    adapter: options.adapter,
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
