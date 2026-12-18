/**
 * Node-side wrapper around the browser-safe PoE 1 guide enricher.
 *
 * Scripts that need a complete Build object read the committed source guide
 * plus the generated support data and call the same derivation module the
 * browser uses, so there is no separate compiler implementation.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { enrichPoe1Guide } from '../../src/core/builds/poe1-guide.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (path) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));

const data = {
  baseItems: readJson('src/core/data/base-types.json').items,
  gemLevels: readJson('src/generated/poe1/gem-levels.json').gems,
  support: readJson('src/generated/poe1/build-support.json'),
  patchFacts: readJson('src/generated/poe1/patch-facts.json'),
};

export function enrichPoe1Source(source) {
  return enrichPoe1Guide(source, data);
}

export function readEnrichedGuide(path) {
  return enrichPoe1Source(JSON.parse(readFileSync(path, 'utf8')));
}
