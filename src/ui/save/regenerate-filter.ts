import type { BuildSelection } from '../../compiled-data/types.ts';
import type { Rule } from '../../core/filter/types.ts';
import { parseFilterHeader } from '../../sync/file-system.ts';
import type { WriteSnapshot } from '../../sync/snapshot.ts';
import type { ValidatedPoe2Artifact } from '../../sync/poe2-file.ts';
import { generatePoe1BuildFilter } from '../build/build-filter-files.ts';
import { encodePoe2CandidateHash } from '../poe2/candidate-state.ts';
import { parsePoe2FilterMetadata } from '../poe2/filter-metadata.ts';
import {
  compileLocalPoe2Filter,
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE_IDS,
} from '../poe2/local-candidate.ts';
import { coerceWizardState, type WizardState } from '../wizard-state.ts';

export interface RegeneratedPoe1Filter {
  text: string;
  selection: BuildSelection;
  rules: Rule[];
}

export interface RegeneratedPoe2Filter {
  artifact: ValidatedPoe2Artifact;
  selection: string;
  rules: readonly Record<string, unknown>[];
}

/**
 * Rebuild a PoE 1 filter from the snapshot stored when ExileFoundry last wrote
 * it. The generated header must still address the file's selection, so a file
 * that was renamed or externally replaced is never considered safe to refresh.
 */
export function regeneratePoe1FilterFromSnapshot(
  snapshot: WriteSnapshot,
  selection: string,
): RegeneratedPoe1Filter | null {
  const saved = snapshot.selection as unknown as Partial<WizardState>;
  if (!saved || typeof saved !== 'object') return null;
  const state = coerceWizardState(saved);
  if (state.mode === 'start') return null;
  const rules = snapshot.rules as Rule[];
  const generated = generatePoe1BuildFilter(state, rules);
  if (parseFilterHeader(generated.text).selection !== selection) return null;
  return { text: generated.text, selection: snapshot.selection, rules };
}

/**
 * Rebuild a PoE 2 filter from the restore metadata the file itself carries.
 * The metadata is checked against the file's selection before compiling.
 */
export function regeneratePoe2FilterFromText(
  text: string,
  selection: string,
): RegeneratedPoe2Filter | null {
  if (!POE2_LOCAL_CATALOGUE_IDS) return null;
  const metadata = parsePoe2FilterMetadata(text, {
    ...POE2_LOCAL_CATALOGUE_IDS,
    builds: POE2_LOCAL_BUILDS.map((build) => build.id),
  });
  if (!metadata) return null;
  if (encodePoe2CandidateHash(metadata.state).slice(1) !== selection) return null;
  const compiled = compileLocalPoe2Filter({
    state: metadata.state,
    rules: metadata.rules,
    ...(metadata.rules.length > 0 ? { customFile: true } : {}),
  });
  if (!compiled.ok || !compiled.artifact) return null;
  return {
    artifact: compiled.artifact,
    selection,
    rules: metadata.rules,
  };
}
