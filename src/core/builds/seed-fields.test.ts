import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- the build-pipeline helper is plain ESM without a declaration file.
import { compileSeedFields, deriveGearFilter } from '../../../scripts/builds-poe1/seed-fields.mjs';
import { readSeed, seedFiles } from '../../../scripts/builds-poe1/seeds.mjs';
import { measuredSteps, resolveMeasuredStep } from './steps.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const buildsDir = resolve(root, 'src/generated/poe1/builds');

describe('seed-derived fields', () => {
  it('derive exactly what the compiler published for every seed', () => {
    const files = seedFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const seed = readSeed(resolve(seedsDir, file));
      const fields = compileSeedFields(seed, file);
      const compiled = JSON.parse(
        readFileSync(resolve(buildsDir, `${seed.id}.json`), 'utf8'),
      );
      for (const key of [
        'ratings',
        'funRatings',
        'season',
        'changelog',
        'wickerman',
        'stepPlans',
        'gemInfo',
        'steps',
        'name',
        'class',
        'ascendancyId',
        'family',
        'mainSkill',
        'summary',
        'pros',
        'cons',
        'uniques',
        'pantheon',
        'bandit',
        'ascendancyOrder',
      ]) {
        expect(compiled[key], `${seed.id}/${key}`).toEqual(fields.output[key]);
      }
      expect(
        deriveGearFilter(seed, compiled.measurements ?? {}),
        `${seed.id}/filter`,
      ).toEqual(compiled.filter);
    }
  });

  it('derives each phase filter from the authored measurement Inventory', () => {
    const seed = readSeed(resolve(seedsDir, 'summon-raging-spirit-necromancer.json'));
    const measurements = {
      'leveling-1-12': {
        gear: [{ slot: 'Weapon 1', base: 'Driftwood Wand' }],
      },
      'maps-white': {
        gear: [
          { slot: 'Weapon 1', base: 'Convoking Wand' },
          { slot: 'Weapon 2', base: 'Chiming Spirit Shield' },
        ],
      },
      'endgame-pinnacle': {
        gear: [
          { slot: 'Weapon 1', base: 'Convoking Wand' },
          { slot: 'Weapon 2', base: 'Chiming Spirit Shield' },
        ],
      },
    };
    const filter = deriveGearFilter(seed, measurements);
    expect(filter.phases?.leveling?.slots.weapon).toMatchObject({
      bases: ['Driftwood Wand'],
      itemClasses: ['Wand'],
    });
    expect(filter.phases?.endgame?.slots.weapon).toMatchObject({
      bases: ['Convoking Wand'],
    });
    expect(filter.phases?.endgame?.slots.offhand).toMatchObject({
      bases: ['Chiming Spirit Shield'],
    });
  });

  it('carries an authored update notice outside the mechanics view', () => {
    const seed = readSeed(resolve(seedsDir, 'absolution-guardian.json'));
    seed.notice = 'Being re-authored for the next patch.';
    const fields = compileSeedFields(seed, 'absolution-guardian.json');
    expect(fields.output.notice).toBe(seed.notice);
    expect(fields.mechanics).not.toHaveProperty('notice');
  });

  it('does not include the measured tree in the refreshable seed view', () => {
    const seed = readSeed(resolve(seedsDir, 'absolution-guardian.json'));
    const fields = compileSeedFields(seed, 'absolution-guardian.json');
    expect(fields.output).not.toHaveProperty('tree');
  });

  it('keeps legacy level-100 endpoints on their existing band until opted into migration', () => {
    const seed = readSeed(resolve(seedsDir, 'meta-storm-burst-repulsion-hierophant.json'));
    const fields = compileSeedFields(seed, 'meta-storm-burst-repulsion-hierophant.json');
    const endpoint = fields.output.steps
      .flatMap((root: { sub: { id: string; band?: string }[] }) => root.sub)
      .find((step: { id: string; band?: string }) => step.id === 'endgame-minmax');
    expect(endpoint?.band).toBe('pinnacle');
    expect(measuredSteps(fields.output.steps).map(resolveMeasuredStep).at(-1)?.band).toBe('pinnacle');
  });
});
