import { describe, expect, it } from 'vitest';
import { FILTER_FORMAT_VERSION } from '../../core/filter/version.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { parseFilterHeader } from '../../sync/file-system.ts';
import { APP_VERSION } from '../../version.ts';
import { generatePoe1BuildFilter } from '../build/build-filter-files.ts';
import {
  compileLocalPoe2Filter,
  POE2_LOCAL_CATALOGUE,
} from '../poe2/local-candidate.ts';
import { encodePoe2CandidateHash } from '../poe2/candidate-state.ts';
import { coerceWizardState } from '../wizard-state.ts';
import {
  regeneratePoe1FilterFromSnapshot,
  regeneratePoe2FilterFromText,
} from './regenerate-filter.ts';

describe('regenerate saved filters', () => {
  it('rebuilds a PoE 1 filter from its stored snapshot', () => {
    const state = coerceWizardState({
      mode: 'family',
      familyId: 'minion',
      phase: 'leveling',
      strictness: 'strict',
    });
    const rules = [{ action: 'Show' as const, baseTypes: ['Chaos Orb'] }];
    const generated = generatePoe1BuildFilter(state, rules);
    const header = parseFilterHeader(generated.text);
    const regenerated = regeneratePoe1FilterFromSnapshot({
      fileName: 'test.filter',
      selection: state as never,
      rules,
      textHash: 'old',
      appVersion: APP_VERSION,
      presetVersion: PRESET_VERSION,
      formatVersion: FILTER_FORMAT_VERSION,
    }, header.selection!);
    expect(regenerated?.text).toBe(generated.text);
  });

  it('rebuilds a PoE 2 filter from its embedded restore metadata', () => {
    const family = POE2_LOCAL_CATALOGUE!.families[0]!;
    const state = {
      mode: 'family' as const,
      familyId: family.id,
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    const compiled = compileLocalPoe2Filter({ state, rules: [] });
    if (!compiled.ok) throw new Error('Expected the local filter to compile');
    const selection = encodePoe2CandidateHash(state).slice(1);
    const regenerated = regeneratePoe2FilterFromText(compiled.artifact.text, selection);
    expect(regenerated?.artifact.text).toBe(compiled.artifact.text);
  });
});
