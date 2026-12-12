import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../wizard-state.ts';
import {
  deleteBuild,
  deleteGameBuild,
  discardLegacyBuilds,
  listBuilds,
  listGameBuilds,
  saveGameBuild,
  updateGameBuild,
  saveBuild,
  updateBuild,
} from './storage.ts';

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

beforeEach(() => {
  data = installStorage();
});

describe('saved builds', () => {
  it('loads a serialized saved build and its user rules under the shipped key', () => {
    data.set(
      'filterpath.builds.v2',
      JSON.stringify([
        {
          id: 'build-1700000000000',
          name: 'Bow maps',
          createdAt: '2023-11-14T22:13:20.000Z',
          presetVersion: 'released-preset-hash',
          state: {
            name: '',
            mode: 'family',
            familyId: 'bow',
            ascendancyId: 'deadeye',
            leagueId: 'standard',
            skillId: 'lightning-arrow',
            buildId: '',
            scratchStart: 'hide',
            phase: 'endgame',
            strictness: 'strict',
            theme: 'rarity',
            sections: {
              gear: true,
              gems: true,
              currency: true,
              maps: true,
              uniques: true,
            },
          },
          customRules: [
            { action: 'Show', section: 'custom', baseTypes: ['Thicket Bow'] },
          ],
        },
      ]),
    );

    expect(listBuilds()).toEqual([
      {
        id: 'build-1700000000000',
        name: 'Bow maps',
        createdAt: '2023-11-14T22:13:20.000Z',
        presetVersion: 'released-preset-hash',
        state: {
          name: '',
          mode: 'family',
          familyId: 'bow',
          ascendancyId: 'deadeye',
          leagueId: 'standard',
          skillId: 'lightning-arrow',
          buildId: '',
          scratchStart: 'hide',
          phase: 'endgame',
          strictness: 'strict',
          theme: 'rarity',
          sections: {
            gear: true,
            gems: true,
            currency: true,
            maps: true,
            uniques: true,
          },
        },
        customRules: [
          { action: 'Show', section: 'custom', baseTypes: ['Thicket Bow'] },
        ],
      },
    ]);
  });

  it('creates and updates a build in place', () => {
    const state = { ...DEFAULT_STATE, name: 'minion' };
    const created = saveBuild('minion', state, [
      { action: 'Show', section: 'custom' },
    ]);
    expect(created.updatedAt).toBeUndefined();
    expect(created.presetVersion).toBeTruthy();

    const updated = updateBuild(
      created.id,
      'Vortex',
      { ...state, name: 'Vortex', phase: 'endgame' },
      [],
    );

    expect(updated?.id).toBe(created.id);
    expect(updated?.createdAt).toBe(created.createdAt);
    expect(updated?.updatedAt).toBeTruthy();
    expect(updated?.name).toBe('Vortex');
    expect(updated?.state.phase).toBe('endgame');
    expect(updated?.customRules).toBeUndefined();

    const [stored] = listBuilds();
    expect(stored?.name).toBe('Vortex');
    expect(stored?.customRules).toBeUndefined();
  });

  it('returns null when updating a missing build', () => {
    expect(updateBuild('missing', 'x', DEFAULT_STATE)).toBeNull();
  });

  it('deletes a build', () => {
    const build = saveBuild('one', DEFAULT_STATE);
    expect(listBuilds()).toHaveLength(1);
    deleteBuild(build.id);
    expect(listBuilds()).toEqual([]);
  });

  it('discards the legacy builds key once', () => {
    data.set('filterpath.builds.v1', '[]');
    expect(discardLegacyBuilds()).toBe(true);
    expect(data.has('filterpath.builds.v1')).toBe(false);
    expect(discardLegacyBuilds()).toBe(false);
  });

  it('keeps PoE 1 and PoE 2 builds independent for the same selection', () => {
    data.set('filterpath.builds.v1', 'legacy');
    const poe2 = saveGameBuild('poe2', 'same', DEFAULT_STATE, undefined, 'poe2-hash');

    expect(data.get('filterpath.builds.v1')).toBe('legacy');
    const poe1 = saveBuild('same', DEFAULT_STATE);
    expect(listGameBuilds('poe1')).toEqual([poe1]);
    expect(listGameBuilds('poe2')).toEqual([poe2]);
    expect(poe2.presetVersion).toBe('poe2-hash');
    deleteGameBuild('poe2', poe2.id);
    expect(listBuilds()).toEqual([poe1]);
    expect(data.has('filterpath.builds.v1')).toBe(false);
  });

  it('never applies the PoE 1 preset hash to PoE 2 builds', () => {
    const state = { game: 'poe2', selection: { futureField: true } };
    const created = saveGameBuild('poe2', 'opaque', state, [{ futureRule: true }]);
    expect(created.presetVersion).toBeUndefined();
    expect(created.state).toEqual(state);
    const updated = updateGameBuild('poe2', created.id, 'updated', state, [], 'poe2-hash');
    expect(updated?.presetVersion).toBe('poe2-hash');
    expect(updated?.customRules).toBeUndefined();
    expect(updateGameBuild('poe2', created.id, 'unknown version', state)?.presetVersion).toBeUndefined();
  });

  it('preserves PoE 2 JSON scalar state through save, list, and update', () => {
    const stringBuild = saveGameBuild('poe2', 'string', 'future-selection-v1');
    const numberBuild = saveGameBuild('poe2', 'number', 17);
    const nullBuild = saveGameBuild('poe2', 'null', null);

    expect(listGameBuilds('poe2').map((build) => build.state)).toEqual(
      expect.arrayContaining([null, 17, 'future-selection-v1']),
    );
    expect(updateGameBuild('poe2', stringBuild.id, 'updated', 'future-selection-v2')?.state)
      .toBe('future-selection-v2');
    expect(listGameBuilds('poe2').map((build) => build.state)).toContain(17);
    expect(listGameBuilds('poe2').map((build) => build.state)).toContain(null);
    expect(numberBuild.state).toBe(17);
    expect(nullBuild.state).toBeNull();
  });

  it('ignores malformed date rows without hiding valid saved builds', () => {
    const valid = saveGameBuild('poe2', 'valid', 'scalar');
    data.set(
      'filterpath.builds.v2.poe2',
      JSON.stringify([
        ...listGameBuilds('poe2'),
        { id: 'bad-created', name: 'bad', createdAt: 123, state: 'x' },
        { id: 'bad-updated', name: 'bad', createdAt: valid.createdAt, updatedAt: 123, state: 'x' },
      ]),
    );

    expect(listGameBuilds('poe2').map((build) => build.id)).toContain(valid.id);
    expect(listGameBuilds('poe2').map((build) => build.id)).not.toContain('bad-created');
    expect(listGameBuilds('poe2').map((build) => build.id)).not.toContain('bad-updated');
    expect(updateGameBuild('poe2', valid.id, 'still valid', 'scalar-2')).not.toBeNull();
    expect(listGameBuilds('poe2').map((build) => build.id)).toContain(valid.id);
  });
});
