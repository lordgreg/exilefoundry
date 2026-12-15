import type { BuildChip } from '../core/builds/types.ts';
import type { BuildMedal } from '../core/builds/ratings.ts';
import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../core/site.ts';
import { readMigratedItem, writeItem } from './legacy-storage.ts';

/**
 * The catalogue's remembered controls. They live in `localStorage` so a reader
 * who prefers a dense list, a particular order or a class filter finds the same
 * catalogue on the next visit. The page keeps the state small and JSON-shaped:
 * no build ids, so a delisted build cannot leave a stale selection behind.
 */
export const CATALOGUE_VIEWS = ['cards', 'list'] as const;
export type CatalogueView = (typeof CATALOGUE_VIEWS)[number];

export const CATALOGUE_SORTS = ['tier', 'created', 'newest'] as const;
export type CatalogueSort = (typeof CATALOGUE_SORTS)[number];

export type SortDirection = 'asc' | 'desc';

export interface CatalogueState {
  view: CatalogueView;
  sort: CatalogueSort;
  direction: SortDirection;
  /** Character classes; empty means every class. */
  classes: string[];
  /** Chip labels, e.g. SSF or Minion; empty means every tag. */
  tags: string[];
}

export const DEFAULT_CATALOGUE_STATE: CatalogueState = {
  view: 'cards',
  sort: 'newest',
  direction: 'desc',
  classes: [],
  tags: [],
};

const STORAGE_KEY = `${STORAGE_PREFIX}catalogue.v1`;
const LEGACY_KEY = `${LEGACY_STORAGE_PREFIX}catalogue.v1`;

const MEDAL_RANK: Record<BuildMedal, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  'S+': 5,
};

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0))];
}

function isView(value: unknown): value is CatalogueView {
  return (CATALOGUE_VIEWS as readonly unknown[]).includes(value);
}

function isSort(value: unknown): value is CatalogueSort {
  return (CATALOGUE_SORTS as readonly unknown[]).includes(value);
}

/** A stored state that is valid now, or the defaults. Unknown values are dropped. */
export function coerceCatalogueState(raw: unknown): CatalogueState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CATALOGUE_STATE };
  const value = raw as Partial<CatalogueState>;
  return {
    view: isView(value.view) ? value.view : DEFAULT_CATALOGUE_STATE.view,
    sort: isSort(value.sort) ? value.sort : DEFAULT_CATALOGUE_STATE.sort,
    direction: value.direction === 'asc' ? 'asc' : 'desc',
    classes: strings(value.classes),
    tags: strings(value.tags),
  };
}

export function readCatalogueState(): CatalogueState {
  try {
    const raw = readMigratedItem(STORAGE_KEY, [LEGACY_KEY]);
    if (!raw) return { ...DEFAULT_CATALOGUE_STATE };
    return coerceCatalogueState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CATALOGUE_STATE };
  }
}

export function saveCatalogueState(state: CatalogueState): void {
  writeItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearCatalogueState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

/**
 * The minimal catalogue record both games' adapters provide. `BuildIndexEntry`
 * satisfies it directly; the PoE 2 adapter maps authored guides onto it.
 */
export interface CatalogueEntry {
  id: string;
  name: string;
  class: string;
  chips?: BuildChip[];
  medal?: BuildMedal;
  verifiedAt?: string;
  /** First authored guide date. */
  createdAt?: string;
  /** Most recent authored guide update, independent of verification. */
  updatedAt?: string;
  /** The league the guide was authored or last updated for. */
  seasonId?: string;
  seasonName?: string;
}

/** The league a catalogue is currently built for. */
export interface CatalogueLeague {
  id: string;
  name: string;
}

/**
 * The newest season in the catalogue. A guide is current when it carries that
 * season; anything else is visibly marked as outdated instead of showing a
 * league name on every card.
 */
export function latestCatalogueSeason(
  builds: readonly CatalogueEntry[],
): CatalogueLeague | undefined {
  return builds
    .filter(
      (build): build is CatalogueEntry & { seasonId: string; seasonName: string } =>
        Boolean(build.seasonId && build.seasonName),
    )
    .sort(
      (a, b) =>
        seasonDate(b).localeCompare(seasonDate(a)) ||
        a.name.localeCompare(b.name),
    )
    .map((build) => ({ id: build.seasonId, name: build.seasonName }))[0];
}

export function isOutdatedGuide(
  build: CatalogueEntry,
  current: CatalogueLeague | undefined,
): boolean {
  return Boolean(current && build.seasonId !== current.id);
}

export interface CatalogueOptions {
  classes: string[];
  tags: string[];
}

/** The class and chip filters that exist in the published catalogue. */
export function catalogueOptions(builds: readonly CatalogueEntry[]): CatalogueOptions {
  const classes = new Set<string>();
  const tags = new Set<string>();
  for (const build of builds) {
    classes.add(build.class);
    for (const chip of build.chips ?? []) {
      // The league is not a browsing facet; a stale guide gets an Outdated
      // marker instead of a season tag.
      if (chip.kind !== 'season') tags.add(chip.label);
    }
  }
  return {
    classes: [...classes].sort((a, b) => a.localeCompare(b)),
    tags: [...tags].sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Within a facet a selection is an OR (Templar or Witch); across facets it is
 * an AND (Templar with SSF). An empty facet means "all", which is the only
 * reading that keeps the reset button honest.
 */
export function filterBuilds<T extends CatalogueEntry>(builds: readonly T[], state: CatalogueState): T[] {
  return builds.filter((build) => {
    if (state.classes.length > 0 && !state.classes.includes(build.class)) return false;
    if (state.tags.length > 0) {
      const labels = (build.chips ?? []).map((chip) => chip.label);
      if (!labels.some((label) => state.tags.includes(label))) return false;
    }
    return true;
  });
}

function seasonDate(build: CatalogueEntry): string {
  return build.verifiedAt ?? build.updatedAt ?? build.createdAt ?? '';
}

function nameOrder(a: CatalogueEntry, b: CatalogueEntry): number {
  return a.name.localeCompare(b.name);
}

function compareValues(
  a: number | string,
  b: number | string,
  direction: SortDirection,
): number {
  const base = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
  return direction === 'asc' ? base : -base;
}

/**
 * The catalogue order. Ties fall back to the build name so the same controls
 * always produce the same page, whatever order the generated index arrives in.
 */
export function sortBuilds<T extends CatalogueEntry>(
  builds: readonly T[],
  sort: CatalogueSort,
  direction: SortDirection,
): T[] {
  const dateFor = (build: CatalogueEntry) =>
    sort === 'created' ? build.createdAt : build.updatedAt ?? build.createdAt;
  const sorted = [...builds];
  sorted.sort((a, b) => {
    if (sort === 'tier') {
      const rank = compareValues(MEDAL_RANK[a.medal ?? 'C'] ?? 0, MEDAL_RANK[b.medal ?? 'C'] ?? 0, direction);
      return rank === 0 ? nameOrder(a, b) : rank;
    }
    const aDate = dateFor(a);
    const bDate = dateFor(b);
    // Unknown dates stay last regardless of direction.
    if (!aDate) return bDate ? 1 : nameOrder(a, b);
    if (!bDate) return -1;
    const dateOrder = compareValues(aDate, bDate, direction);
    if (dateOrder !== 0) return dateOrder;
    if (sort === 'created') return nameOrder(a, b);
    // Guides updated on the same day keep a stable, meaningful order: the one
    // authored first is older, and the two directions then differ.
    const created = compareValues(a.createdAt ?? '', b.createdAt ?? '', direction);
    return created === 0 ? nameOrder(a, b) : created;
  });
  return sorted;
}

/** Readable direction label for the selected sort. */
export function directionLabel(sort: CatalogueSort, direction: SortDirection): string {
  if (sort === 'created') return direction === 'desc' ? 'Newest guides first' : 'Oldest guides first';
  if (sort === 'newest') return direction === 'desc' ? 'Most recently updated first' : 'Least recently updated first';
  return direction === 'desc' ? 'Best tier first' : 'Lowest tier first';
}

/** Keep selections that still exist, so a removed tag cannot blank the page. */
export function keepKnown(values: string[], options: string[]): string[] {
  return values.filter((value) => options.includes(value));
}
