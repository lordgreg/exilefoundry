import { ASCENDANCY_BY_ID } from '../../compiled-data/ascendancies.ts';
import { isBuildId } from '../../compiled-data/builds.ts';
import { FAMILY_BY_ID } from '../../compiled-data/families.ts';
import type { FamilyId } from '../../compiled-data/types.ts';
import type {
  Poe2CandidateState,
  Poe2CatalogueIds,
} from '../poe2/candidate-state.ts';
import type { Poe2SavedBuild } from '../poe2/saved-builds.ts';
import type { SavedBuild } from '../presets/storage.ts';
import type { WizardState } from '../wizard-state.ts';

export type StoredFilterStatus = 'current' | 'outdated' | 'problem';

/** How many filters saved in this browser belong to one card. */
export interface StoredFilterCounts {
  total: number;
  current: number;
  outdated: number;
  problem: number;
}

/** Saved filters grouped by the card that would reopen them. */
export interface StoredFilterSummary {
  total: StoredFilterCounts;
  modes: Record<string, StoredFilterCounts>;
  families: Record<string, StoredFilterCounts>;
  ascendancies: Record<string, StoredFilterCounts>;
  builds: Record<string, StoredFilterCounts>;
}

interface StoredFilterRecord {
  mode: string;
  familyId?: string;
  ascendancyId?: string;
  buildId?: string;
  presetVersion?: string;
  /** The selected id still exists in the current catalogue. */
  resolves: boolean;
  /** The stored record cannot be used, even if its selection still resolves. */
  broken?: boolean;
  /** A current filter in the connected folder already covers this selection. */
  currentFile?: boolean;
}

function emptyCounts(): StoredFilterCounts {
  return { total: 0, current: 0, outdated: 0, problem: 0 };
}

function emptySummary(): StoredFilterSummary {
  return {
    total: emptyCounts(),
    modes: {},
    families: {},
    ascendancies: {},
    builds: {},
  };
}

function countsFor(
  group: Record<string, StoredFilterCounts>,
  id: string,
): StoredFilterCounts {
  const counts = group[id] ?? emptyCounts();
  group[id] = counts;
  return counts;
}

function add(counts: StoredFilterCounts, status: StoredFilterStatus): void {
  counts.total += 1;
  counts[status] += 1;
}

function statusOf(
  record: StoredFilterRecord,
  currentPresetVersion: string | undefined,
): StoredFilterStatus {
  if (record.broken || !record.resolves) return 'problem';
  if (record.currentFile) return 'current';
  return record.presetVersion === currentPresetVersion ? 'current' : 'outdated';
}

/** The most urgent status a badge has to show, or null when nothing is saved. */
export function storedFilterStatus(
  counts: StoredFilterCounts | undefined,
): StoredFilterStatus | null {
  if (!counts || counts.total === 0) return null;
  if (counts.problem > 0) return 'problem';
  if (counts.outdated > 0) return 'outdated';
  return 'current';
}

/** The full breakdown for a badge tooltip and aria-label. */
export function describeStoredCounts(counts: StoredFilterCounts): string {
  if (counts.total === 0) return 'No filters saved in this browser.';
  const parts = [
    `${counts.current} current`,
    counts.outdated > 0 ? `${counts.outdated} with older presets` : null,
    counts.problem > 0 ? `${counts.problem} needing attention` : null,
  ].filter((part): part is string => part !== null);
  const noun = counts.total === 1 ? 'filter' : 'filters';
  return `${counts.total} saved ${noun}: ${parts.join(', ')}.`;
}

function summarizeStoredFilters(
  records: readonly StoredFilterRecord[],
  currentPresetVersion: string | undefined,
): StoredFilterSummary {
  const summary = emptySummary();
  for (const record of records) {
    const status = statusOf(record, currentPresetVersion);
    add(summary.total, status);
    add(countsFor(summary.modes, record.mode), status);
    // A record whose id no longer resolves has no card to sit on; it still
    // counts on its mode so the problem is visible.
    if (!record.resolves) continue;
    if (record.mode === 'family' && record.familyId) {
      add(countsFor(summary.families, record.familyId), status);
    } else if (record.mode === 'ascendancy' && record.ascendancyId) {
      add(countsFor(summary.ascendancies, record.ascendancyId), status);
    } else if (record.mode === 'build' && record.buildId) {
      add(countsFor(summary.builds, record.buildId), status);
    }
  }
  return summary;
}

/** Identity shared by a saved build and a filter file's selection header. */
export function poe1SelectionId(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const value = state as Partial<WizardState>;
  if (value.mode === 'family' && typeof value.familyId === 'string') {
    return `family:${value.familyId}`;
  }
  if (value.mode === 'ascendancy' && typeof value.ascendancyId === 'string') {
    return `ascendancy:${value.ascendancyId}`;
  }
  if (value.mode === 'build' && typeof value.buildId === 'string') {
    return `build:${value.buildId}`;
  }
  if (value.mode === 'scratch') return 'scratch';
  return null;
}

function poe1Record(
  build: SavedBuild,
  currentFileSelections: ReadonlySet<string>,
): StoredFilterRecord {
  const presetVersion = build.presetVersion;
  const base = presetVersion === undefined ? {} : { presetVersion };
  const state = build.state as Partial<WizardState> | null | undefined;
  const broken =
    build.customRules !== undefined && !Array.isArray(build.customRules);
  if (!state || typeof state !== 'object') {
    return { mode: 'unknown', resolves: false, broken, ...base };
  }
  const identity = poe1SelectionId(state);
  const currentFile =
    identity !== null && currentFileSelections.has(identity);
  if (state.mode === 'family') {
    const familyId =
      typeof state.familyId === 'string' ? state.familyId : undefined;
    return {
      mode: state.mode,
      ...(familyId === undefined ? {} : { familyId }),
      resolves: familyId !== undefined && FAMILY_BY_ID.has(familyId as FamilyId),
      broken,
      currentFile,
      ...base,
    };
  }
  if (state.mode === 'ascendancy') {
    const ascendancyId =
      typeof state.ascendancyId === 'string' ? state.ascendancyId : undefined;
    return {
      mode: state.mode,
      ...(ascendancyId === undefined ? {} : { ascendancyId }),
      resolves:
        ascendancyId !== undefined && ASCENDANCY_BY_ID.has(ascendancyId),
      broken,
      currentFile,
      ...base,
    };
  }
  if (state.mode === 'build') {
    const buildId =
      typeof state.buildId === 'string' ? state.buildId : undefined;
    return {
      mode: state.mode,
      ...(buildId === undefined ? {} : { buildId }),
      resolves: isBuildId(buildId),
      broken,
      currentFile,
      ...base,
    };
  }
  if (state.mode === 'scratch') {
    return { mode: state.mode, resolves: true, broken, currentFile, ...base };
  }
  return {
    mode: typeof state.mode === 'string' ? state.mode : 'unknown',
    resolves: false,
    broken,
    ...base,
  };
}

export function summarizePoe1SavedBuilds(
  builds: readonly SavedBuild[],
  currentPresetVersion: string,
  currentFileSelections: ReadonlySet<string> = new Set(),
): StoredFilterSummary {
  return summarizeStoredFilters(
    builds.map((build) => poe1Record(build, currentFileSelections)),
    currentPresetVersion,
  );
}

/** Identity shared by a saved PoE 2 build and a filter's selection hash. */
export function poe2SelectionId(state: Poe2CandidateState): string {
  if (state.mode === 'family') return `family:${state.familyId}`;
  if (state.mode === 'ascendancy') return `ascendancy:${state.ascendancyId}`;
  if (state.mode === 'build') return `build:${state.buildId}`;
  return 'scratch';
}

/** The same identity from the query string stored in a PoE 2 filter header. */
export function poe2FileSelectionId(selection: string): string | null {
  const params = new URLSearchParams(selection.replace(/^#/, ''));
  const mode = params.get('mode');
  if (mode === 'family') {
    const family = params.get('family');
    return family ? `family:${family}` : null;
  }
  if (mode === 'ascendancy') {
    const ascendancy = params.get('ascendancy');
    return ascendancy ? `ascendancy:${ascendancy}` : null;
  }
  if (mode === 'build') {
    const build = params.get('build');
    return build ? `build:${build}` : null;
  }
  if (mode === 'from-scratch') return 'scratch';
  return null;
}

function poe2Record(
  build: Poe2SavedBuild,
  ids: Poe2CatalogueIds,
  currentFileSelections: ReadonlySet<string>,
): StoredFilterRecord {
  const presetVersion = build.presetVersion;
  const base = presetVersion === undefined ? {} : { presetVersion };
  const broken = build.problem !== undefined;
  const state = build.state;
  if (!state) {
    return { mode: 'unknown', resolves: false, broken, ...base };
  }
  const identity = poe2SelectionId(state);
  const currentFile =
    identity !== null && currentFileSelections.has(identity);
  if (state.mode === 'family') {
    return {
      mode: state.mode,
      familyId: state.familyId,
      resolves: ids.families.includes(state.familyId),
      broken,
      currentFile,
      ...base,
    };
  }
  if (state.mode === 'ascendancy') {
    return {
      mode: state.mode,
      ascendancyId: state.ascendancyId,
      resolves: ids.ascendancies.includes(state.ascendancyId),
      broken,
      currentFile,
      ...base,
    };
  }
  if (state.mode === 'build') {
    return {
      mode: state.mode,
      buildId: state.buildId,
      resolves: (ids.builds ?? []).includes(state.buildId),
      broken,
      currentFile,
      ...base,
    };
  }
  return { mode: state.mode, resolves: true, broken, currentFile, ...base };
}

export function summarizePoe2SavedBuilds(
  builds: readonly Poe2SavedBuild[],
  currentPresetVersion: string | undefined,
  ids: Poe2CatalogueIds,
  currentFileSelections: ReadonlySet<string> = new Set(),
): StoredFilterSummary {
  return summarizeStoredFilters(
    builds.map((build) => poe2Record(build, ids, currentFileSelections)),
    currentPresetVersion,
  );
}
