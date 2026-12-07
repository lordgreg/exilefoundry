import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { EXPECTED_POE2_ASCENDANCIES } from '../presets/poe2/filter/ascendancies.expected.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string) => parse(readFileSync(resolve(root, path), 'utf8'));

const ascendancies = read('src/presets/poe2/filter/group-ascendancies.yaml').ascendancies as {
  id: string;
  name: string;
  class: string;
  defaultFamily: string;
  attributes: string[];
  jewelTag: string;
}[];
const families = read('src/presets/poe2/filter/group-families.yaml').families as {
  id: string;
  attributes: string[];
  jewelTag: string;
}[];
const fullGraph = read('src/presets/poe2/ascendancies.yaml').ascendancies as Record<
  string,
  { name: string; class: string; nodes: unknown[] }
>;

describe('PoE 2 filter ascendancy registry', () => {
  it('matches the reviewed expected list exactly, in order', () => {
    expect(
      ascendancies.map(({ id, name, class: className }) => ({ id, name, class: className })),
    ).toEqual(EXPECTED_POE2_ASCENDANCIES);
  });

  it('covers every ascendancy in the full wiki-derived graph', () => {
    expect(ascendancies.map(({ id }) => id).sort()).toEqual(Object.keys(fullGraph).sort());
    for (const ascendancy of ascendancies) {
      expect(fullGraph[ascendancy.id]?.name, ascendancy.id).toBe(ascendancy.name);
      expect(fullGraph[ascendancy.id]?.class, ascendancy.id).toBe(ascendancy.class);
    }
  });

  it('points every default family and jewel tag at a real entry', () => {
    const familyIds = new Set(families.map((family) => family.id));
    const jewelTags = new Set(families.map((family) => family.jewelTag));
    for (const ascendancy of ascendancies) {
      expect(familyIds.has(ascendancy.defaultFamily), ascendancy.id).toBe(true);
      expect(jewelTags.has(ascendancy.jewelTag), ascendancy.id).toBe(true);
      expect(ascendancy.attributes.length, ascendancy.id).toBeGreaterThan(0);
    }
  });
});
