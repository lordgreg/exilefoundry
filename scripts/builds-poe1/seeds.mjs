/**
 * PoE 1 build guides are JSON files under src/builds-poe1/.
 *
 * Each file holds authored guide data plus the frozen PoE 1 snapshot and
 * provenance blocks. Derived presentation fields are computed by
 * `src/core/builds/poe1-guide.ts`.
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

export function readBuild(path) {
  return readSeedSource(path);
}
