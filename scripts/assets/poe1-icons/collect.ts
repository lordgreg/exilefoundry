/**
 * Collect the PoE 1 guide item references that need artwork.
 *
 * The resolver and its tests live in `src/core/assets/poe1-icons-resolve.ts`;
 * this module only reads the committed guides.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  comparePoe1IconRefs,
  type Poe1IconRef,
} from '../../../src/core/assets/poe1-icons-resolve.ts';
import type { Poe1IconKind } from '../../../src/core/assets/poe1-icons.ts';
import { POE2_ICON_COMMIT } from '../../../src/core/assets/poe2-icons.ts';

export async function collectPoe1IconRefs(buildsDirectory: string): Promise<Poe1IconRef[]> {
  const entries = (await readdir(buildsDirectory)).filter(
    (name) => name.endsWith('.json'),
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
  const steps = build.steps;
  const stepRoots = Array.isArray(steps)
    ? steps
    : Object.values(asRecord(steps));
  for (const step of stepRoots) {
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

  for (const items of Object.values(asRecord(build.gear))) {
    for (const item of asArray(items)) add('base', asRecord(item).base);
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

/** Collect actual equipment/charms at every authored PoE 2 checkpoint. */
export async function collectPoe2IconRefs(buildsDirectory: string): Promise<Poe1IconRef[]> {
  const entries = (await readdir(buildsDirectory)).filter((name) => name.endsWith('.json')).sort();
  const refs = new Map<string, Poe1IconRef>();
  const gemFacts = asRecord(JSON.parse(await readFile(join(buildsDirectory, '../generated/poe2/gems.json'), 'utf8')));
  if (asRecord(gemFacts.source).commit !== POE2_ICON_COMMIT) throw new Error('PoE 2 gem and artwork pins differ');
  const gemsByName = asRecord(gemFacts.gems);
  const addGem = (raw: unknown, role: 'main' | 'link') => {
    const name = typeof raw === 'string' ? raw : asRecord(raw).name;
    if (typeof name !== 'string' || !name.trim()) return;
    const facts = asArray(gemsByName[name]).map(asRecord);
    const fact = facts.find((candidate) => candidate.kind === (role === 'main' ? 'skill' : 'support')) ?? facts[0];
    const id = typeof fact?.id === 'string' && fact.id ? fact.id : `unresolved:${role}:${name}`;
    refs.set(`gem:${id}`, { kind: 'gem', name: id });
  };
  for (const entry of entries) {
    const build = asRecord(JSON.parse(await readFile(join(buildsDirectory, entry), 'utf8')));
    addGem(build.mainSkill, 'main');
    for (const root of Object.values(asRecord(build.steps))) {
      for (const step of asArray(asRecord(root).sub)) {
        for (const group of asArray(asRecord(step).gems)) {
          asArray(asRecord(group).gems).forEach((gem, index) => addGem(gem, index === 0 ? 'main' : 'link'));
        }
      }
    }
    for (const checkpoint of [build.gear, build.charms]) {
      for (const items of Object.values(asRecord(checkpoint))) {
        for (const raw of asArray(items)) {
          const item = asRecord(raw);
          const kind = item.rarity === 'UNIQUE' ? 'unique' : 'base';
          const name = kind === 'unique' ? item.uniqueName ?? item.base : item.base;
          if (typeof name !== 'string' || name.trim() === '') continue;
          refs.set(`${kind}:${name}`, { kind, name });
        }
      }
    }
  }
  // Seed the small trap and flask/charm families even when a guide has not yet
  // selected an exact base. This covers upcoming trap guides and consumables.
  const facts = asRecord(JSON.parse(await readFile(join(buildsDirectory, '../generated/poe2/items.json'), 'utf8')));
  const seedClasses = new Set(['TrapTool', 'LifeFlask', 'ManaFlask', 'UtilityFlask']);
  for (const [name, fact] of Object.entries(asRecord(facts.bases))) {
    if (seedClasses.has(String(asRecord(fact).itemClass))) refs.set(`base:${name}`, { kind: 'base', name });
  }
  return [...refs.values()].sort(comparePoe1IconRefs);
}
