#!/usr/bin/env node
/**
 * Stamps a guide section with a sign-off.
 *
 *   npm run builds:sign:poe1 -- --build summon-raging-spirit-necromancer --section summary --by "your name"
 *
 * Then run `npm run builds:build:poe1`; the compiler resolves placeholders, computes
 * the facts hash and publishes the section as signed. Re-signing after a fact
 * change replaces the old stamp, which is what clears a `stale` section.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { holdPipelineLock } from './lock.mjs';
import { readSeedSource, seedsDir } from './seeds.mjs';

holdPipelineLock('builds:sign');

const args = process.argv.slice(2);
const value = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const build = value('build');
const section = value('section') ?? 'summary';
const by = value('by');
const at = value('at') ?? new Date().toISOString();
const sections = new Set(['summary', 'leveling', 'maps', 'bossing']);

if (!build || !by) {
  console.error(
    'usage: npm run builds:sign:poe1 -- --build <seed-id> --section summary --by "your name"',
  );
  process.exit(1);
}
if (!sections.has(section)) {
  console.error(`unknown section "${section}"; use ${[...sections].join(', ')}`);
  process.exit(1);
}

const path = resolve(seedsDir, `${build}.json`);
const source = readSeedSource(path);
if (!source.guide || typeof source.guide !== 'object') {
  console.error(`${build}: no guide block`);
  process.exit(1);
}
if (!source.guide[section]) {
  console.error(`${build}: no guide.${section} section`);
  process.exit(1);
}
source.guide[section].signed = { by, at };
writeFileSync(path, `${JSON.stringify(source, null, 2)}\n`);
console.log(`${build}/guide.${section}: signed by ${by} at ${at}`);
console.log('Run `npm run builds:build:poe1` to resolve the prose and update the facts hash.');
