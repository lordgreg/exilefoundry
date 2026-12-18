import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { baseTypes } from '../data/base-types.ts';
import { deriveGearFilter } from './poe1-guide.ts';
import { enrichPoe1 } from '../../compiled-data/poe1-guide.ts';
import { seedFiles } from '../../../scripts/builds-poe1/seeds.mjs';
import { measuredSteps, resolveMeasuredStep } from './steps.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const readRaw = (name: string) =>
  JSON.parse(readFileSync(resolve(seedsDir, name), 'utf8'));

describe('derived guide fields', () => {
  it('derives the presentation fields from every committed source guide', () => {
    const files = seedFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const raw = readRaw(file);
      const build = enrichPoe1(raw);
      expect(build.season?.id, `${file}/season`).toBe(raw.season);
      expect(build.season?.name, `${file}/season name`).toBeTruthy();
      expect(build.wickerman?.profile, `${file}/wickerman`).toBe(raw.wickerman.profile);
      expect(build.guide?.summary?.factsHash, `${file}/factsHash`).toMatch(/^[0-9a-f]{16}$/);
      expect(build.status, `${file}/status`).toBe('verified');
      const stepIds = build.steps?.flatMap((root) => root.sub.map((step) => step.id)) ?? [];
      expect(Object.keys(build.stepPlans ?? {}).sort(), `${file}/stepPlans`).toEqual([...stepIds].sort());
      for (const step of build.steps?.flatMap((root) => root.sub) ?? []) {
        expect(build.gemInfo?.[step.main], `${file}/${step.id} main gem`).toBeDefined();
        for (const group of step.gems ?? []) {
          for (const gem of group.gems) {
            const name = typeof gem === 'string' ? gem : gem.name;
            expect(build.gemInfo?.[name], `${file}/${step.id} ${name}`).toBeDefined();
          }
        }
      }
      expect(build.filter?.phases?.leveling?.slots, `${file}/filter`).toBeDefined();
      expect(build.filter?.phases?.endgame?.slots, `${file}/filter endgame`).toBeDefined();
    }
  });

  it('derives each phase filter from the authored measurement Inventory', () => {
    const seed = readRaw('summon-raging-spirit-necromancer.json');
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
    const filter = deriveGearFilter(seed, measurements, baseTypes, seed.filter);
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

  it('keeps legacy level-100 endpoints on their existing band until opted into migration', () => {
    const build = enrichPoe1(readRaw('meta-storm-burst-repulsion-hierophant.json'));
    const steps = build.steps!;
    const endpoint = steps
      .flatMap((root) => root.sub)
      .find((step) => step.id === 'endgame-minmax');
    expect(endpoint?.band).toBe('pinnacle');
    expect(measuredSteps(steps).map(resolveMeasuredStep).at(-1)?.band).toBe('pinnacle');
  });
});
