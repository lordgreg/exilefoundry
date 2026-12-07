/**
 * Collect the PoE 1 guide item references that need artwork.
 *
 * The resolver and its tests live in `src/core/assets/poe1-icons-resolve.ts`;
 * this module only reads the committed compiled guides.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  comparePoe1IconRefs,
  type Poe1IconRef,
} from '../../../src/core/assets/poe1-icons-resolve.ts';
import type { Poe1IconKind } from '../../../src/core/assets/poe1-icons.ts';

const SKIP_FILES = new Set(['index.json', 'pob-links.json']);

export async function collectPoe1IconRefs(buildsDirectory: string): Promise<Poe1IconRef[]> {
  const entries = (await readdir(buildsDirectory)).filter(
    (name) => name.endsWith('.json') && !SKIP_FILES.has(name),
  ).sort();
  const refs = new Map<string, Poe1IconRef>();
  for (const entry of entries) {
    const build = JSON.parse(await readFile(join(buildsDirectory, entry), 'utf8')) as unknown;
    collectBuild(build, refs);
  }
  return [...refs.values()].sort(comparePoe1IconRefs);
}

function collectBuild(value: unknown, refs: Map<string, Poe1IconRef>): void {
  const build = asRecord(value);
  const add = (kind: Poe1IconKind, name: unknown): void => {
    if (typeof name !== 'string' || name.trim() === '') return;
    const key = `${kind}:${name}`;
    if (!refs.has(key)) refs.set(key, { kind, name });
  };

  add('gem', build.mainSkill);
  for (const gemName of Object.keys(asRecord(build.gemInfo))) add('gem', gemName);

  for (const step of asArray(build.steps)) {
    for (const sub of asArray(asRecord(step).sub)) {
      for (const group of asArray(asRecord(sub).gems)) {
        for (const gem of asArray(asRecord(group).gems)) {
          add('gem', typeof gem === 'string' ? gem : asRecord(gem).name);
        }
      }
      for (const flask of asArray(asRecord(sub).flasks)) add('flask', asRecord(flask).name);
    }
  }

  const uniques = asRecord(build.uniques);
  for (const unique of [...asArray(uniques.core), ...asArray(uniques.optional)]) {
    add('unique', asRecord(unique).displayName);
  }

  for (const measurement of Object.values(asRecord(build.measurements))) {
    for (const item of asArray(asRecord(measurement).gear)) add('base', asRecord(item).base);
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
