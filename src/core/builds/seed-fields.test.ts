import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- the build-pipeline helper is plain ESM without a declaration file.
import { compileSeedFields } from '../../../scripts/builds-poe1/seed-fields.mjs';
import { measuredSteps, resolveMeasuredStep } from './steps.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const buildsDir = resolve(root, 'src/generated/poe1/builds');

describe('seed-derived fields', () => {
  it('derive exactly what the compiler published for every seed', () => {
    const files = readdirSync(seedsDir).filter((name) => name.endsWith('.yaml'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const seed = parse(readFileSync(resolve(seedsDir, file), 'utf8'));
      const fields = compileSeedFields(seed, file);
      const compiled = JSON.parse(
        readFileSync(resolve(buildsDir, `${seed.id}.json`), 'utf8'),
      );
      for (const key of [
        'ratings',
        'funRatings',
        'filter',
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
    }
  });

  it('carries an authored update notice outside the mechanics view', () => {
    const seed = parse(
      readFileSync(resolve(seedsDir, 'absolution-guardian.yaml'), 'utf8'),
    );
    seed.notice = 'Being re-authored for the next patch.';
    const fields = compileSeedFields(seed, 'absolution-guardian.yaml');
    expect(fields.output.notice).toBe(seed.notice);
    expect(fields.mechanics).not.toHaveProperty('notice');
  });

  it('does not include the measured tree in the refreshable seed view', () => {
    const seed = parse(
      readFileSync(resolve(seedsDir, 'absolution-guardian.yaml'), 'utf8'),
    );
    const fields = compileSeedFields(seed, 'absolution-guardian.yaml');
    expect(fields.output).not.toHaveProperty('tree');
  });

  it('keeps legacy level-100 endpoints on their existing band until opted into migration', () => {
    const seed = parse(
      readFileSync(resolve(seedsDir, 'meta-storm-burst-repulsion-hierophant.yaml'), 'utf8'),
    );
    const fields = compileSeedFields(seed, 'meta-storm-burst-repulsion-hierophant.yaml');
    const endpoint = fields.output.steps
      .flatMap((root: { sub: { id: string; band?: string }[] }) => root.sub)
      .find((step: { id: string; band?: string }) => step.id === 'endgame-minmax');
    expect(endpoint?.band).toBe('pinnacle');
    expect(measuredSteps(fields.output.steps).map(resolveMeasuredStep).at(-1)?.band).toBe('pinnacle');
  });
});
