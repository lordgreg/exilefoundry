import { describe, expect, it } from 'vitest';
import { type Poe2CandidateState } from '../poe2/candidate-state.ts';
import type { Poe2SavedBuild } from '../poe2/saved-builds.ts';
import type { SavedBuild } from '../presets/storage.ts';
import type { WizardState } from '../wizard-state.ts';
import {
  poe1SelectionId,
  poe2SelectionId,
  summarizePoe1SavedBuilds,
  summarizePoe2SavedBuilds,
} from './stored-filters.ts';
import { poe1VariantFileName } from './filter-variants.ts';

const OLD = 'old-presets';
const CURRENT = 'current-presets';

function poe1State(overrides: Partial<WizardState> = {}): WizardState {
  return {
    name: 'Storm Burst',
    mode: 'family',
    familyId: 'caster',
    ascendancyId: 'hierophant',
    buildId: '',
    scratchStart: 'hide',
    phase: 'endgame',
    strictness: 'soft',
    theme: 'rarity',
    sections: {
      gear: true,
      gems: true,
      currency: true,
      maps: true,
      uniques: true,
    },
    ...overrides,
  };
}

function poe1Build(overrides: Partial<SavedBuild> = {}): SavedBuild {
  return {
    id: 'saved-1',
    name: 'Storm Burst',
    createdAt: '2026-12-01T00:00:00.000Z',
    presetVersion: OLD,
    state: poe1State(),
    ...overrides,
  };
}

function poe2State(): Poe2CandidateState {
  return {
    mode: 'family',
    familyId: 'minion',
    phase: 'endgame',
    strictness: 'soft',
    theme: 'rarity',
  };
}

function poe2Build(): Poe2SavedBuild {
  return {
    id: 'saved-2',
    name: 'Minion Army',
    createdAt: '2026-12-01T00:00:00.000Z',
    presetVersion: OLD,
    state: poe2State(),
    rules: [],
  };
}

describe('saved-filter badge reconciliation', () => {
  it('treats a saved build as current when a current file covers it', () => {
    const identity = poe1SelectionId(poe1State());
    expect(identity).not.toBeNull();
    const summary = summarizePoe1SavedBuilds(
      [poe1Build()],
      CURRENT,
      new Set([identity!]),
    );
    expect(summary.total).toMatchObject({ current: 1, outdated: 0 });
  });

  it('keeps the badge outdated when no current file covers it', () => {
    const summary = summarizePoe1SavedBuilds([poe1Build()], CURRENT);
    expect(summary.total).toMatchObject({ current: 0, outdated: 1 });
  });

  it('does not clear a broken build when a file matches', () => {
    const identity = poe1SelectionId(poe1State());
    const summary = summarizePoe1SavedBuilds(
      [poe1Build({ customRules: {} as never })],
      CURRENT,
      new Set([identity!]),
    );
    expect(summary.total).toMatchObject({ current: 0, problem: 1 });
  });

  it('reconciles a PoE 2 saved build against its file selection identity', () => {
    const identity = poe2SelectionId(poe2State());
    const ids = { families: ['minion'], ascendancies: [], builds: [] };
    const current = summarizePoe2SavedBuilds(
      [poe2Build()],
      CURRENT,
      ids,
      new Set([identity]),
    );
    expect(current.total).toMatchObject({ current: 1, outdated: 0 });

    const stale = summarizePoe2SavedBuilds([poe2Build()], CURRENT, ids);
    expect(stale.total).toMatchObject({ current: 0, outdated: 1 });
  });
});

describe('saved-filter badge variants', () => {
  it('counts the official and custom folder files for one build selection', () => {
    const summary = summarizePoe1SavedBuilds([], CURRENT, new Set(), [
      { identity: 'build:absolution-guardian', fileName: 'exilefoundry-absolution-guardian-leveling-soft.filter', current: true },
      { identity: 'build:absolution-guardian', fileName: 'exilefoundry-absolution-guardian-leveling-soft-custom.filter', current: true },
    ]);
    expect(summary.builds['absolution-guardian']).toMatchObject({ total: 2, current: 2 });
  });

  it('reconciles a saved build with its file and still counts a separate official file', () => {
    const state = poe1State({ mode: 'build', buildId: 'absolution-guardian', familyId: 'minion', name: '' });
    const customRules = [{ action: 'Show' as const, baseTypes: ['Chaos Orb'] }];
    const build = poe1Build({ state, customRules });
    const expected = poe1VariantFileName(state, customRules.length, { id: build.id, name: build.name });
    expect(expected).toContain('-custom-');
    const matched = summarizePoe1SavedBuilds([build], CURRENT, new Set(), [
      { identity: 'build:absolution-guardian', fileName: expected, current: true },
    ]);
    expect(matched.builds['absolution-guardian']).toMatchObject({ total: 1, current: 1 });
    const both = summarizePoe1SavedBuilds([build], CURRENT, new Set(), [
      { identity: 'build:absolution-guardian', fileName: expected, current: true },
      { identity: 'build:absolution-guardian', fileName: 'exilefoundry-absolution-guardian-leveling-soft.filter', current: true },
    ]);
    expect(both.builds['absolution-guardian']).toMatchObject({ total: 2, current: 2 });
  });

  it('counts PoE 2 official and custom folder files without saved builds', () => {
    const ids = { families: ['minion'], ascendancies: [], builds: ['entangle-oracle'] };
    const summary = summarizePoe2SavedBuilds([], CURRENT, ids, new Set(), [
      { identity: 'build:entangle-oracle', fileName: 'exilefoundry2-entangle-oracle-maps-strict.filter', current: true },
      { identity: 'build:entangle-oracle', fileName: 'exilefoundry2-entangle-oracle-maps-strict-custom.filter', current: true },
    ]);
    expect(summary.builds['entangle-oracle']).toMatchObject({ total: 2, current: 2 });
  });
});
