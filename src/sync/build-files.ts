import { SITE_NAME, SITE_ORIGIN } from '../core/site.ts';
import { hashText } from './snapshot.ts';
import type { BuildPlannerWriteSnapshot } from './build-planner-sync.ts';
import {
  backupName,
  ForeignBackupError,
  readTextFile,
  withFileLock,
} from './file-system.ts';

const OWNED_BUILD_NAME = /^exilefoundry-[a-z0-9]+(?:-[a-z0-9]+)*\.build$/;

export interface BuildFileInfo {
  name: string;
  size: number;
  modified: number;
}

export interface BuildFileHeader {
  name: string;
  author: string;
  link: string;
}

/** Every `.build` in a folder; only the timestamp is shown in the save panel. */
export async function listBuildFiles(
  handle: FileSystemDirectoryHandle,
): Promise<BuildFileInfo[]> {
  const files: BuildFileInfo[] = [];
  for await (const entry of handle.values()) {
    if (entry.kind !== 'file' || !entry.name.toLowerCase().endsWith('.build')) {
      continue;
    }
    const file = await (entry as FileSystemFileHandle).getFile();
    files.push({ name: entry.name, size: file.size, modified: file.lastModified });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

/** New writes only: portable lowercase slug with the current prefix. */
export function isOwnedBuildName(name: string): boolean {
  return name.length > 0 && name.length <= 120 && OWNED_BUILD_NAME.test(name);
}

/**
 * The subset of a `.build` file this site reads. Unknown keys are ignored; the
 * game's loader is the authority on everything else.
 */
export function parseBuildFile(text: string): BuildFileHeader | null {
  try {
    const value = JSON.parse(text) as Partial<Record<string, unknown>>;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (typeof value.name !== 'string' || typeof value.author !== 'string') return null;
    if (typeof value.link !== 'string') return null;
    return {
      name: value.name,
      author: value.author,
      link: value.link,
    };
  } catch {
    return null;
  }
}

/** Both the filename and the JSON body must claim ExileFoundry. */
export function isOwnedBuildFile(
  file: Partial<Pick<BuildFileHeader, 'name' | 'author' | 'link'>> & {
    fileName?: string;
  },
): boolean {
  if (!file.fileName || !isOwnedBuildName(file.fileName)) return false;
  if (file.author !== SITE_NAME) return false;
  return typeof file.link === 'string' && file.link.startsWith(`${SITE_ORIGIN}/`);
}

export type BuildArtifactValidation =
  | { ok: true; fileName: string; text: string }
  | { ok: false; reason: string };

/** Re-check the bytes before download or write; UI state is not trusted. */
export function validateBuildArtifact(
  fileName: unknown,
  text: unknown,
): BuildArtifactValidation {
  if (typeof fileName !== 'string' || !isOwnedBuildName(fileName)) {
    return { ok: false, reason: 'file-name' };
  }
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, reason: 'empty-text' };
  }
  const header = parseBuildFile(text);
  if (!header) return { ok: false, reason: 'malformed' };
  if (!isOwnedBuildFile({ fileName, ...header })) {
    return { ok: false, reason: 'not-owned' };
  }
  return { ok: true, fileName, text };
}

/**
 * Writes one owned `.build`, keeping a single `<name>.bak` copy of the previous
 * contents. A file or backup ExileFoundry did not write is never overwritten.
 */
export async function writeBuildFile(
  handle: FileSystemDirectoryHandle,
  fileName: string,
  text: string,
  expectedPrevious?: string | null,
): Promise<{ backup: string | null }> {
  return withFileLock(fileName, async () => {
    const checked = validateBuildArtifact(fileName, text);
    if (!checked.ok) {
      throw new Error(`${fileName} failed Build Planner validation (${checked.reason}).`);
    }

    if (expectedPrevious !== undefined &&
        await readTextFile(handle, fileName) !== expectedPrevious) {
      throw new Error(`${fileName} changed; not overwritten.`);
    }

    let backup: string | null = null;
    try {
      const existing = await handle.getFileHandle(fileName);
      const previous = await (await existing.getFile()).text();
      if (previous.trim() !== '') {
        const previousHeader = parseBuildFile(previous);
        if (!previousHeader || !isOwnedBuildFile({ fileName, ...previousHeader })) {
          throw new Error(`${fileName} was not written by ${SITE_NAME}; not overwritten.`);
        }
        const previousBackup = await readTextFile(handle, backupName(fileName));
        if (
          previousBackup !== null &&
          previousBackup.trim() !== '' &&
          !isOwnedBuildFile({
            fileName,
            ...(parseBuildFile(previousBackup) ?? {
              name: '',
              author: '',
              link: '',
            }),
          })
        ) {
          throw new ForeignBackupError(backupName(fileName), 'build file');
        }
        backup = backupName(fileName);
        const backupHandle = await handle.getFileHandle(backup, { create: true });
        const stream = await backupHandle.createWritable();
        try {
          await stream.write(previous);
          await stream.close();
        } catch (error) {
          await stream.abort?.().catch(() => undefined);
          throw error;
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== 'NotFoundError') {
        throw error;
      }
    }

    const target = await handle.getFileHandle(fileName, { create: true });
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

export type ManagedBuildStatus = 'not-saved' | 'current' | 'outdated' | 'problem';

/** A filename and ownership marker are not enough: only a matching saved
 * snapshot for this guide is considered managed. */
export function managedBuildStatus(
  fileName: string,
  current: string | null,
  expected: string,
  snapshot: BuildPlannerWriteSnapshot | null,
): ManagedBuildStatus {
  if (current === null) return 'not-saved';
  const header = parseBuildFile(current);
  const targetHeader = parseBuildFile(expected);
  if (!header || !targetHeader || !isOwnedBuildFile({ fileName, ...header }) ||
      header.link !== targetHeader.link || !snapshot || snapshot.fileName !== fileName ||
      snapshot.textHash !== hashText(current)) return 'problem';
  return current === expected ? 'current' : 'outdated';
}

/** Delete only the selected .build file, never a backup, and recheck both
 * ownership and the previous-write snapshot under the same lock as writes. */
export async function removeManagedBuildFile(
  handle: FileSystemDirectoryHandle,
  fileName: string,
  expected: string,
  loadSnapshot: () => Promise<BuildPlannerWriteSnapshot | null>,
  clearSnapshot: () => Promise<void>,
): Promise<void> {
  return withFileLock(fileName, async () => {
    const snapshot = await loadSnapshot();
    const current = await readTextFile(handle, fileName);
    const status = managedBuildStatus(fileName, current, expected, snapshot);
    if ((status !== 'current' && status !== 'outdated') ||
        await readTextFile(handle, fileName) !== current) {
      throw new Error(`${fileName} is missing, untracked or was changed; not removed.`);
    }
    await handle.removeEntry(fileName);
    await clearSnapshot();
  });
}
