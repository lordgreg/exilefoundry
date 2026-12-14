/**
 * Resolve guide item names to the art path in the pinned RePoE export.
 *
 * The guide data names gems by display name ("Added Chaos Damage") while the
 * base item is "Added Chaos Damage Support"; transfigured gems ("Cyclone of
 * Tumult") have no base item of their own in the export and reuse the parent
 * skill gem's art.
 */
import type { Poe1IconArtVia, Poe1IconKind } from './poe1-icons.ts';

export interface Poe1IconRef {
  readonly kind: Poe1IconKind;
  readonly name: string;
}

export interface ResolvedPoe1Icon extends Poe1IconRef {
  readonly artPath: string;
  readonly artVia: Poe1IconArtVia;
}

interface BaseItem {
  readonly name: string;
  readonly itemClass: string | null;
  readonly artPath: string | null;
}

interface UniqueItem {
  readonly name: string;
  readonly artPath: string | null;
}

export interface RepoeIconIndex {
  readonly baseItems: ReadonlyMap<string, readonly BaseItem[]>;
  readonly uniques: ReadonlyMap<string, UniqueItem>;
}

export function buildRepoeIconIndex(baseItems: unknown, uniques: unknown): RepoeIconIndex {
  const byBaseName = new Map<string, BaseItem[]>();
  for (const item of Object.values(asRecord(baseItems))) {
    const record = asRecord(item);
    const name = typeof record.name === 'string' ? record.name : '';
    if (!name) continue;
    const visual = asRecord(record.visual_identity);
    const dds = typeof visual.dds_file === 'string' ? visual.dds_file : null;
    const itemClass = typeof record.item_class === 'string' ? record.item_class : null;
    const list = byBaseName.get(name) ?? [];
    list.push({ name, itemClass, artPath: dds });
    byBaseName.set(name, list);
  }

  const byUniqueName = new Map<string, UniqueItem>();
  for (const item of Object.values(asRecord(uniques))) {
    const record = asRecord(item);
    const name = typeof record.name === 'string' ? record.name : '';
    if (!name) continue;
    const visual = asRecord(record.visual_identity);
    const dds = typeof visual.dds_file === 'string' ? visual.dds_file : null;
    byUniqueName.set(name, { name, artPath: dds });
  }

  return { baseItems: byBaseName, uniques: byUniqueName };
}

/** Resolve every reference or throw with the complete list of misses. */
export function resolvePoe1IconRefs(
  refs: readonly Poe1IconRef[],
  index: RepoeIconIndex,
): ResolvedPoe1Icon[] {
  const resolved: ResolvedPoe1Icon[] = [];
  const missing: string[] = [];
  for (const ref of refs) {
    const hit = resolveRef(ref, index);
    if (hit) resolved.push(hit);
    else missing.push(`${ref.kind}:${ref.name}`);
  }
  if (missing.length > 0) {
    throw new Error(
      `No RePoE artwork for ${missing.length} guide item${missing.length === 1 ? '' : 's'}:\n`
      + missing.map((key) => `  - ${key}`).join('\n'),
    );
  }
  return resolved.sort((a, b) => comparePoe1IconRefs(a, b));
}

export function resolveRef(ref: Poe1IconRef, index: RepoeIconIndex): ResolvedPoe1Icon | null {
  if (ref.kind === 'unique') {
    const unique = index.uniques.get(ref.name);
    return unique?.artPath
      ? { ...ref, artPath: unique.artPath, artVia: 'unique' }
      : null;
  }
  if (ref.kind === 'gem') {
    const exact = findBase(index, ref.name, (item) => isGemClass(item.itemClass));
    if (exact) return { ...ref, artPath: exact, artVia: 'base-item' };
    const support = findBase(index, `${ref.name} Support`, (item) => isGemClass(item.itemClass));
    if (support) return { ...ref, artPath: support, artVia: 'base-item' };
    // Transfigured gems ("Cyclone of Tumult") reuse the parent skill's art.
    const separator = ref.name.indexOf(' of ');
    if (separator > 0) {
      const parent = findBase(index, ref.name.slice(0, separator), (item) => isGemClass(item.itemClass));
      if (parent) return { ...ref, artPath: parent, artVia: 'base-gem' };
    }
    return null;
  }
  const artPath = findBase(index, ref.name, () => true);
  return artPath ? { ...ref, artPath, artVia: 'base-item' } : null;
}

function findBase(
  index: RepoeIconIndex,
  name: string,
  matches: (item: BaseItem) => boolean,
): string | null {
  for (const item of index.baseItems.get(name) ?? []) {
    if (item.artPath && matches(item)) return item.artPath;
  }
  return null;
}

function isGemClass(itemClass: string | null): boolean {
  return itemClass === 'Active Skill Gem' || itemClass === 'Support Skill Gem';
}

export function comparePoe1IconRefs(a: Poe1IconRef, b: Poe1IconRef): number {
  return a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind.localeCompare(b.kind);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}
