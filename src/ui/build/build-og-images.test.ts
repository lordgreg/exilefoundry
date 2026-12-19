import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const artDir = join(root, 'public/builds');
const ogDir = join(artDir, 'og');

function guideIds(dir: string): string[] {
  return readdirSync(resolve(root, dir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const guide = JSON.parse(readFileSync(join(resolve(root, dir), name), 'utf8')) as { id: string };
      return guide.id;
    });
}

describe('build guide social cards', () => {
  it('has a catalogue cover and a lightweight JPEG social card for every guide', () => {
    for (const id of [...guideIds('src/builds-poe1'), ...guideIds('src/builds-poe2')]) {
      const cover = join(artDir, `${id}.webp`);
      const card = join(ogDir, `${id}.jpg`);
      expect(statSync(cover).size, `${id} cover`).toBeGreaterThan(0);
      const bytes = readFileSync(card);
      expect(bytes.subarray(0, 3).toString('hex'), `${id} JPEG signature`).toBe('ffd8ff');
      expect(statSync(card).size, `${id} social card size`).toBeLessThanOrEqual(300 * 1024);
    }
  });
});
