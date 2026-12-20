#!/usr/bin/env node
/**
 * Fails a production deploy when the built package is incomplete.
 *
 * Missing official tree art or item icons only warn during a local build, so a
 * production publish must assert the full package instead of silently shipping
 * placeholders. Runs after `npm run build`, before the Pages upload.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';

const FILES = [
  'index.html',
  'build.html',
  'builds.html',
  'tier-list.html',
  'pob.html',
  'quest-checklist.html',
  'find-my-build.html',
  'filter.html',
  'filter-simulator.html',
  'changelog.html',
  'filter-audit.html',
  'sitemap.xml',
  'robots.txt',
  'docs/index.html',
];

const DIRECTORIES = [
  'assets',
  '__official-assets/poe1-passive',
  '__official-assets/poe1-atlas',
  '__official-assets/poe2-passive',
  '__poe1-icons',
];

const guideIds = [
  ...readdirSync('src/builds-poe1')
    .filter((name) => name.endsWith('.json'))
    .map((name) => ['poe1', JSON.parse(readFileSync(join('src/builds-poe1', name), 'utf8')).id]),
  ...readdirSync('src/builds-poe2')
    .filter((name) => name.endsWith('.json'))
    .map((name) => ['poe2', JSON.parse(readFileSync(join('src/builds-poe2', name), 'utf8')).id]),
];

for (const [game, id] of guideIds) {
  FILES.push(`build/${game}/${id}.html`, `builds/og/${id}.jpg`);
}

const failures = [];

for (const file of FILES) {
  const path = join(DIST, file);
  if (!existsSync(path) || statSync(path).size === 0) failures.push(`missing file: ${path}`);
}

for (const directory of DIRECTORIES) {
  const path = join(DIST, directory);
  if (!existsSync(path) || readdirSync(path).length === 0) {
    failures.push(`missing or empty directory: ${path}`);
  }
}

if (failures.length > 0) {
  console.error('The release package is incomplete:');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`Release package verified: ${FILES.length} files and ${DIRECTORIES.length} asset roots.`);
