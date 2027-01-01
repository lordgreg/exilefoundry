import { FILTER_FORMAT_VERSION } from '../core/filter/version.ts';
import type { GameId } from '../core/games/types.ts';
import {
  HEADER_BRANDS,
  ALL_FILTER_PREFIXES,
  ALL_POE2_FILTER_PREFIXES,
  LEGACY_LOCK_PREFIX,
  LOCK_PREFIX,
  SITE_NAME,
} from '../core/site.ts';

export interface FilterFileInfo {
  name: string;
  size: number;
  modified: number;
  appVersion: string | null;
  formatVersion: number | null;
  presetVersion: string | null;
  build: string | null;
  /** The build query string from the `Selection:` header line, if present. */
  selection: string | null;
  game: GameId | null;
  /** True when a header repeats or contradicts an ownership field. */
  ambiguous: boolean;
}

export interface FilterHeader {
  appVersion: string | null;
  formatVersion: number | null;
  presetVersion: string | null;
  build: string | null;
  selection: string | null;
  game: GameId | null;
  ambiguous: boolean;
}

/**
 * The comment block at the very top of the file. An ExileFoundry header, or a
 * legacy BuildPath/FilterPath one, only counts there, so a foreign filter that
 * quotes one further down is not ours.
 */
function leadingComments(text: string): string {
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('#')) break;
    lines.push(line);
  }
  return lines.join('\n');
}

const HEADER_VERSION_PATTERN = new RegExp(
  `^# (?:${HEADER_BRANDS.join('|')}) (\\S+) - filter format (\\d+)\\s*$`,
);
const HEADER_MALFORMED_PATTERN = new RegExp(
  `^# (?:${HEADER_BRANDS.join('|')})\\b`,
);

export function parseFilterHeader(text: string): FilterHeader {
  const header = leadingComments(text);
  const all = (pattern: RegExp) => [...header.matchAll(pattern)].map((match) => match[1]);
  const versionLines = header.split('\n').filter((line) =>
    HEADER_VERSION_PATTERN.test(line),
  );
  const version = HEADER_VERSION_PATTERN.exec(versionLines[0] ?? '');
  const malformedVersion = header.split('\n').some((line) =>
    HEADER_MALFORMED_PATTERN.test(line) && !HEADER_VERSION_PATTERN.test(line),
  );
  const builds = all(/^# Build: (.+)$/gm);
  const presetsList = all(/^# Presets: (.+)$/gm);
  const selections = all(/^# Selection: (.+)$/gm);
  const gameLines = all(/^# Game: (.*)$/gm).map((value) => value.trim().toLowerCase());
  const malformedGameMarker = header.split('\n').some((line) =>
    /^#\s*Game\s*:/i.test(line) && !/^# Game: (?:poe1|poe2)\s*$/.test(line),
  );
  const games = gameLines.filter((game) => game === 'poe1' || game === 'poe2');
  const valuesConflict = (values: string[]) =>
    values.length > 1 && new Set(values.map((value) => value.trim())).size > 1;
  const game = games.length === 1 ? games[0] as GameId : null;
  return {
    appVersion: version?.[1] ?? null,
    formatVersion: version ? Number(version[2]) : null,
    presetVersion: presetsList[0]?.trim() ?? null,
    build: builds[0]?.trim() ?? null,
    selection: selections[0]?.trim() ?? null,
    game,
    ambiguous:
      versionLines.length > 1 ||
      malformedVersion ||
      valuesConflict(builds) ||
      valuesConflict(presetsList) ||
      valuesConflict(selections) ||
      games.length > 1 ||
      gameLines.length !== games.length ||
      malformedGameMarker,
  };
}

/** -1, 0 or 1 for dotted numeric versions; null when either is not one. */
function compareVersions(a: string, b: string): number | null {
  const pattern = /^\d+(\.\d+)*$/;
  if (!pattern.test(a) || !pattern.test(b)) return null;
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

export type FilterUpdateKind = 'presets' | 'version' | null;

/**
 * Presets take precedence: an old preset hash means the rules are out of date.
 * Only files ExileFoundry wrote can be outdated, and never one written by a newer
 * or unrecognised release: an older open tab must not replace it. A different
 * preset hash within the same release cannot be ordered, so it is reported but
 * never removed in bulk (see `staleFilterFiles`).
 */
export function filterUpdateKind(
  file: Pick<FilterHeader, 'appVersion' | 'presetVersion'> &
    Partial<Pick<FilterHeader, 'formatVersion'>>,
  appVersion: string,
  presetVersion: string,
): FilterUpdateKind {
  if (file.appVersion === null) return null;
  if ((file.formatVersion ?? 0) > FILTER_FORMAT_VERSION) return null;
  if (file.appVersion !== appVersion) {
    const order = compareVersions(file.appVersion, appVersion);
    if (order === null || order > 0) return null;
  }
  if (file.presetVersion !== presetVersion) return 'presets';
  if (file.appVersion !== appVersion) return 'version';
  return null;
}

export function backupName(name: string): string {
  return `${name}.bak`;
}

export function isFilterFileName(name: string): boolean {
  return name.toLowerCase().endsWith('.filter');
}

/**
 * Files named like ExileFoundry's own, including the legacy BuildPath/FilterPath
 * names. The name alone does not prove ExileFoundry wrote the file; use
 * `isOwnedFilterFile` before deleting or overwriting.
 * Accepts all legacy prefixes for reads; writes use the current prefix.
 */
export function isOwnedFilterName(name: string, game: GameId = 'poe1'): boolean {
  const lower = name.toLowerCase();
  if (game === 'poe2') {
    return ALL_POE2_FILTER_PREFIXES.some((prefix) => lower.startsWith(prefix));
  }
  return ALL_FILTER_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/**
 * A file ExileFoundry wrote: its name and its leading header both say so. Only
 * these are overwritten without asking or offered for removal.
 */
export function isOwnedFilterFile(
  file: Partial<Pick<FilterFileInfo, 'name' | 'appVersion' | 'game' | 'ambiguous'>>,
  game: GameId = 'poe1',
): boolean {
  if (!file.name || file.appVersion == null || file.ambiguous) return false;
  if (!isOwnedFilterName(file.name, game)) return false;
  return game === 'poe1' ? file.game !== 'poe2' : file.game === 'poe2';
}

export function sameFileName(a: string, b: string): boolean {
  // Windows and macOS file systems ignore letter case.
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * Outdated ExileFoundry files that may be bulk-removed: written by a strictly
 * older release, and never the current file.
 */
export function staleFilterFiles<
  T extends Pick<
    FilterFileInfo,
    'name' | 'appVersion' | 'presetVersion' | 'formatVersion'
  >,
>(
  files: readonly T[],
  currentName: string,
  appVersion: string,
  presetVersion: string,
  game: GameId = 'poe1',
): T[] {
  return files.filter(
    (file) =>
      !sameFileName(file.name, currentName) &&
       isOwnedFilterFile(file, game) &&
      compareVersions(file.appVersion!, appVersion) === -1 &&
      filterUpdateKind(file, appVersion, presetVersion) !== null,
  );
}

/** The `.bak` next to a filter holds a file ExileFoundry did not write. */
export class ForeignBackupError extends Error {
  readonly backup: string;

  constructor(backup: string, kind = 'filter') {
    super(
      `${backup} holds a ${kind} ExileFoundry did not write. Move or rename it, then try again.`,
    );
    this.name = 'ForeignBackupError';
    this.backup = backup;
  }
}

async function readHeader(
  handle: FileSystemDirectoryHandle,
  name: string,
): Promise<(FilterHeader & { empty: boolean }) | null> {
  try {
    const file = await (await handle.getFileHandle(name)).getFile();
    const text = await file.text();
    return { ...parseFilterHeader(text), empty: text.trim() === '' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') {
      return null;
    }
    throw error;
  }
}

/** The header of a file in the folder, or null when it is not there. */
export async function readFilterHeader(
  handle: FileSystemDirectoryHandle,
  name: string,
): Promise<FilterHeader | null> {
  const header = await readHeader(handle, name);
  if (!header) return null;
  const { empty: _empty, ...rest } = header;
  return rest;
}

export async function readFilterText(
  handle: FileSystemDirectoryHandle,
  name: string,
): Promise<string | null> {
  return readTextFile(handle, name);
}

/** The whole text of a file in the folder, or null when it is not there. */
export async function readTextFile(
  handle: FileSystemDirectoryHandle,
  name: string,
): Promise<string | null> {
  try {
    const file = await (await handle.getFileHandle(name)).getFile();
    return await file.text();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') {
      return null;
    }
    throw error;
  }
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickFiltersDirectory(): Promise<FileSystemDirectoryHandle> {
  return pickDirectory();
}

/** Generic directory picker; filters and the Build Planner use their own keys. */
export async function pickDirectory(): Promise<FileSystemDirectoryHandle> {
  return window.showDirectoryPicker({
    mode: 'readwrite',
    startIn: 'documents',
  });
}

export async function ensurePermission(
  handle: FileSystemDirectoryHandle,
  request = true,
): Promise<PermissionState> {
  const descriptor = { mode: 'readwrite' as const };
  const current = (await handle.queryPermission?.(descriptor)) ?? 'granted';
  if (current === 'granted') return current;
  if (!request) return current;
  return (await handle.requestPermission?.(descriptor)) ?? 'denied';
}

export type WriteProbe = 'ok' | 'read-only' | 'error';

export interface DirectoryProbe {
  read: boolean;
  write: WriteProbe;
}

/** Writes and removes a temporary file to prove the folder is writable. */
export async function probeFilterDirectory(
  handle: FileSystemDirectoryHandle,
): Promise<DirectoryProbe> {
  return probeDirectory(handle);
}

/**
 * Writes and removes a temporary file to prove the folder is writable. The
 * read check lists filters; any readable directory passes, so the Build
 * Planner can reuse it.
 */
export async function probeDirectory(
  handle: FileSystemDirectoryHandle,
): Promise<DirectoryProbe> {
  let readable = true;
  try {
    await listFilterFiles(handle);
  } catch {
    readable = false;
  }

  const probeName = `.exilefoundry-write-test-${Date.now()}`;
  try {
    const file = await handle.getFileHandle(probeName, { create: true });
    const stream = await file.createWritable();
    await stream.write('ExileFoundry write test');
    await stream.close();
  } catch {
    return { read: readable, write: readable ? 'read-only' : 'error' };
  }

  try {
    await handle.removeEntry(probeName);
  } catch {
    // A leftover probe file is harmless; the important part was the write.
  }
  return { read: readable, write: 'ok' };
}

/** The header lives in the leading comments; 4 KB is far more than it needs. */
const HEADER_BYTES = 4096;

async function readLeadingText(file: File): Promise<string> {
  // Reading only the start keeps the folder listing cheap for large filters.
  return typeof file.slice === 'function'
    ? file.slice(0, HEADER_BYTES).text()
    : file.text();
}

export async function listFilterFiles(
  handle: FileSystemDirectoryHandle,
): Promise<FilterFileInfo[]> {
  const files: FilterFileInfo[] = [];
  for await (const entry of handle.values()) {
    if (entry.kind !== 'file') continue;
    if (!isFilterFileName(entry.name)) continue;
    const file = await (entry as FileSystemFileHandle).getFile();
    const header = parseFilterHeader(await readLeadingText(file));
    files.push({
      name: entry.name,
      size: file.size,
      modified: file.lastModified,
      ...header,
    });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

const fallbackWriteQueues = new Map<string, Promise<void>>();

/**
 * Same-origin Web Locks coordinate tabs when available. The fallback queues
 * only this document's callers; browsers without Web Locks get no cross-tab
 * serialization guarantee.
 * New writes use the new prefix; legacy keys are read for compatibility.
 */
export async function withFileLock<T>(
  name: string,
  operation: () => Promise<T>,
): Promise<T> {
  const newKey = `${LOCK_PREFIX}${name.toLowerCase()}`;
  const legacyKey = `${LEGACY_LOCK_PREFIX}${name.toLowerCase()}`;

  // Try to acquire the new lock first; if held, wait on it.
  // If the legacy lock is held (from an old tab), we also wait on it.
  if (typeof navigator !== 'undefined' && navigator.locks) {
    // Request both locks to serialize with both old and new tabs
    return navigator.locks.request(legacyKey, { mode: 'shared' }, async () => {
      return navigator.locks.request(newKey, { mode: 'exclusive' }, operation);
    });
  }

  // Fallback: check both queues
  const previousNew = fallbackWriteQueues.get(newKey) ?? Promise.resolve();
  const previousLegacy = fallbackWriteQueues.get(legacyKey) ?? Promise.resolve();
  const previous = Promise.all([previousNew, previousLegacy]).then(() => undefined);

  let release!: () => void;
  const current = new Promise<void>((resolve) => { release = resolve; });
  const queued = previous.then(() => current);
  fallbackWriteQueues.set(newKey, queued);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (fallbackWriteQueues.get(newKey) === queued) fallbackWriteQueues.delete(newKey);
  }
}

/**
 * Removes one ExileFoundry file and its `.bak` copy. Throws, touching nothing,
 * when the file's header shows ExileFoundry did not write it; a `.bak` ExileFoundry
 * did not write is left in place.
 */
export async function removeFilterFile(
  handle: FileSystemDirectoryHandle,
  name: string,
  game?: GameId,
): Promise<void> {
  return withFileLock(name, async () => {
    const header = await readHeader(handle, name);
    const targetGame = game ?? 'poe1';
    if (!header || !isOwnedFilterFile({ name, ...header }, targetGame)) {
      throw new Error(`${name} was not written by ${SITE_NAME}; not removed.`);
    }
    await handle.removeEntry(name);
    try {
      const backup = await readHeader(handle, backupName(name));
      if (backup && isOwnedFilterFile({ name, ...backup }, targetGame)) {
        await handle.removeEntry(backupName(name));
      }
    } catch {
      // The filter is gone; an unreadable backup is left where it is.
    }
  });
}

/**
 * Writes a filter, keeping a single `<name>.bak` copy of the previous contents.
 * Never deletes or touches other files, and never overwrites a `.bak` that
 * ExileFoundry did not write (throws `ForeignBackupError` instead).
 */
export async function writeFilter(
  handle: FileSystemDirectoryHandle,
  name: string,
  text: string,
  options?: { game: GameId; allowForeignOverwrite?: boolean },
): Promise<{ backup: string | null }> {
  return withFileLock(name, async () => {
    // The omitted-options form preserves the existing PoE 1 UI's post-confirm
    // overwrite flow. New game adapters must pass an explicit game.
    const game = options?.game ?? 'poe1';
    const strict = options !== undefined;
    if (strict && !isOwnedFilterName(name, game)) {
      throw new Error(`${name} is not a ${game} ${SITE_NAME} filter name.`);
    }
    if (strict && !isOwnedFilterFile({ name, ...parseFilterHeader(text) }, game)) {
      throw new Error(`${name} does not have an unambiguous ${game} ${SITE_NAME} header.`);
    }
    let backup: string | null = null;

    try {
      const existing = await handle.getFileHandle(name);
      const file = await existing.getFile();
      const previous = await file.text();
      const previousHeader = parseFilterHeader(previous);
      if (strict && !isOwnedFilterFile({ name, ...previousHeader }, game) &&
        !(game === 'poe1' && options?.allowForeignOverwrite)) {
        throw new Error(`${name} is not an owned ${game} filter; not overwritten.`);
      }
      const previousBackup = await readHeader(handle, backupName(name));
      if (previousBackup && !previousBackup.empty &&
        !isOwnedFilterFile({ name, ...previousBackup }, game)) {
        throw new ForeignBackupError(backupName(name));
      }
      backup = backupName(name);
      const backupHandle = await handle.getFileHandle(backup, { create: true });
      const backupStream = await backupHandle.createWritable();
      try {
        await backupStream.write(previous);
        await backupStream.close();
      } catch (error) {
        await backupStream.abort?.().catch(() => undefined);
        throw error;
      }
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== 'NotFoundError') {
        throw error;
      }
    }

    const target = await handle.getFileHandle(name, { create: true });
    const stream = await target.createWritable();
    try {
      await stream.write(text);
      await stream.close();
    } catch (error) {
      await stream.abort?.().catch(() => undefined);
      throw error;
    }
    return { backup };
  });
}
