/**
 * Authored PoE 1 build guides are JSON files under src/builds-poe1/.
 *
 * Each file is both the source guide and the compiled build the browser reads,
 * matching the PoE 2 layout. `seedFromBuild` reconstructs the authored seed
 * view used by the compiler, verifier and tests without duplicating data.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const seedsDir = resolve(root, 'src/builds-poe1');

export function seedFiles(dir = seedsDir) {
  return readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
}

export function readSeedSource(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

const DERIVED_BUILD_KEYS = [
  'status',
  'measurements',
  'patch',
  'pipeline',
  'filter',
  'stepPlans',
  'gemInfo',
  'seedHash',
  'medal',
];

function rawGuide(guide) {
  const raw = {};
  for (const [id, section] of Object.entries(guide ?? {})) {
    raw[id] = {
      text: section.text,
      ...(section.facts?.length ? { facts: section.facts } : {}),
      ...(section.signed ? { signed: section.signed } : {}),
    };
  }
  return raw;
}

function rawSteps(steps) {
  if (!Array.isArray(steps)) return steps;
  return Object.fromEntries(
    steps.map((root) => [
      root.id,
      {
        sub: (root.sub ?? []).map(({ root: _root, from: _from, ...step }) => step),
      },
    ]),
  );
}

function rawTree(tree) {
  const raw = {};
  for (const key of ['targets', 'keystones', 'planSwap']) {
    if (tree?.[key] !== undefined) raw[key] = tree[key];
  }
  return raw;
}

/**
 * The authored seed view of a compiled build. Derived fields and compiled
 * shapes are removed; fields that changed shape (season, Wickerman, tree,
 * steps, guide, changelog) are mapped back to their source form.
 */
export function seedFromBuild(build) {
  const seed = { ...build };
  for (const key of DERIVED_BUILD_KEYS) delete seed[key];
  delete seed.snapshot;
  if (Array.isArray(build.steps)) seed.steps = rawSteps(build.steps);
  if (build.guide) seed.guide = rawGuide(build.guide);
  if (build.tree) seed.tree = rawTree(build.tree);
  if (build.season && typeof build.season === 'object') seed.season = build.season.id;
  if (build.wickerman && typeof build.wickerman === 'object') {
    seed.wickerman = { profile: build.wickerman.profile };
  }
  if (Array.isArray(build.changelog)) {
    seed.changelog = build.changelog.map(({ seasonName: _seasonName, ...entry }) => entry);
  }
  if (build.filterOverrides) {
    seed.filter = build.filterOverrides;
    delete seed.filterOverrides;
  }
  return seed;
}

export function readSeed(path) {
  return seedFromBuild(readSeedSource(path));
}

export function readBuild(path) {
  return readSeedSource(path);
}
