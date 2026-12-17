#!/usr/bin/env node
/**
 * Derives the JPEG social cards link unfurlers read from each build cover.
 *
 * WhatsApp and some other preview crawlers do not reliably accept WebP or a
 * 1400x788 250-400 KB source. The committed `/builds/og/<id>.jpg` cards are a
 * 1200x675 JPEG under 300 KB, generated only when build art changes.
 *
 * Requires ImageMagick 7 (`magick`). Usage: npm run assets:build-og
 */
import { readdir, mkdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = join(root, 'public/builds');
const outputDir = join(sourceDir, 'og');
const WIDTH = 1200;
const HEIGHT = 675;
const QUALITY = 82;

const magick = spawnSync('magick', ['-version'], { stdio: 'ignore' });
if (magick.error || magick.status !== 0) {
  console.error('ImageMagick 7 (`magick`) is required to regenerate build social cards.');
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
  const target = join(outputDir, name.replace(/\.webp$/, '.jpg'));
  const result = spawnSync('magick', [
    source,
    '-resize',
    `${WIDTH}x${HEIGHT}^`,
    '-gravity',
    'center',
    '-extent',
    `${WIDTH}x${HEIGHT}`,
    '-strip',
    '-interlace',
    'Plane',
    '-quality',
    String(QUALITY),
    target,
  ]);
  if (result.status !== 0) {
    console.error(`Failed to resize ${name}: ${result.stderr?.toString() ?? 'unknown error'}`);
    process.exit(1);
  }
  const { size } = await stat(target);
  if (size > 300 * 1024) {
    console.error(`${name} social card is ${Math.round(size / 1024)} KB (limit 300 KB).`);
    process.exit(1);
  }
  written += 1;
  console.log(`${name} -> og/${name.replace(/\.webp$/, '.jpg')} (${Math.round(size / 1024)} KB)`);
}
console.log(`Wrote ${written} social card${written === 1 ? '' : 's'}.`);
