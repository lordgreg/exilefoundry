import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contentHash12, seedHashFor } from './seed-identity.ts';
import { mechanicsOf } from './seed-hash.ts';
import { poe1SeedFromSource } from './poe1-guide.ts';
import { enrichPoe1 } from '../../compiled-data/poe1-guide.ts';
import { seedFiles } from '../../../scripts/builds-poe1/seeds.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const support = JSON.parse(
  readFileSync(resolve(root, 'src/generated/poe1/build-support.json'), 'utf8'),
);
const readRaw = (name: string) =>
  JSON.parse(readFileSync(resolve(seedsDir, name), 'utf8'));

describe('seed identity', () => {
  it('is the mechanics hash, not a second implementation', () => {
    const seed = {
      id: 'fixture',
      gearProfile: 'caster',
      ratings: { tankiness: 5, singleTarget: 5, clear: 5, cost: 5 },
      leveling: { swaps: [{ gem: 'Frostblink', fromLevel: 4 }], brackets: [] },
    };
    const manual = contentHash12({
      ...mechanicsOf(seed),
      gearProfileHash: contentHash12(support.gearProfiles.caster ?? {}),
      budgetsHash: contentHash12(support.budgets),
    });
    expect(seedHashFor(seed, support.gearProfiles, support.budgets)).toBe(manual);
  });

  it('keeps frozen snapshot identity when catalogue copy and switch instructions change', () => {
    const seed = {
      id: 'fixture',
      summary: 'Old description',
      pros: [{ text: 'Old advantage', weight: 2 }],
      cons: [{ text: 'Old drawback', weight: 1 }],
      steps: { leveling: { sub: [{ id: 'start', level: 1, main: 'Arc', switchWhen: 'Old switch advice' }] } },
    };
    const edited = {
      ...seed,
      summary: 'Short description',
      pros: [{ text: 'Short advantage', weight: 2 }],
      cons: [{ text: 'Short drawback', weight: 1 }],
      steps: { leveling: { sub: [{ id: 'start', level: 1, main: 'Arc', switchWhen: 'New switch advice' }] } },
    };
    expect(seedHashFor(edited, support.gearProfiles, support.budgets))
      .toBe(seedHashFor(seed, support.gearProfiles, support.budgets));
    expect(seedHashFor(
      { ...edited, steps: { leveling: { sub: [{ id: 'start', level: 2, main: 'Arc' }] } } },
      support.gearProfiles,
      support.budgets,
    )).not.toBe(seedHashFor(seed, support.gearProfiles, support.budgets));
  });

  it('matches every enriched seedHash, so identity cannot compare against another recipe', () => {
    const files = seedFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const raw = readRaw(file);
      const seed = poe1SeedFromSource(raw);
      const build = enrichPoe1(raw);
      expect(seedHashFor(seed, support.gearProfiles, support.budgets), file).toBe(build.seedHash);
    }
  });

  it('hashes the authored seed before the verifier injects ascendancyName', () => {
    const raw = readRaw('absolution-guardian.json');
    const seed = poe1SeedFromSource(raw);
    const authored = seedHashFor(seed, support.gearProfiles, support.budgets);
    const injected = seedHashFor(
      { ...seed, ascendancyName: 'Guardian' },
      support.gearProfiles,
      support.budgets,
    );
    expect(authored).toBe(enrichPoe1(raw).seedHash);
    expect(injected).not.toBe(authored);
  });
});
