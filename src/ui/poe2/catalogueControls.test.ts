import { describe, expect, it } from 'vitest';
import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import {
  DEFAULT_POE2_CATALOGUE_STATE,
  filterPoe2Builds,
  isDefaultPoe2CatalogueState,
  poe2CatalogueClasses,
  poe2CatalogueDirectionLabel,
  poe2CatalogueDps,
  poe2CatalogueTags,
  sortPoe2Builds,
} from './catalogueControls.ts';

function build(
  id: string,
  name: string,
  className: string,
  dps: readonly number[],
): Poe2BuildArtifact {
  return {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: '0.5.0',
    lifecycle: 'production',
    id,
    name,
    class: className,
    ascendancy: null,
    spirit: { enabled: false },
    charms: [],
    weaponSets: [],
    requirements: { attributes: [], resources: [] },
    skills: [],
    equipment: [],
    progression: dps.map((_, index) => ({
      id: `stage-${index}`,
      order: index,
      kind: 'campaign' as const,
      trigger: `Level ${index + 1} modeled checkpoint`,
      description: 'Fixture.',
      pobCode: `code-${id}-${index}`,
    })),
    evidence: {
      gameVersion: '0.5.0',
      pobVersion: 'v0.23.1',
      pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
      patchHash: 'a'.repeat(64),
      seedSha256: 'b'.repeat(64),
      status: 'verified',
      checkpoints: dps.map((value, index) => ({
        id: `stage-${index}`,
        passed: true,
        measurements: { hitDps: value },
        allocatedNodeIds: [],
        codeSha256: 'c'.repeat(64),
        pobCode: `code-${id}-${index}`,
      })),
    },
  } as Poe2BuildArtifact;
}

const builds = [
  build('beta', 'Beta', 'Warrior', [100, 500]),
  build('alpha', 'Alpha', 'Sorceress', [100, 500]),
  build('gamma', 'Gamma', 'Sorceress', [2000]),
];

describe('PoE 2 catalogue controls', () => {
  it('derives class options from the verified guides only', () => {
    expect(poe2CatalogueClasses(builds)).toEqual(['Sorceress', 'Warrior']);
    expect(poe2CatalogueClasses([])).toEqual([]);
  });

  it('filters by any selected class and treats an empty selection as all', () => {
    expect(filterPoe2Builds(builds, { classes: [] }).map((entry) => entry.id))
      .toEqual(['beta', 'alpha', 'gamma']);
    expect(filterPoe2Builds(builds, { classes: ['Sorceress'] }).map((entry) => entry.id))
      .toEqual(['alpha', 'gamma']);
    expect(filterPoe2Builds(builds, { classes: ['Sorceress', 'Warrior'] })).toHaveLength(3);
  });

  it('orders by the highest validated Hit DPS and breaks ties by name', () => {
    expect(sortPoe2Builds(builds, 'desc').map((entry) => entry.id))
      .toEqual(['gamma', 'alpha', 'beta']);
    expect(sortPoe2Builds(builds, 'asc').map((entry) => entry.id))
      .toEqual(['alpha', 'beta', 'gamma']);
  });

  it('uses zero when a guide has no code-matched measurement', () => {
    expect(poe2CatalogueDps(builds[0]!)).toBe(500);
    const noMeasurement = {
      ...builds[0]!,
      evidence: {
        ...builds[0]!.evidence,
        checkpoints: builds[0]!.evidence.checkpoints.map((checkpoint) => ({
          ...checkpoint,
          measurements: {},
        })),
      },
    };
    expect(poe2CatalogueDps(noMeasurement)).toBe(0);
  });

  it('filters by authored playstyle tags and never invents one', () => {
    const tagged = {
      ...builds[0]!,
      presentation: { tags: [{ kind: 'playstyle', label: 'Lightning' }] },
    };
    expect(poe2CatalogueTags([tagged])).toEqual(['Lightning']);
    expect(poe2CatalogueTags(builds)).toEqual([]);
    expect(filterPoe2Builds([tagged, builds[1]!], { classes: [], tags: ['Lightning'] })
      .map((entry) => entry.id)).toEqual([tagged.id]);
    expect(filterPoe2Builds([tagged], { classes: [], tags: [] })).toHaveLength(1);
  });

  it('reports the default state and its direction wording', () => {
    expect(isDefaultPoe2CatalogueState(DEFAULT_POE2_CATALOGUE_STATE)).toBe(true);
    expect(isDefaultPoe2CatalogueState({ ...DEFAULT_POE2_CATALOGUE_STATE, classes: ['Witch'] })).toBe(false);
    expect(isDefaultPoe2CatalogueState({ ...DEFAULT_POE2_CATALOGUE_STATE, view: 'list' })).toBe(false);
    expect(poe2CatalogueDirectionLabel('desc')).toBe('Highest DPS first');
    expect(poe2CatalogueDirectionLabel('asc')).toBe('Lowest DPS first');
  });
});
