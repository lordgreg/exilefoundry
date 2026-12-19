import type { BuildSelection } from '../../compiled-data/types.ts';
import type { Phase, Strictness } from '../../core/filter/presets.ts';
import {
  buildFileName,
  customFilterFileName,
  type SavedFilterVariant,
} from '../../core/filter/name.ts';
import { poe2FilterFileName } from '../../sync/poe2-file.ts';
import type { Poe2CandidateState, Poe2Phase } from '../poe2/candidate-state.ts';
import type { WizardState } from '../wizard-state.ts';

interface Poe1FilterState {
  mode: WizardState['mode'];
  familyId: WizardState['familyId'];
  ascendancyId: WizardState['ascendancyId'];
  buildId: WizardState['buildId'];
  scratchStart: WizardState['scratchStart'];
  phase: Phase;
  strictness: Strictness;
}

/** Canonical filename for a PoE 1 selection; My-rules variants get `-custom`. */
export function poe1VariantFileName(
  state: Poe1FilterState,
  rulesCount: number,
  savedBuild?: SavedFilterVariant,
): string {
  const official = buildFileName({
    selection: state as unknown as BuildSelection,
    phase: state.phase,
    strictness: state.strictness,
  });
  return rulesCount > 0
    ? customFilterFileName(official, savedBuild)
    : official;
}

/** Canonical filename for a PoE 2 selection; My-rules variants get `-custom`. */
export function poe2VariantFileName(
  title: string,
  state: Pick<Poe2CandidateState, 'phase' | 'strictness'>,
  rulesCount: number,
  savedBuild?: SavedFilterVariant,
): string {
  const official = poe2FilterFileName(
    `${title}-${state.phase as Poe2Phase}-${state.strictness}`,
  );
  return rulesCount > 0
    ? customFilterFileName(official, savedBuild)
    : official;
}
