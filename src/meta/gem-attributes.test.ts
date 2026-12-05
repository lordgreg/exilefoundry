import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  checkAttributeRequirements,
  formatAttributeShortfall,
  type AttributeMetrics,
} from '../core/builds/gem-attributes.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const buildsDir = resolve(root, 'src/generated/builds');
const exceptionsPath = resolve(root, 'src/builds/config/gem-attribute-exceptions.yaml');

interface BuildJson {
  id: string;
  measurements?: Record<string, { metrics?: { unmetAttributes?: { gem: string }[] } }>;
}

describe('checkAttributeRequirements', () => {
  it('accepts a gem the character can equip', () => {
    const metrics: AttributeMetrics = {
      attributes: { str: 100, dex: 100, int: 100 },
      gemRequirements: [
        { slot: 'Body Armour', name: 'Boneshatter', level: 20, str: 98, dex: 0, int: 0 },
      ],
    };
    expect(checkAttributeRequirements(metrics)).toEqual([]);
  });

  it('reports the short attribute with the requirement and the character value', () => {
    const metrics: AttributeMetrics = {
      attributes: { str: 422, dex: 49, int: 94 },
      gemRequirements: [
        { slot: 'Body Armour', name: 'Faster Attacks', level: 20, str: 0, dex: 111, int: 0 },
        { slot: 'Boots', name: 'Vulnerability', level: 20, str: 0, dex: 0, int: 68 },
      ],
    };
    const shortfalls = checkAttributeRequirements(metrics);
    expect(shortfalls).toEqual([
      {
        gem: 'Faster Attacks',
        slot: 'Body Armour',
        level: 20,
        attribute: 'dex',
        required: 111,
        have: 49,
      },
    ]);
    expect(formatAttributeShortfall(shortfalls[0])).toBe(
      'Body Armour: Faster Attacks (level 20) needs 111 DEX, the character has 49',
    );
  });

  it('reads the oracle flat attribute fields', () => {
    const metrics: AttributeMetrics = {
      str: 10,
      dex: 10,
      int: 10,
      gemRequirements: [{ slot: 'Helmet', name: 'X', level: 1, str: 20, dex: 0, int: 0 }],
    };
    expect(checkAttributeRequirements(metrics)).toHaveLength(1);
  });

  it('has nothing to check when the oracle reports no gems', () => {
    expect(checkAttributeRequirements({})).toEqual([]);
  });
});

describe('gem attribute exceptions', () => {
  const builds = new Map<string, BuildJson>();
  for (const file of readdirSync(buildsDir)) {
    if (!file.endsWith('.json')) continue;
    if (['index.json', 'calibration.json', 'pob-links.json'].includes(file)) continue;
    const build = JSON.parse(readFileSync(resolve(buildsDir, file), 'utf8')) as BuildJson;
    builds.set(build.id, build);
  }
  const listed = (parse(readFileSync(exceptionsPath, 'utf8')) as {
    builds?: Record<string, string[]>;
  }).builds ?? {};

  it('names only builds that exist', () => {
    expect(Object.keys(listed).filter((id) => !builds.has(id))).toEqual([]);
  });

  it('matches the measured shortfalls exactly, so the list cannot rot', () => {
    for (const [id, build] of builds) {
      const unmet = new Set<string>();
      for (const gate of Object.values(build.measurements ?? {})) {
        for (const entry of gate.metrics?.unmetAttributes ?? []) unmet.add(entry.gem);
      }
      expect([...listed[id] ?? []].sort(), `${id}: exceptions vs measured shortfalls`).toEqual(
        [...unmet].sort(),
      );
    }
  });
});
