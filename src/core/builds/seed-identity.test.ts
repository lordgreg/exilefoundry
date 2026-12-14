import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { contentHash12, seedHashFor } from './seed-identity.ts';
import { mechanicsOf } from './seed-hash.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const presetsDir = resolve(root, 'src/presets/poe1');
const buildsDir = resolve(root, 'src/generated/poe1/builds');

const profileDefs = parse(
  readFileSync(resolve(presetsDir, 'gear/profiles.yaml'), 'utf8'),
).profiles ?? {};
const budgets = parse(readFileSync(resolve(presetsDir, 'gear/budgets.yaml'), 'utf8'));

describe('seed identity', () => {
  it('is the compiler mechanics hash, not a second implementation', () => {
    const seed = {
      id: 'fixture',
      gearProfile: 'caster',
      ratings: { tankiness: 5, singleTarget: 5, clear: 5, cost: 5 },
      leveling: { swaps: [{ gem: 'Frostblink', fromLevel: 4 }], brackets: [] },
    };
    const manual = contentHash12({
      ...mechanicsOf(seed),
      gearProfileHash: contentHash12(profileDefs.caster ?? {}),
      budgetsHash: contentHash12(budgets),
    });
    expect(seedHashFor(seed, profileDefs, budgets)).toBe(manual);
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
    expect(seedHashFor(edited, profileDefs, budgets)).toBe(seedHashFor(seed, profileDefs, budgets));
    expect(seedHashFor({ ...edited, steps: { leveling: { sub: [{ id: 'start', level: 2, main: 'Arc' }] } } }, profileDefs, budgets))
      .not.toBe(seedHashFor(seed, profileDefs, budgets));
  });

  it('matches every compiled seedHash, so signing cannot compare against another recipe', () => {
    const files = readdirSync(seedsDir).filter((name) => name.endsWith('.yaml'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const id = file.slice(0, -'.yaml'.length);
      const seed = parse(readFileSync(resolve(seedsDir, file), 'utf8'));
      const compiled = JSON.parse(
        readFileSync(resolve(buildsDir, `${id}.json`), 'utf8'),
      ) as { seedHash: string };
      expect(seedHashFor(seed, profileDefs, budgets), id).toBe(compiled.seedHash);
    }
  });

  it('hashes the authored seed before the verifier injects ascendancyName', () => {
    const seed = parse(
      readFileSync(resolve(seedsDir, 'absolution-guardian.yaml'), 'utf8'),
    );
    const compiled = JSON.parse(
      readFileSync(resolve(buildsDir, 'absolution-guardian.json'), 'utf8'),
    ) as { seedHash: string };
    const authored = seedHashFor(seed, profileDefs, budgets);
    const injected = seedHashFor(
      { ...seed, ascendancyName: 'Guardian' },
      profileDefs,
      budgets,
    );
    expect(authored).toBe(compiled.seedHash);
    expect(injected).not.toBe(authored);
  });
});
