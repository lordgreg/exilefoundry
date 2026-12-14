import type { GameId } from '../core/games/types.ts';
import { readTextFile, withFileLock } from './file-system.ts';
import { clearWriteSnapshot, loadDirectoryHandle, loadPobWriteSnapshot, savePobWriteSnapshot } from './handles.ts';
import type { BuildPlannerSnapshotStore, BuildPlannerSyncFiles } from './build-planner-sync.ts';

export function pobFileName(game: GameId, buildId: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(buildId)) throw new Error('Invalid build id.');
  return `exilefoundry-${game}-${buildId}.xml`;
}

/** SHA-256 of exact XML text, not a filename/header or ownership guess. */
export async function pobTextHash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export type PobSyncResult =
  | { ok: true; wrote: boolean }
  | { ok: false; reason: 'missing-file' | 'untracked-file' | 'file-changed' | 'write-failed' };

/**
 * An automatic sync may update an untouched managed XML, never create a file
 * or adopt someone else's XML. An explicit save may create a missing file or
 * register an identical existing export without overwriting it.
 */
export async function syncPobFile(
  files: BuildPlannerSyncFiles,
  store: BuildPlannerSnapshotStore,
  request: { fileName: string; xml: string; explicitSave: boolean },
): Promise<PobSyncResult> {
  return withFileLock(request.fileName, async () => {
    try {
      const snapshot = await store.load(request.fileName);
      const current = await files.readText(request.fileName);
      if (current === null) {
        if (!request.explicitSave) return { ok: false, reason: 'missing-file' };
      } else if (snapshot) {
        if (await pobTextHash(current) !== snapshot.textHash) {
          return { ok: false, reason: 'file-changed' };
        }
      } else if (!request.explicitSave || current !== request.xml) {
        return { ok: false, reason: 'untracked-file' };
      }

      const wrote = current !== request.xml;
      if (wrote) {
        // Check a second time directly before writing: an external editor may
        // have changed the file since the first read or asynchronous digest.
        if (await files.readText(request.fileName) !== current) {
          return { ok: false, reason: 'file-changed' };
        }
        await files.write(request.fileName, request.xml);
        if (await files.readText(request.fileName) !== request.xml) {
          return { ok: false, reason: 'write-failed' };
        }
      }
      if (wrote || !snapshot) {
        await store.save({ fileName: request.fileName, textHash: await pobTextHash(request.xml) });
      }
      return { ok: true, wrote };
    } catch {
      return { ok: false, reason: 'write-failed' };
    }
  });
}

export async function syncPobInFolder(
  folder: FileSystemDirectoryHandle,
  game: GameId,
  buildId: string,
  xml: string,
  explicitSave: boolean,
): Promise<PobSyncResult> {
  const fileName = pobFileName(game, buildId);
  return syncPobFile({
    readText: (name) => readTextFile(folder, name),
    write: async (name, text) => {
      const target = await folder.getFileHandle(name, { create: true });
      const stream = await target.createWritable();
      try {
        await stream.write(text);
        await stream.close();
      } catch (error) {
        await stream.abort?.().catch(() => undefined);
        throw error;
      }
    },
  }, {
    load: (name) => loadPobWriteSnapshot(name, game),
    save: (snapshot) => savePobWriteSnapshot(snapshot, game),
  }, { fileName, xml, explicitSave });
}

export type PobClearResult =
  | { ok: true }
  | { ok: false; reason: 'missing-file' | 'untracked-file' | 'file-changed' | 'remove-failed' };

/** A confirmed, managed-only deletion shares the same lock with all XML writes. */
export async function clearPobFile(
  files: Pick<BuildPlannerSyncFiles, 'readText'> & { remove(name: string): Promise<void> },
  store: Pick<BuildPlannerSnapshotStore, 'load'> & { clear(name: string): Promise<void> },
  fileName: string,
): Promise<PobClearResult> {
  return withFileLock(fileName, async () => {
    try {
      const snapshot = await store.load(fileName);
      if (!snapshot) return { ok: false, reason: 'untracked-file' };
      const current = await files.readText(fileName);
      if (current === null) return { ok: false, reason: 'missing-file' };
      if (await pobTextHash(current) !== snapshot.textHash
          || await files.readText(fileName) !== current) {
        return { ok: false, reason: 'file-changed' };
      }
      await files.remove(fileName);
      await store.clear(fileName);
      return { ok: true };
    } catch {
      return { ok: false, reason: 'remove-failed' };
    }
  });
}

export async function clearPobInFolder(
  folder: FileSystemDirectoryHandle,
  game: GameId,
  buildId: string,
): Promise<PobClearResult> {
  return clearPobFile({
    readText: (name) => readTextFile(folder, name),
    remove: (name) => folder.removeEntry(name),
  }, {
    load: async (name) => {
      // Another tab may have forgotten or changed the folder. Its snapshot
      // must not authorize deleting files in our now-disconnected directory.
      const remembered = await loadDirectoryHandle(game, 'pob');
      if (!remembered || !await folder.isSameEntry(remembered)) return null;
      return loadPobWriteSnapshot(name, game);
    },
    clear: (name) => clearWriteSnapshot(name, game, 'pob'),
  }, pobFileName(game, buildId));
}
