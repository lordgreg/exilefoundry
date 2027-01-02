import { getBuildEntry } from '../../compiled-data/builds.ts';
import { poe1 } from '../../core/games/poe1.ts';
import type { Phase, Strictness } from '../../core/filter/presets.ts';
import type { Rule } from '../../core/filter/types.ts';
import type { GameId } from '../../core/games/types.ts';
import { DEFAULT_THEME } from '../../core/filter/themes.ts';
import { isOwnedFilterFile, type FilterFileInfo } from '../../sync/file-system.ts';
import { APP_VERSION } from '../../version.ts';
import { asSelected, coerceWizardState, type WizardState } from '../wizard-state.ts';
import type { Poe2CandidateState, Poe2Phase } from '../poe2/candidate-state.ts';
import { POE2_LOCAL_BUILDS } from '../poe2/local-candidate.ts';
import type { SavedFilterVariant } from '../../core/filter/name.ts';
import { poe1VariantFileName } from '../filter/filter-variants.ts';

export type GuidePhase = 'leveling' | 'maps' | 'endgame';

export function recommendedFilterPhase(game: 'poe1', root: GuidePhase): Phase;
export function recommendedFilterPhase(game: 'poe2', root: GuidePhase): Poe2Phase;
export function recommendedFilterPhase(game: GameId, root: GuidePhase): Phase | Poe2Phase {
  if (game === 'poe2') return root === 'leveling' ? 'campaign' : root;
  return root === 'endgame' ? 'endgame' : 'leveling';
}

export function recommendedStrictness(root: GuidePhase): Strictness {
  return root === 'leveling' ? 'soft' : 'strict';
}

export function poe1BuildFilterState(buildId: string, phase: Phase, strictness: Strictness) {
  if (!getBuildEntry(buildId)) return null;
  return coerceWizardState({ mode: 'build', buildId, phase, strictness });
}

export function poe2BuildFilterState(buildId: string, phase: Poe2Phase, strictness: Strictness): Poe2CandidateState | null {
  if (!POE2_LOCAL_BUILDS.some((build) => build.id === buildId)) return null;
  return { mode: 'build', buildId, phase, strictness, league: 'current', theme: DEFAULT_THEME };
}

/** Keep build-owned files separate from family, scratch, foreign and other-game filters. */
export function filterBelongsToGuide(file: FilterFileInfo, game: GameId, buildId: string): boolean {
  if (!isOwnedFilterFile(file, game) || !file.selection) return false;
  const params = new URLSearchParams(file.selection);
  return params.get('mode') === 'build' && params.get('build') === buildId;
}

export function generatePoe1BuildFilter(
  state: WizardState,
  rules: Rule[] = [],
  savedBuild?: SavedFilterVariant,
) {
  const generated = poe1.generate({
    selection: asSelected(state),
    phase: state.phase,
    strictness: state.strictness,
    theme: state.theme,
    sections: state.sections,
    version: APP_VERSION,
    customRules: rules,
    buildName: state.name,
  });
  return {
    ...generated,
    fileName: poe1VariantFileName(state, rules.length, savedBuild),
  };
}

export { filterNeedsContentCheck } from '../../sync/filter-content-check.ts';
