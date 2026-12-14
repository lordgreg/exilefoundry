import { describe, expect, it } from 'vitest';
import { BUILDS } from '../../compiled-data/builds.ts';
import { parseFilterHeader, type FilterFileInfo } from '../../sync/file-system.ts';
import { compileLocalPoe2Filter, POE2_LOCAL_BUILDS } from '../poe2/local-candidate.ts';
import {
  filterBelongsToGuide, filterNeedsContentCheck, generatePoe1BuildFilter, poe1BuildFilterState,
  poe2BuildFilterState, recommendedFilterPhase, recommendedStrictness,
} from './build-filter-files.ts';

function info(name: string, text: string): FilterFileInfo {
  return { name, ...parseFilterHeader(text), size: text.length, modified: 0 };
}

describe('inline build filters', () => {
  it('uses the existing phase vocabulary for both games', () => {
    expect(recommendedFilterPhase('poe1', 'leveling')).toBe('leveling');
    expect(recommendedFilterPhase('poe1', 'maps')).toBe('leveling');
    expect(recommendedFilterPhase('poe1', 'endgame')).toBe('endgame');
    expect(recommendedFilterPhase('poe2', 'leveling')).toBe('campaign');
    expect(recommendedFilterPhase('poe2', 'maps')).toBe('maps');
    expect(recommendedFilterPhase('poe2', 'endgame')).toBe('endgame');
    expect(recommendedStrictness('leveling')).toBe('soft');
    expect(recommendedStrictness('maps')).toBe('strict');
  });

  it('compiles build-specific PoE1 filters with unchanged ownership and strictness', () => {
    const id = BUILDS[0]!.id;
    const state = poe1BuildFilterState(id, 'endgame', 'uber')!;
    const filter = generatePoe1BuildFilter(state);
    const file = info(filter.fileName, filter.text);
    expect(filter.fileName).toMatch(/endgame-uber\.filter$/);
    expect(new URLSearchParams(file.selection!).get('build')).toBe(id);
    expect(new URLSearchParams(file.selection!).get('strictness')).toBe('uber');
    expect(filterBelongsToGuide(file, 'poe1', id)).toBe(true);
    expect(filterNeedsContentCheck(file, 'poe1', file.presetVersion!)).toBe(true);
    expect(filterNeedsContentCheck({...file, formatVersion: file.formatVersion! + 1}, 'poe1', file.presetVersion!)).toBe(false);
    expect(filterBelongsToGuide(file, 'poe2', id)).toBe(false);
    expect(filterBelongsToGuide(file, 'poe1', 'other')).toBe(false);
    expect(filterBelongsToGuide({ ...file, ambiguous: true }, 'poe1', id)).toBe(false);
    expect(poe1BuildFilterState('missing-guide', 'leveling', 'soft')).toBeNull();
  });

  it('uses all authored PoE2 profiles and never substitutes another build', () => {
    expect(POE2_LOCAL_BUILDS.length).toBeGreaterThan(0);
    for (const { id } of POE2_LOCAL_BUILDS) {
      const state = poe2BuildFilterState(id, 'maps', 'strict')!;
      const compiled = compileLocalPoe2Filter({ state, rules: [] });
      expect(compiled.ok, id).toBe(true);
      if (!compiled.ok) continue;
      const file = info(compiled.artifact.fileName, compiled.artifact.text);
      expect(file.name).toMatch(/maps-strict\.filter$/);
      expect(filterBelongsToGuide(file, 'poe2', id)).toBe(true);
      expect(filterNeedsContentCheck(file, 'poe2', file.presetVersion!)).toBe(true);
      expect(filterNeedsContentCheck({...file, formatVersion: file.formatVersion! + 1}, 'poe2', file.presetVersion!)).toBe(false);
      expect(filterBelongsToGuide(file, 'poe1', id)).toBe(false);
      expect(filterBelongsToGuide({ ...file, name: 'foreign.filter' }, 'poe2', id)).toBe(false);
      expect(filterBelongsToGuide({ ...file, selection: 'mode=family&family=minion' }, 'poe2', id)).toBe(false);
    }
    expect(poe2BuildFilterState('missing-guide', 'campaign', 'soft')).toBeNull();
  });
});
