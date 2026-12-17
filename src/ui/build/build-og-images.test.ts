import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const artDir = join(root, 'public/builds');
const ogDir = join(artDir, 'og');

function guideIds(): string[] {
  const poe1Index = JSON.parse(
    readFileSync(resolve(root, 'src/generated/poe1/builds/index.json'), 'utf8'),
  ) as { builds: { id: string }[] };
  const poe2Dir = resolve(root, 'src/builds-poe2');
  const poe2 = readdirSync(poe2Dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const guide = JSON.parse(readFileSync(join(poe2Dir, name), 'utf8')) as { id: string };
      return guide.id;
    });
  return [...poe1Index.builds.map((build) => build.id), ...poe2];
}

describe('build guide social cards', () => {
  it('has a catalogue cover and a lightweight JPEG social card for every guide', () => {
    for (const id of guideIds()) {
      const cover = join(artDir, `${id}.webp`);
      const card = join(ogDir, `${id}.jpg`);
      expect(statSync(cover).size, `${id} cover`).toBeGreaterThan(0);
      const bytes = readFileSync(card);
      expect(bytes.subarray(0, 3).toString('hex'), `${id} JPEG signature`).toBe('ffd8ff');
      expect(statSync(card).size, `${id} social card size`).toBeLessThanOrEqual(300 * 1024);
    }
  });
});
