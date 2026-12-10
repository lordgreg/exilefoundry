import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { RELEASES } from './changelog.ts';

describe('changelog', () => {
  it('starts with the package version', () => {
    expect(RELEASES[0]?.version).toBe(pkg.version);
  });

  it('lists versions newest first without duplicates', () => {
    const versions = RELEASES.map((release) => release.version);
    expect(new Set(versions).size).toBe(versions.length);

    const compare = (a: string, b: string) => {
      const left = a.split('.').map(Number);
      const right = b.split('.').map(Number);
      for (let index = 0; index < 3; index += 1) {
        if ((left[index] ?? 0) !== (right[index] ?? 0)) {
          return (right[index] ?? 0) - (left[index] ?? 0);
        }
      }
      return 0;
    };
    expect(versions).toEqual([...versions].sort(compare));
  });

  it('uses valid dates and notes', () => {
    for (const release of RELEASES) {
      expect(release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(release.notes.length).toBeGreaterThan(0);
    }
  });
});