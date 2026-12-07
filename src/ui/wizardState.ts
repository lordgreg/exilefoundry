import { DEFAULT_SECTIONS, type Sections } from '../core/filter/generate.ts';
import { buildHashParams } from '../core/filter/hash.ts';
import {
  coerceStrictness,
  type Phase,
  type Strictness,
} from '../core/filter/presets.ts';
import { coerceThemeId, type ThemeId } from '../core/filter/themes.ts';
import { configKey } from '../core/rules/key.ts';
import { getAscendancy } from '../compiled-data/ascendancies.ts';
import { getBuildEntry } from '../compiled-data/builds.ts';
import { coerceSelection } from '../compiled-data/index.ts';
import type { BuildMode, BuildSelection, FamilyId } from '../compiled-data/types.ts';

/** The build modes plus `start`, the empty builder with nothing selected. */
export type WizardMode = BuildMode | 'start';

/** A wizard state with a real mode; the empty `start` state is excluded. */
export type SelectedState = WizardState & { mode: BuildMode };

/** Narrows a state known to have a mode. Callers guard `mode !== 'start'`. */
export function asSelected(state: WizardState): SelectedState {
  return state as SelectedState;
}

export interface WizardState {
  /** User-facing build name; empty means derive it from the selection. */
  name: string;
  mode: WizardMode;
  familyId: FamilyId;
  ascendancyId: string;
  buildId: string;
  scratchStart: 'hide' | 'show';
  phase: Phase;
  strictness: Strictness;
  theme: ThemeId;
  sections: Sections;
}

const DEFAULT_FAMILY: FamilyId = 'minion';
const DEFAULT_ASCENDANCY = 'necromancer';

export const DEFAULT_STATE: WizardState = {
  name: '',
  mode: 'start',
  familyId: DEFAULT_FAMILY,
  ascendancyId: DEFAULT_ASCENDANCY,
  buildId: '',
  scratchStart: 'hide',
  phase: 'leveling',
  strictness: 'soft',
  theme: 'rarity',
  sections: DEFAULT_SECTIONS,
};

const PHASES: Phase[] = ['leveling', 'endgame'];

export const RETIRED_PRESET_NOTICE =
  'This PoE 1 meta preset was retired. Choose a new filter. Existing files and My rules were not changed.';

export function isRetiredPresetState(input: unknown): boolean {
  return input !== null && typeof input === 'object' &&
    'mode' in input && input.mode === 'meta';
}

function isSupportedMode(mode: string | null): mode is BuildMode {
  return mode === 'family' || mode === 'ascendancy' ||
    mode === 'build' || mode === 'scratch';
}

export function isRetiredPresetHash(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const mode = params.get('mode');
  if (mode === 'meta') return true;
  if (isSupportedMode(mode) || mode === 'start' || params.has('build')) return false;
  return params.has('archetype') || params.has('skill');
}

function fill(selection: BuildSelection): Pick<
  WizardState,
  | 'mode'
  | 'familyId'
  | 'ascendancyId'
  | 'buildId'
  | 'scratchStart'
> {
  const build = selection.buildId ? getBuildEntry(selection.buildId) : undefined;
  return {
    mode: selection.mode,
    buildId: selection.buildId ?? '',
    familyId:
      build?.family ??
      selection.familyId ??
      (selection.ascendancyId
        ? getAscendancy(selection.ascendancyId).defaultFamily
        : DEFAULT_FAMILY),
    ascendancyId:
      build?.ascendancyId ??
      selection.ascendancyId ??
      (selection.familyId === 'minion'
        ? 'necromancer'
        : DEFAULT_ASCENDANCY),
    scratchStart: selection.scratchStart === 'show' ? 'show' : 'hide',
  };
}

export function coerceWizardState(input: Partial<WizardState>): WizardState {
  const phase = input.phase === 'endgame' ? 'endgame' : 'leveling';
  const strictness = coerceStrictness(input.strictness);
  const theme = coerceThemeId(input.theme);
  const name =
    typeof input.name === 'string' ? input.name.trim().slice(0, 80) : '';

  const mode = input.mode ?? null;
  // Missing or `start`: a brand-new, empty filter with nothing selected.
  if (!isSupportedMode(mode)) {
    return { ...DEFAULT_STATE, name, phase, strictness, theme };
  }

  const selection = coerceSelection({
    mode,
    familyId: input.familyId,
    ascendancyId: input.ascendancyId,
    buildId: input.buildId,
    scratchStart: input.scratchStart,
  });

  return {
    ...DEFAULT_STATE,
    ...selection,
    name,
    scratchStart: input.scratchStart === 'show' ? 'show' : 'hide',
    phase,
    strictness,
    theme,
    sections: DEFAULT_SECTIONS,
  };
}

export function parseWizardHash(hash: string): WizardState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));

  const phase = params.get('phase') as Phase | null;
  const chosenStrictness = coerceStrictness(params.get('strictness'));

  const themeParam = params.get('theme');
  const theme = coerceThemeId(themeParam);

  const common = {
    name: (params.get('name') ?? '').trim().slice(0, 80),
    phase: phase && PHASES.includes(phase) ? phase : DEFAULT_STATE.phase,
    strictness: chosenStrictness,
    theme,
    sections: DEFAULT_SECTIONS,
  };

  const modeParam = params.get('mode');
  if (modeParam === 'start' || isRetiredPresetHash(hash)) {
    return { ...DEFAULT_STATE, ...common };
  }

  const hasBuild = params.get('build') !== null;
  const hasFamily = params.get('family') !== null;
  const hasAscendancy = params.get('ascendancy') !== null;

  // An empty hash opens the empty builder, not the old family default.
  if (modeParam === null && !hasFamily && !hasAscendancy && !hasBuild) {
    return { ...DEFAULT_STATE, ...common };
  }

  const mode: BuildMode =
    isSupportedMode(modeParam)
      ? modeParam
      : hasBuild
        ? 'build'
        : hasAscendancy && !hasFamily
          ? 'ascendancy'
          : 'family';

  const selection = coerceSelection({
    mode,
    familyId: (params.get('family') as FamilyId | null) ?? undefined,
    ascendancyId: params.get('ascendancy') ?? undefined,
    buildId: params.get('build') ?? undefined,
    scratchStart:
      params.get('scratchStart') === 'show' ? 'show' : 'hide',
  });

  return { ...fill(selection), ...common };
}

export function wizardHash(state: WizardState): string {
  if (state.mode === 'start') return 'mode=start';
  return buildHashParams({
    selection: asSelected(state),
    phase: state.phase,
    strictness: state.strictness,
    theme: state.theme,
    name: state.name,
  });
}

/** Key for a build's My rules. `start` keeps no rules of its own. */
export function ruleKey(state: WizardState): string {
  return state.mode === 'start' ? 'start' : configKey(asSelected(state));
}
