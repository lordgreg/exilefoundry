import { beforeEach, describe, expect, it } from 'vitest';
import type { BuildChip, BuildIndexEntry } from '../core/builds/types.ts';
import { discardLegacyBuilds } from './presets/storage.ts';
import {
  catalogueOptions,
  coerceCatalogueState,
  filterBuilds,
  isOutdatedGuide,
  keepKnown,
  latestCatalogueSeason,
  readCatalogueState,
  saveCatalogueState,
  clearCatalogueState,
  sortBuilds,
  DEFAULT_CATALOGUE_STATE,
  type CatalogueState,
} from './builds-catalogue.ts';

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

function build(
  id: string,
  options: {
    class?: BuildIndexEntry['class'];
    medal?: BuildIndexEntry['medal'];
    chips?: BuildChip[];
    verifiedAt?: string;
    updatedAt?: string;
    createdAt?: string;
    name?: string;
    seasonId?: string;
    seasonName?: string;
  } = {},
): BuildIndexEntry {
  return {
    id,
    name: options.name ?? id,
    class: options.class ?? 'Witch',
    ascendancyId: 'elementalist',
    family: 'caster',
    mainSkill: 'Arc',
    summary: 'A generated test build.',
    status: 'verified',
    seedHash: id,
    medal: options.medal,
    chips: options.chips ?? [{ label: 'SSF', kind: 'ssf' }],
    verifiedAt: options.verifiedAt,
    updatedAt: options.updatedAt,
    createdAt: options.createdAt,
    seasonId: options.seasonId,
    seasonName: options.seasonName,
  } as BuildIndexEntry;
}

const state = (overrides: Partial<CatalogueState> = {}): CatalogueState => ({
  ...DEFAULT_CATALOGUE_STATE,
  ...overrides,
});

let data: Map<string, string>;

beforeEach(() => {
  data = installStorage();
});

describe('catalogue settings', () => {
  it('starts with cards, newest order and no filters', () => {
    expect(readCatalogueState()).toEqual(DEFAULT_CATALOGUE_STATE);
  });

  it('round-trips every control and clears back to defaults', () => {
    saveCatalogueState(
      state({ view: 'list', sort: 'newest', direction: 'asc', classes: ['Witch'], tags: ['SSF'] }),
    );
    expect(readCatalogueState()).toEqual({
      view: 'list',
      sort: 'newest',
      direction: 'asc',
      classes: ['Witch'],
      tags: ['SSF'],
    });
    clearCatalogueState();
    expect(readCatalogueState()).toEqual(DEFAULT_CATALOGUE_STATE);
    expect(data.size).toBe(0);
  });

  it('drops a malformed or unknown stored state instead of trusting it', () => {
    expect(coerceCatalogueState({ view: 'grid', sort: 'chaos', direction: 'sideways', classes: 'Witch' }))
      .toEqual(DEFAULT_CATALOGUE_STATE);
    expect(coerceCatalogueState({ classes: ['Witch', 'Witch', 3], tags: ['SSF', null] })).toEqual({
      ...DEFAULT_CATALOGUE_STATE,
      classes: ['Witch'],
      tags: ['SSF'],
    });
    saveCatalogueState(state({ view: 'list' }));
    data.set([...data.keys()][0]!, '{not json');
    expect(readCatalogueState()).toEqual(DEFAULT_CATALOGUE_STATE);
  });

  it('ignores the legacy saved-build key', () => {
    data.set('filterpath.builds.v1', '[]');
    expect(readCatalogueState()).toEqual(DEFAULT_CATALOGUE_STATE);
  });

  it('keeps its own key when the builder discards legacy saved builds', () => {
    // The builder deletes `filterpath.builds.v1` on load. The catalogue used to
    // share that key, so opening the filter page reset the card/list choice.
    saveCatalogueState(state({ view: 'list', sort: 'newest' }));
    data.set('filterpath.builds.v1', '[]');
    discardLegacyBuilds();
    expect(readCatalogueState()).toEqual(state({ view: 'list', sort: 'newest' }));
  });

  it('keeps only selections that still exist', () => {
    expect(keepKnown(['Witch', 'Templar', 'Gone'], ['Witch', 'Templar'])).toEqual([
      'Witch',
      'Templar',
    ]);
  });
});

describe('catalogue options', () => {
  it('lists each class and chip label once, sorted', () => {
    const options = catalogueOptions([
      build('a', {
        class: 'Witch',
        chips: [
          { label: 'SSF', kind: 'ssf' },
          { label: 'Minion', kind: 'playstyle' },
        ],
      }),
      build('b', {
        class: 'Templar',
        chips: [
          { label: 'SSF', kind: 'ssf' },
          { label: 'Fast clear', kind: 'note' },
        ],
      }),
    ]);
    expect(options.classes).toEqual(['Templar', 'Witch']);
    expect(options.tags).toEqual(['Fast clear', 'Minion', 'SSF']);
  });

  it('does not offer a league as a tag', () => {
    const options = catalogueOptions([
      build('a', {
        chips: [
          { label: 'SSF', kind: 'ssf' },
          { label: 'Covens', kind: 'season' },
        ],
      }),
    ]);
    expect(options.tags).toEqual(['SSF']);
  });
});

describe('current league', () => {
  it('uses the newest guide season and marks every other season outdated', () => {
    const current = build('current', {
      verifiedAt: '2026-12-11',
      seasonId: 'conquerors-of-wraeclast',
      seasonName: 'Conquerors of Wraeclast',
    });
    const older = build('older', {
      verifiedAt: '2026-12-07',
      seasonId: 'forbidden-rites',
      seasonName: 'Forbidden Rites',
    });
    expect(latestCatalogueSeason([older, current])).toEqual({
      id: 'conquerors-of-wraeclast',
      name: 'Conquerors of Wraeclast',
    });
    expect(isOutdatedGuide(current, latestCatalogueSeason([older, current]))).toBe(false);
    expect(isOutdatedGuide(older, latestCatalogueSeason([older, current]))).toBe(true);
  });
});

describe('catalogue filters', () => {
  const builds = [
    build('witch-minion', {
      class: 'Witch',
      chips: [
        { label: 'SSF', kind: 'ssf' },
        { label: 'Minion', kind: 'playstyle' },
      ],
    }),
    build('templar-minion', {
      class: 'Templar',
      chips: [
        { label: 'SSF', kind: 'ssf' },
        { label: 'Minion', kind: 'playstyle' },
      ],
    }),
    build('ranger-bow', {
      class: 'Ranger',
      chips: [
        { label: 'SSF', kind: 'ssf' },
        { label: 'Fast clear', kind: 'note' },
      ],
    }),
  ];

  it('ORs within a facet and ANDs across facets', () => {
    expect(filterBuilds(builds, state({ classes: ['Witch', 'Templar'] })).map((b) => b.id)).toEqual([
      'witch-minion',
      'templar-minion',
    ]);
    expect(
      filterBuilds(builds, state({ classes: ['Witch', 'Templar'], tags: ['Fast clear'] })),
    ).toEqual([]);
    expect(filterBuilds(builds, state({ tags: ['Fast clear'] })).map((b) => b.id)).toEqual([
      'ranger-bow',
    ]);
  });

  it('treats an empty facet as all and matches a build with no chips only when unfiltered', () => {
    expect(filterBuilds(builds, state())).toHaveLength(3);
    const unchanged = [build('no-chips', { chips: [] })];
    expect(filterBuilds(unchanged, state())).toHaveLength(1);
    expect(filterBuilds(unchanged, state({ tags: ['SSF'] }))).toHaveLength(0);
  });
});

describe('catalogue order', () => {
  const builds = [
    build('a', {
      name: 'Alpha',
      class: 'Witch',
      medal: 'B',
      updatedAt: '2026-11-26T18:00:00.000Z',
    }),
    build('b', {
      name: 'Bravo',
      class: 'Templar',
      medal: 'S',
      updatedAt: '2026-11-26T19:00:00.000Z',
    }),
    build('c', {
      name: 'Charlie',
      class: 'Ranger',
      medal: 'A',
      updatedAt: '2026-11-26T17:00:00.000Z',
    }),
  ];

  it('orders by medal with the best first by default', () => {
    expect(sortBuilds(builds, 'tier', 'desc').map((b) => b.id)).toEqual(['b', 'c', 'a']);
    expect(sortBuilds(builds, 'tier', 'asc').map((b) => b.id)).toEqual(['a', 'c', 'b']);
  });

  it('orders by authored update date and keeps unknown dates last in both directions', () => {
    const unknown = build('d', { name: 'Delta' });
    expect(sortBuilds([...builds, unknown], 'newest', 'desc').map((b) => b.id)).toEqual([
      'b',
      'a',
      'c',
      'd',
    ]);
    expect(sortBuilds([...builds, unknown], 'newest', 'asc').map((b) => b.id)).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('distinguishes publication from guide updates without using verification dates', () => {
    const older = build('older', {
      createdAt: '2026-12-07', updatedAt: '2026-12-15', verifiedAt: '2026-12-07',
    });
    const newer = build('newer', {
      createdAt: '2026-12-11', updatedAt: '2026-12-11', verifiedAt: '2026-12-16',
    });
    const unknown = build('unknown', { verifiedAt: '2026-12-17' });
    const entries = [older, newer, unknown];
    expect(sortBuilds(entries, 'created', 'desc').map((b) => b.id)).toEqual(['newer', 'older', 'unknown']);
    expect(sortBuilds(entries, 'created', 'asc').map((b) => b.id)).toEqual(['older', 'newer', 'unknown']);
    expect(sortBuilds(entries, 'newest', 'desc').map((b) => b.id)).toEqual(['older', 'newer', 'unknown']);
  });

  it('breaks a same-day update tie by the authored date, so both directions differ', () => {
    const older = build('older', { name: 'Zulu', updatedAt: '2026-12-11', createdAt: '2026-12-07' });
    const newer = build('newer', { name: 'Alpha', updatedAt: '2026-12-11', createdAt: '2026-12-11' });
    expect(sortBuilds([older, newer], 'newest', 'desc').map((b) => b.id)).toEqual(['newer', 'older']);
    expect(sortBuilds([older, newer], 'newest', 'asc').map((b) => b.id)).toEqual(['older', 'newer']);
  });

  it('breaks ties by name so the same controls always give the same page', () => {
    const tieA = build('tie-a', { name: 'Zulu', medal: 'A' });
    const tieB = build('tie-b', { name: 'Alpha', medal: 'A' });
    expect(sortBuilds([tieA, tieB], 'tier', 'desc').map((b) => b.id)).toEqual(['tie-b', 'tie-a']);
  });

  it('does not mutate the input order', () => {
    const original = builds.map((b) => b.id);
    sortBuilds(builds, 'newest', 'asc');
    expect(builds.map((b) => b.id)).toEqual(original);
  });

  it('migrates legacy catalogue state to the new key', () => {
    const data = installStorage();
    const legacyState: CatalogueState = {
      view: 'list',
      sort: 'newest',
      direction: 'asc',
      classes: ['Witch'],
      tags: ['SSF'],
    };
    data.set('filterpath.catalogue.v1', JSON.stringify(legacyState));
    expect(readCatalogueState()).toEqual(legacyState);
    expect(data.get('exilefoundry.catalogue.v1')).toBe(JSON.stringify(legacyState));
    expect(data.has('filterpath.catalogue.v1')).toBe(false);
  });
});
