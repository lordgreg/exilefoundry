#!/usr/bin/env node
/**
 * Regenerates the catalogue backdrop thumbnails from the full-size build art.
 *
 * Cards paint the key art at 22% opacity behind a gradient, so the full
 * 1400x788 source (138-250 KB each) is wasted bytes on the catalogue: one page
 * loaded ~4 MB of it. The thumbnails are committed next to the sources and
 * verified by `src/ui/build/catalogue-thumbnails.test.ts`; this script is only
 * run when the art changes, never during a build.
 *
 * Requires ImageMagick 7 (`magick`). There is no npm image dependency because
 * the project keeps the build offline and dependency-free.
 *
 * Usage: npm run assets:build-thumbs
 */
import { readdir, mkdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = join(root, 'public/builds');
const outputDir = join(sourceDir, 'thumbs');
const WIDTH = 480;
const QUALITY = 62;

const magick = spawnSync('magick', ['-version'], { stdio: 'ignore' });
if (magick.error || magick.status !== 0) {
  console.error('ImageMagick 7 (`magick`) is required to regenerate build thumbnails.');
  process.exit(1);
}

const sources = (await readdir(sourceDir))
  .filter((name) => name.endsWith('.webp'))
  .sort();
if (sources.length === 0) {
  console.error(`No build art found in ${sourceDir}`);
  process.exit(1);
}

await mkdir(outputDir, { recursive: true });
let written = 0;
for (const name of sources) {
  const source = join(sourceDir, name);
  const target = join(outputDir, name);
  const result = spawnSync('magick', [
    source,
    '-resize',
    `${WIDTH}x`,
    '-quality',
    String(QUALITY),
    '-define',
    'webp:method=6',
    target,
  ]);
  if (result.status !== 0) {
    console.error(`Failed to resize ${name}: ${result.stderr?.toString() ?? 'unknown error'}`);
    process.exit(1);
  }
  const { size } = await stat(target);
  written += 1;
  console.log(`${name} -> thumbs/${name} (${Math.round(size / 1024)} KB)`);
}
console.log(`Wrote ${written} thumbnail${written === 1 ? '' : 's'}.`);
