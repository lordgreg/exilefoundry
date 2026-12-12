import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteGameBuild,
  listGameBuilds,
  saveGameBuild,
} from '../presets/storage.ts';
import {
  deletePoe2Build,
  listPoe2SavedBuilds,
  savePoe2Build,
  updatePoe2Build,
} from './saved-builds.ts';
import { testCatalogue } from './catalogue-fixture.ts';
import { poe2CatalogueIds } from './catalogue.ts';
import type { Poe2CandidateState } from './candidate-state.ts';

function installStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

let data: Map<string, string>;
const ids = poe2CatalogueIds(testCatalogue);
const state: Poe2CandidateState = {
  mode: 'family',
  familyId: 'crossbow',
  phase: 'campaign',
  strictness: 'soft',
  theme: 'catppuccin',
};

beforeEach(() => {
  data = installStorage();
});

describe('PoE 2 saved builds', () => {
  it('saves, lists and updates only in the PoE 2 storage scope with registry-valid rules', () => {
    const poe1 = saveGameBuild('poe1', 'PoE 1 build', {
      mode: 'start',
      familyId: 'bow',
    });
    const rules = [
      { action: 'Show' as const, Class: 'Crossbows' },
      { action: 'Show' as const, BaseType: 'Gold' },
    ];
    const saved = savePoe2Build(
      {
        name: 'Crossbow beta',
        state,
        rules,
        presetVersion: 'poe2-hash',
      },
      ids,
    );
    expect(saved).toMatchObject({
      name: 'Crossbow beta',
      state,
      rules,
      presetVersion: 'poe2-hash',
    });
    expect(listPoe2SavedBuilds(ids).map((build) => build.id)).toEqual([saved!.id]);
    expect(listGameBuilds('poe1').map((build) => build.id)).toEqual([poe1.id]);

    const updated = updatePoe2Build(
      saved!.id,
      { name: 'Renamed', state: { ...state, phase: 'endgame' }, rules: [] },
      ids,
    );
    expect(updated).toMatchObject({ id: saved!.id, name: 'Renamed' });
    expect(updated?.state).toMatchObject({ phase: 'endgame' });
    expect(listGameBuilds('poe1')).toHaveLength(1);
  });

  it('marks unsupported selections, unreadable rules, and registry-invalid rules', () => {
    const invalidSelection = saveGameBuild('poe2', 'Old selection', {
      mode: 'family',
      familyId: 'poe1-minion',
      phase: 'campaign',
      strictness: 'soft',
    });
    const invalidRules = saveGameBuild('poe2', 'Bad rules', state, [null]);
    const invalidRegistry = saveGameBuild('poe2', 'Invalid registry', state, [
      { action: 'Show', Class: 'Waystones' },
      { action: 'Hide', Class: 'Crossbows' },
      { action: 'Show', BaseType: 'NotABase' },
    ]);
    const view = listPoe2SavedBuilds(ids);
    expect(view.find((build) => build.id === invalidSelection.id)).toMatchObject({
      state: null,
      problem: 'This saved selection is no longer supported by the PoE 2 beta.',
    });
    expect(view.find((build) => build.id === invalidRules.id)).toMatchObject({
      problem: 'This saved build has unreadable My rules.',
    });
    const invalidRegistryView = view.find((build) => build.id === invalidRegistry.id);
    expect(invalidRegistryView?.problem).toContain('invalid My rules');
    // Valid rules should still be present
    expect(invalidRegistryView?.rules).toEqual([{ action: 'Show', Class: 'Waystones' }]);
  });

  it('rejects invalid saves and deletes only the requested PoE 2 build', () => {
    const poe1 = saveGameBuild('poe1', 'PoE 1 build', { mode: 'start' });
    const saved = savePoe2Build({ name: 'Keep', state, rules: [] }, ids);
    const doomed = savePoe2Build({ name: 'Delete', state, rules: [] }, ids);
    expect(
      savePoe2Build(
        { name: 'Bad', state: { ...state, familyId: 'missing' } as never, rules: [] },
        ids,
      ),
    ).toBeNull();
    expect(
      savePoe2Build(
        { name: 'Bad rules', state, rules: [null as unknown as Record<string, unknown>] },
        ids,
      ),
    ).toBeNull();
    expect(
      savePoe2Build(
        { name: 'Bad registry', state, rules: [{ action: 'Hide' as const, Class: 'Crossbows' }] },
        ids,
      ),
    ).toBeNull();

    deletePoe2Build(doomed!.id);
    expect(listPoe2SavedBuilds(ids).map((build) => build.id)).toEqual([saved!.id]);
    expect(listGameBuilds('poe1').map((build) => build.id)).toEqual([poe1.id]);

    deleteGameBuild('poe1', poe1.id);
    expect(data.get('exilefoundry.builds.v2.poe2')).toContain(saved!.id);
  });

  it('migrates legacy PoE 2 saved builds to the new key', () => {
    const legacy = [
      {
        id: 'build-1',
        name: 'Legacy PoE 2',
        createdAt: '2025-01-01T00:00:00.000Z',
        state,
      },
    ];
    data.set('filterpath.builds.v2.poe2', JSON.stringify(legacy));
    expect(listPoe2SavedBuilds(ids).map((b) => b.id)).toEqual(['build-1']);
    expect(data.get('exilefoundry.builds.v2.poe2')).toBe(JSON.stringify(legacy));
    expect(data.has('filterpath.builds.v2.poe2')).toBe(false);
  });
});
