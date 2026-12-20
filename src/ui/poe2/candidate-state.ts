import { encodeShare, type SharePayload } from '../../core/share/codec.ts';
import type { Poe2Theme } from '../../core/filter/poe2/types.ts';
import { isThemeId } from '../../core/filter/themes.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';

export type Poe2Phase = 'campaign' | 'maps' | 'endgame';
export type Poe2Strictness = 'soft' | 'strict' | 'uber';
export type Poe2League = 'current' | 'standard';

interface Poe2StateBase {
  phase: Poe2Phase;
  strictness: Poe2Strictness;
  league?: Poe2League;
  theme?: Poe2Theme;
}

export type Poe2CandidateState =
  | (Poe2StateBase & { mode: 'from-scratch' })
  | (Poe2StateBase & { mode: 'family'; familyId: string })
  | (Poe2StateBase & { mode: 'ascendancy'; ascendancyId: string; familyId?: string })
  | (Poe2StateBase & { mode: 'build'; buildId: string });

export interface Poe2CatalogueIds {
  families: readonly string[];
  ascendancies: readonly string[];
  builds?: readonly string[];
}

export type Poe2SharePayload = Extract<SharePayload, { v: 2; game: 'poe2' }>;
type Poe2OpaqueRuleList = readonly Record<string, unknown>[];
export type ValidatedPoe2SharePayload = Omit<
  Poe2SharePayload,
  'state' | 'rules' | 'customRules' | 'baseRules' | 'editedRules'
> & {
  state: Poe2CandidateState;
  rules?: Poe2OpaqueRuleList;
  customRules?: Poe2OpaqueRuleList;
  baseRules?: Poe2OpaqueRuleList;
  editedRules?: Poe2OpaqueRuleList;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

export function validatePoe2CandidateState(
  value: unknown,
  catalogue: Poe2CatalogueIds,
): Poe2CandidateState | null {
  if (!isRecord(value)) return null;
  const { mode, strictness } = value;
  const phase = value.phase === 'leveling' ? 'campaign' : value.phase;
  const league = value.league;
  const theme = value.theme;
  if (
    (phase !== 'campaign' && phase !== 'maps' && phase !== 'endgame') ||
    (strictness !== 'soft' && strictness !== 'strict' && strictness !== 'uber') ||
    (league !== undefined && league !== 'current' && league !== 'standard') ||
    (theme !== undefined && !isThemeId(theme))
  ) return null;
  const presentation: Pick<Poe2StateBase, 'league' | 'theme'> = {
    ...(league ? { league: league as Poe2League } : {}),
    ...(theme ? { theme: theme as Poe2Theme } : {}),
  };

  if (mode === 'from-scratch' && hasOnlyKeys(value, ['mode', 'phase', 'strictness', 'league', 'theme'])) {
    return { mode, phase, strictness, ...presentation };
  }
  if (
    mode === 'family' &&
    hasOnlyKeys(value, ['mode', 'familyId', 'phase', 'strictness', 'league', 'theme']) &&
    typeof value.familyId === 'string' &&
    catalogue.families.includes(value.familyId)
  ) {
    return { mode, familyId: value.familyId, phase, strictness, ...presentation };
  }
  if (
    mode === 'ascendancy' &&
    hasOnlyKeys(value, ['mode', 'ascendancyId', 'familyId', 'phase', 'strictness', 'league', 'theme']) &&
    typeof value.ascendancyId === 'string' &&
    catalogue.ascendancies.includes(value.ascendancyId) &&
    (value.familyId === undefined ||
      (typeof value.familyId === 'string' && catalogue.families.includes(value.familyId)))
  ) {
    return {
      mode,
      ascendancyId: value.ascendancyId,
      ...(typeof value.familyId === 'string' ? { familyId: value.familyId } : {}),
      phase,
      strictness,
      ...presentation,
    };
  }
  if (
    mode === 'build' &&
    hasOnlyKeys(value, ['mode', 'buildId', 'phase', 'strictness', 'league', 'theme']) &&
    typeof value.buildId === 'string' &&
    (catalogue.builds ?? []).includes(value.buildId)
  ) {
    return { mode, buildId: value.buildId, phase, strictness, ...presentation };
  }
  return null;
}

function isJsonValue(value: unknown, seen: Set<object>): boolean {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  ) return true;
  if (typeof value !== 'object') return false;
  if (seen.has(value)) return false;
  seen.add(value);
  const valid = Array.isArray(value)
    ? value.every((entry) => isJsonValue(entry, seen))
    : isRecord(value) &&
      Object.getPrototypeOf(value) === Object.prototype &&
      Object.values(value).every((entry) => isJsonValue(entry, seen));
  seen.delete(value);
  return valid;
}

/** Validate structure only; PoE 2 rule meaning stays opaque and lossless. */
export function isPoe2OpaqueRules(
  value: unknown,
): value is readonly Record<string, unknown>[] {
  return Array.isArray(value) &&
    value.every((rule) =>
      isRecord(rule) &&
      Object.getPrototypeOf(rule) === Object.prototype &&
      isJsonValue(rule, new Set()),
    );
}

export function validatePoe2SharePayload(
  payload: Poe2SharePayload,
  catalogue: Poe2CatalogueIds,
): ValidatedPoe2SharePayload | null {
  const state = validatePoe2CandidateState(payload.state, catalogue);
  if (!state) return null;
  for (const key of ['rules', 'customRules', 'baseRules', 'editedRules'] as const) {
    if (key in payload && !isPoe2OpaqueRules(payload[key])) return null;
  }
  const { state: _state, rules: rawRules, customRules: rawCustomRules, baseRules: rawBaseRules, editedRules: rawEditedRules, ...rest } = payload;
  return {
    ...rest,
    state,
    ...(rawRules !== undefined
      ? { rules: rawRules as Poe2OpaqueRuleList }
      : {}),
    ...(rawCustomRules !== undefined
      ? { customRules: rawCustomRules as Poe2OpaqueRuleList }
      : {}),
    ...(rawBaseRules !== undefined
      ? { baseRules: rawBaseRules as Poe2OpaqueRuleList }
      : {}),
    ...(rawEditedRules !== undefined
      ? { editedRules: rawEditedRules as Poe2OpaqueRuleList }
      : {}),
  };
}

export async function encodePoe2CandidateShare(
  input: {
    label: string;
    presetVersion: string;
    state: Poe2CandidateState;
    customRules: readonly Record<string, unknown>[];
  },
  catalogue: Poe2CatalogueIds,
): Promise<{ code: string; tooLarge: boolean }> {
  const state = validatePoe2CandidateState(input.state, catalogue);
  if (!state || !isPoe2OpaqueRules(input.customRules)) {
    throw new Error('Invalid PoE 2 candidate share payload');
  }
  const validation = validatePoe2MyRules(input.customRules);
  if (!validation.ok) {
    throw new Error(`Invalid My rules in share: ${validation.errors.join('; ')}`);
  }
  return encodeShare({
    v: 2,
    game: 'poe2',
    label: input.label,
    presetVersion: input.presetVersion,
    state,
    customRules: validation.validRules,
  });
}

/**
 * Canonical selection hash accepted by the shared hash router.
 * It always carries an explicit PoE 2 identity so a missing or conflicting
 * identity can never fall back to PoE 1.
 */
export function encodePoe2CandidateHash(state: Poe2CandidateState): string {
  const params = new URLSearchParams();
  params.set('game', 'poe2');
  params.set('mode', state.mode);
  if (state.mode === 'family') params.set('family', state.familyId);
  if (state.mode === 'ascendancy') {
    params.set('ascendancy', state.ascendancyId);
    if (state.familyId) params.set('family', state.familyId);
  }
  if (state.mode === 'build') params.set('build', state.buildId);
  params.set('phase', state.phase);
  params.set('strictness', state.strictness);
  if (state.league) params.set('league', state.league);
  if (state.theme) params.set('theme', state.theme);
  return `#${params.toString()}`;
}

/**
 * Key for the game-scoped My rules record. The storage key already separates
 * the games; this adds the selection so PoE 1 and PoE 2 selections can never
 * share a record even if the same human-readable ids exist in both. Phase,
 * strictness, theme and league are not part of the key: My rules are authored
 * item conditions, so changing strictness must keep them.
 */
export function poe2SelectionKey(state: Poe2CandidateState): string {
  const selector =
    state.mode === 'family'
      ? state.familyId
      : state.mode === 'ascendancy'
        ? `${state.ascendancyId}${state.familyId ? `@${state.familyId}` : ''}`
        : state.mode === 'build'
          ? state.buildId
          : 'from-scratch';
  return `poe2:${state.mode}:${selector}`;
}
