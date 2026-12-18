/**
 * Authored PoE 1 build seeds are JSON files under src/builds-poe1/.
 *
 * Each file contains the authored seed plus an optional frozen `snapshot`
 * block (checkpoint measurements, passive tree and PoB provenance). The
 * compiler and tests always read the seed through this helper so the frozen
 * block never leaks into mechanics hashing or schema-validated seed fields.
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

/** The authored mechanics/editorial seed, without its frozen snapshot block. */
export function seedFromSource(source) {
  const { snapshot: _snapshot, ...seed } = source;
  return seed;
}

export function readSeed(path) {
  return seedFromSource(readSeedSource(path));
}
