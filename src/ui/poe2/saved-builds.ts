import {
  deleteGameBuild,
  listGameBuilds,
  saveGameBuild,
  updateGameBuild,
  type GameSavedBuild,
} from '../presets/storage.ts';
import {
  isPoe2OpaqueRules,
  validatePoe2CandidateState,
  type Poe2CandidateState,
} from './candidate-state.ts';
import type { Poe2CatalogueIds } from './candidate-state.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';

export interface Poe2SavedBuild {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  presetVersion?: string;
  state: Poe2CandidateState | null;
  rules: readonly Record<string, unknown>[];
  /** Set when the stored record cannot be loaded by this beta. */
  problem?: string;
}

export interface Poe2SaveBuildInput {
  name: string;
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
  presetVersion?: string;
}

function toView(
  build: GameSavedBuild,
  catalogue: Poe2CatalogueIds,
): Poe2SavedBuild {
  const state = validatePoe2CandidateState(build.state, catalogue);
  const storedRules = build.customRules ?? [];
  const rulesValid = isPoe2OpaqueRules(storedRules);
  if (!state) {
    return {
      id: build.id,
      name: build.name,
      createdAt: build.createdAt,
      ...(build.updatedAt ? { updatedAt: build.updatedAt } : {}),
      ...(build.presetVersion ? { presetVersion: build.presetVersion } : {}),
      state: null,
      rules: [],
      problem: 'This saved selection is no longer supported by the PoE 2 beta.',
    };
  }
  if (!rulesValid) {
    return {
      id: build.id,
      name: build.name,
      createdAt: build.createdAt,
      ...(build.updatedAt ? { updatedAt: build.updatedAt } : {}),
      ...(build.presetVersion ? { presetVersion: build.presetVersion } : {}),
      state,
      rules: [],
      problem: 'This saved build has unreadable My rules.',
    };
  }
  const validation = validatePoe2MyRules(storedRules);
  if (!validation.ok) {
    return {
      id: build.id,
      name: build.name,
      createdAt: build.createdAt,
      ...(build.updatedAt ? { updatedAt: build.updatedAt } : {}),
      ...(build.presetVersion ? { presetVersion: build.presetVersion } : {}),
      state,
      rules: validation.validRules,
      problem: `This saved build has invalid My rules: ${validation.errors.join('; ')}`,
    };
  }
  return {
    id: build.id,
    name: build.name,
    createdAt: build.createdAt,
    ...(build.updatedAt ? { updatedAt: build.updatedAt } : {}),
    ...(build.presetVersion ? { presetVersion: build.presetVersion } : {}),
    state,
    rules: validation.validRules,
  };
}

/** Lists only the PoE 2 game-scoped builds, validated against this catalogue. */
export function listPoe2SavedBuilds(
  catalogue: Poe2CatalogueIds,
): Poe2SavedBuild[] {
  return listGameBuilds('poe2').map((build) => toView(build, catalogue));
}

function validRules(
  rules: readonly Record<string, unknown>[],
): Record<string, unknown>[] | null {
  if (!isPoe2OpaqueRules(rules)) return null;
  const validation = validatePoe2MyRules(rules);
  return validation.ok ? [...validation.validRules] : null;
}

export function savePoe2Build(
  input: Poe2SaveBuildInput,
  catalogue: Poe2CatalogueIds,
): Poe2SavedBuild | null {
  const state = validatePoe2CandidateState(input.state, catalogue);
  const rules = validRules(input.rules);
  if (!state || !rules) return null;
  const build = saveGameBuild(
    'poe2',
    input.name,
    state,
    rules,
    input.presetVersion,
  );
  return toView(build, catalogue);
}

export function updatePoe2Build(
  id: string,
  input: Poe2SaveBuildInput,
  catalogue: Poe2CatalogueIds,
): Poe2SavedBuild | null {
  const state = validatePoe2CandidateState(input.state, catalogue);
  const rules = validRules(input.rules);
  if (!state || !rules) return null;
  const build = updateGameBuild(
    'poe2',
    id,
    input.name,
    state,
    rules,
    input.presetVersion,
  );
  return build ? toView(build, catalogue) : null;
}

export function deletePoe2Build(id: string): void {
  deleteGameBuild('poe2', id);
}

export function poe2BuildName(
  state: Poe2CandidateState,
  fallback = 'PoE 2 beta filter',
): string {
  if (state.mode === 'from-scratch') return fallback;
  if (state.mode === 'family') return state.familyId;
  if (state.mode === 'ascendancy') return state.ascendancyId;
  return state.buildId;
}
