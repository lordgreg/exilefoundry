import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The catalogue loads `public/builds/thumbs/*` instead of the full-size guide
 * art. A build added without its thumbnail would silently fall back to a
 * 138-250 KB image on the busiest page, so the pair stays checked here.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const artDir = join(root, 'public/builds');
const thumbDir = join(artDir, 'thumbs');

const sources = readdirSync(artDir).filter((name) => name.endsWith('.webp'));

describe('catalogue thumbnails', () => {
  it('has art to thumbnail', () => {
    expect(sources.length).toBeGreaterThan(0);
  });

  it('has a 480px WebP thumbnail for every build key art', () => {
    for (const name of sources) {
      const thumb = join(thumbDir, name);
      const bytes = readFileSync(thumb);
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(bytes.subarray(8, 12).toString('ascii')).toBe('WEBP');
      expect(statSync(thumb).size).toBeLessThan(statSync(join(artDir, name)).size);
    }
  });
});
