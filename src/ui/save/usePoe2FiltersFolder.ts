import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ensurePermission,
  ForeignBackupError,
  isOwnedFilterFile,
  listFilterFiles,
  parseFilterHeader,
  pickFiltersDirectory,
  probeFilterDirectory,
  readFilterText,
  removeFilterFile,
  sameFileName,
  supportsDirectoryPicker,
  writeFilter,
  type FilterFileInfo,
  type WriteProbe,
} from '../../sync/file-system.ts';
import {
  clearDirectoryHandle,
  clearWriteSnapshot,
  loadDirectoryHandle,
  loadWriteSnapshot,
  saveDirectoryHandle,
  saveWriteSnapshot,
} from '../../sync/handles.ts';
import { hashText, type WriteSnapshot } from '../../sync/snapshot.ts';
import type { BuildSelection } from '../../compiled-data/types.ts';
import {
  foreignPoe2Target,
  poe2OwnedFiles,
  poe2PermissionHint,
  validatePoe2ArtifactOwnership,
  type ValidatedPoe2Artifact,
} from '../../sync/poe2-file.ts';
import { detectPlatform, type Platform } from '../../sync/platform.ts';
import { SITE_NAME } from '../../core/site.ts';

const GAME = 'poe2' as const;

export interface Poe2WriteResult {
  ok: boolean;
  message: string;
}

export interface Poe2AutoWriteInput {
  artifact: ValidatedPoe2Artifact;
  /** The selection hash of the build the builder currently holds. */
  selection: string;
  dirty: boolean;
  /** Allow checking changed build content even when version headers match. */
  checkContent?: boolean;
  /**
   * Proves that a file written before snapshots existed still belongs to this
   * exact selection and My rules. Only then is it safe to rewrite unattended.
   */
  verifyFile?: (text: string) => boolean;
}

export type Poe2AutoWriteReason =
  | 'missing-file'
  | 'permission'
  | 'mismatch'
  | 'file-changed'
  | 'dirty'
  | 'no-snapshot'
  | 'up-to-date'
  | 'write-failed';

export type Poe2AutoWriteResult =
  | { ok: true; message: string }
  | { ok: false; reason: Poe2AutoWriteReason; message?: string };

export interface Poe2FiltersFolder {
  supported: boolean;
  platform: Platform;
  /** The folder restored from PoE 2's own IndexedDB key, if any. */
  handle: FileSystemDirectoryHandle | null;
  permission: PermissionState | 'unknown';
  /** Every `.filter` in the folder; selectors narrow it per game. */
  files: FilterFileInfo[];
  status: string | null;
  probe: WriteProbe | null;
  busy: boolean;
  choose: () => Promise<void>;
  /** Re-requests write permission after a denial or restart. */
  grant: () => Promise<void>;
  test: () => Promise<void>;
  write: (artifact: ValidatedPoe2Artifact, fileName?: string) => Promise<Poe2WriteResult>;
  /** Rewrites an outdated filter only when the write is proven safe. */
  autoWrite: (input: Poe2AutoWriteInput) => Promise<Poe2AutoWriteResult>;
  /** Removes only PoE 2 files ExileFoundry wrote; PoE 1 files are skipped. */
  remove: (names: string[]) => Promise<void>;
  forget: () => Promise<void>;
}

/**
 * PoE 2's own folder state, restored from the PoE 2 storage key. Restore only
 * reads permission and lists files; it never performs a write probe. An
 * explicit write is a user action on a validated artifact; `autoWrite` mirrors
 * PoE 1 and may rewrite an outdated file only when the stored snapshot proves
 * the file is untouched and the builder still holds that selection.
 */
export function usePoe2FiltersFolder(): Poe2FiltersFolder {
  const [supported] = useState(supportsDirectoryPicker);
  const [platform] = useState<Platform>(detectPlatform);
  const [handle, setHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [permission, setPermission] = useState<PermissionState | 'unknown'>(
    'unknown',
  );
  const [files, setFiles] = useState<FilterFileInfo[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [probe, setProbe] = useState<WriteProbe | null>(null);
  const [busy, setBusy] = useState(false);

  // A late restore must not overwrite a folder the user chose in the meantime.
  const restoreEpoch = useRef(0);
  const abandonRestore = useCallback(() => {
    restoreEpoch.current += 1;
  }, []);

  const refreshFiles = useCallback(
    async (directory: FileSystemDirectoryHandle) => {
      try {
        setFiles(await listFilterFiles(directory));
      } catch {
        setFiles([]);
        setStatus('The folder could not be read. Choose it again.');
      }
    },
    [],
  );

  const runProbe = useCallback(
    async (directory: FileSystemDirectoryHandle) => {
      setBusy(true);
      try {
        const result = await probeFilterDirectory(directory);
        setProbe(result.write);
        await refreshFiles(directory);
        if (!result.read) {
          setStatus('The folder could not be read. Choose it again.');
        } else if (result.write === 'ok') {
          setStatus(
            `Using ${directory.name}: read/write OK. ${SITE_NAME} cannot confirm this is the game's folder.`,
          );
        } else {
          setStatus(
            `Using ${directory.name}: read only. ${poe2PermissionHint(platform)}`,
          );
        }
      } catch {
        setProbe('error');
        setStatus(
          `Could not test ${directory.name}. ${poe2PermissionHint(platform)}`,
        );
      } finally {
        setBusy(false);
      }
    },
    [platform, refreshFiles],
  );

  useEffect(() => {
    const epoch = restoreEpoch.current + 1;
    restoreEpoch.current = epoch;
    void (async () => {
      try {
        const stored = await loadDirectoryHandle(GAME);
        if (restoreEpoch.current !== epoch || !stored) return;
        setHandle(stored);
        // Query only: a stored handle must not trigger a permission prompt or
        // a temporary write probe just because the page loaded.
        const current = await ensurePermission(stored, false);
        if (restoreEpoch.current !== epoch) return;
        setPermission(current);
        setProbe(null);
        if (current !== 'granted') {
          setStatus(
            `Restored the Path of Exile 2 folder ${stored.name}. Grant write access to list and write filters.`,
          );
          return;
        }
        setStatus(
          `Restored the Path of Exile 2 folder ${stored.name}. Choose Test access to prove writing.`,
        );
        try {
          const listed = await listFilterFiles(stored);
          if (restoreEpoch.current !== epoch) return;
          setFiles(listed);
        } catch {
          if (restoreEpoch.current !== epoch) return;
          setFiles([]);
          setStatus('The folder could not be read. Choose it again.');
        }
      } catch {
        if (restoreEpoch.current === epoch) {
          setStatus('The saved folder could not be restored. Choose it again.');
        }
      }
    })();
    return () => {
      restoreEpoch.current += 1;
    };
  }, []);

  const choose = useCallback(async () => {
    if (!supported) return;
    abandonRestore();
    setBusy(true);
    try {
      const directory = await pickFiltersDirectory();
      const current = await ensurePermission(directory);
      setHandle(directory);
      setPermission(current);
      try {
        await saveDirectoryHandle(directory, GAME);
      } catch {
        setStatus('The folder works now, but could not be remembered.');
      }
      if (current === 'granted') {
        await runProbe(directory);
      } else {
        setProbe(null);
        setFiles([]);
        setStatus(
          'Folder selected, but write permission was not granted. Retry access below.',
        );
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setStatus('Could not open that folder.');
    } finally {
      setBusy(false);
    }
  }, [abandonRestore, runProbe, supported]);

  const grant = useCallback(async () => {
    if (!handle) return;
    abandonRestore();
    setBusy(true);
    try {
      const current = await ensurePermission(handle);
      setPermission(current);
      if (current === 'granted') {
        await runProbe(handle);
      } else {
        setStatus(
          `Write permission was not granted. ${poe2PermissionHint(platform)} Retry when the folder is writable.`,
        );
      }
    } catch {
      setStatus(
        `Write permission could not be checked. ${poe2PermissionHint(platform)}`,
      );
    } finally {
      setBusy(false);
    }
  }, [abandonRestore, handle, platform, runProbe]);

  const test = useCallback(async () => {
    if (!handle) return;
    abandonRestore();
    if (permission !== 'granted') {
      await grant();
      return;
    }
    await runProbe(handle);
  }, [abandonRestore, grant, handle, permission, runProbe]);

  const write = useCallback(
    async (
      artifact: ValidatedPoe2Artifact,
      fileName = artifact.fileName,
    ): Promise<Poe2WriteResult> => {
      if (!handle) {
        return {
          ok: false,
          message:
            'No Path of Exile 2 folder is connected. Choose the folder first.',
        };
      }

      abandonRestore();

      // The type is compile-time only; re-check the bytes before the write so
      // an unchecked or stale value cannot bypass the ownership guard.
      const checked = validatePoe2ArtifactOwnership({
        compiled: artifact.compiled,
        game: artifact.game,
        fileName,
        text: artifact.text,
        appVersion: artifact.appVersion,
        presetVersion: artifact.presetVersion,
        formatVersion: artifact.formatVersion,
      });
      if (!checked.ok) {
        return {
          ok: false,
          message: `Refused to write ${fileName}: file validation failed (${checked.reason}).`,
        };
      }

      setBusy(true);
      try {
        const current = await ensurePermission(handle);
        setPermission(current);
        if (current !== 'granted') {
          return {
            ok: false,
            message: `Folder write permission was not granted. ${poe2PermissionHint(platform)}`,
          };
        }

        const currentFiles = await listFilterFiles(handle);
        setFiles(currentFiles);
        const foreign = foreignPoe2Target(
          currentFiles,
          checked.artifact.fileName,
        );
        if (foreign) {
          return {
            ok: false,
            message: `${checked.artifact.fileName} already exists and was not written by ${SITE_NAME} for Path of Exile 2. Rename or move it, then try again.`,
          };
        }

        const { backup } = await writeFilter(
          handle,
          checked.artifact.fileName,
          checked.artifact.text,
          { game: GAME },
        );
        const header = parseFilterHeader(checked.artifact.text);
        if (header.selection) {
          const snapshot: WriteSnapshot = {
            fileName: checked.artifact.fileName,
            // PoE 2 stores a selection hash rather than a BuildSelection; the
            // shared snapshot keeps that hash in the selection slot.
            selection: {
              selectionHash: header.selection,
            } as unknown as BuildSelection,
            rules: [],
            textHash: hashText(checked.artifact.text),
            appVersion: checked.artifact.appVersion,
            presetVersion: checked.artifact.presetVersion,
            formatVersion: checked.artifact.formatVersion,
          };
          await saveWriteSnapshot(snapshot, GAME);
        }
        setProbe('ok');
        try {
          setFiles(await listFilterFiles(handle));
        } catch {
          // The filter is written; a later test or folder choice refreshes the list.
        }
        return {
          ok: true,
          message: backup
            ? `Filter written. Previous version copied to ${backup}.`
            : `Filter written to ${handle.name}.`,
        };
      } catch (error) {
        if (error instanceof ForeignBackupError) {
          return { ok: false, message: error.message };
        }
        return {
          ok: false,
          message: `Could not write the Path of Exile 2 filter. ${poe2PermissionHint(platform)}`,
        };
      } finally {
        setBusy(false);
      }
    },
    [abandonRestore, handle, platform],
  );

  const autoWrite = useCallback(
    async (input: Poe2AutoWriteInput): Promise<Poe2AutoWriteResult> => {
      if (!handle) return { ok: false, reason: 'missing-file' };
      if (input.dirty) return { ok: false, reason: 'dirty' };

      // Only a granted permission can be used unattended; a prompt would need
      // the click that the Update button already provides.
      const current = await ensurePermission(handle, false);
      setPermission(current);
      if (current !== 'granted') return { ok: false, reason: 'permission' };

      const snapshot = await loadWriteSnapshot(input.artifact.fileName, GAME);

      const listed = await listFilterFiles(handle);
      const existing = listed.find((file) =>
        sameFileName(file.name, input.artifact.fileName),
      );
      if (!existing) return { ok: false, reason: 'missing-file' };
      if (!isOwnedFilterFile(existing, GAME)) {
        return { ok: false, reason: 'write-failed' };
      }
      if (existing.selection !== input.selection) {
        return { ok: false, reason: 'mismatch' };
      }
      if (
        existing.presetVersion === input.artifact.presetVersion &&
        existing.appVersion === input.artifact.appVersion &&
        !input.checkContent
      ) {
        return { ok: false, reason: 'up-to-date' };
      }

      const text = await readFilterText(handle, existing.name);
      if (!text) return { ok: false, reason: 'missing-file' };
      if (snapshot) {
        if (hashText(text) !== snapshot.textHash) {
          return { ok: false, reason: 'file-changed' };
        }
      } else if (!input.verifyFile?.(text)) {
        return { ok: false, reason: 'no-snapshot' };
      }

      if (text === input.artifact.text) return { ok: false, reason: 'up-to-date' };
      const result = await write(input.artifact, existing.name);
      return result.ok
        ? { ok: true, message: result.message }
        : { ok: false, reason: 'write-failed', message: result.message };
    },
    [handle, write],
  );

  const remove = useCallback(
    async (names: string[]) => {
      if (!handle || names.length === 0) return;
      abandonRestore();
      setBusy(true);
      try {
        const current = await ensurePermission(handle);
        setPermission(current);
        if (current !== 'granted') {
          setStatus(
            `Folder write permission was not granted. ${poe2PermissionHint(platform)}`,
          );
          return;
        }

        // Decide from a fresh listing so a caller cannot pass a PoE 1 name.
        // removeFilterFile checks the header again with the explicit game.
        const owned = new Set(
          poe2OwnedFiles(await listFilterFiles(handle)).map((file) =>
            file.name.toLowerCase(),
          ),
        );
        let removed = 0;
        for (const name of names) {
          if (!owned.has(name.toLowerCase())) continue;
          try {
            await removeFilterFile(handle, name, GAME);
            await clearWriteSnapshot(name, GAME);
            removed += 1;
          } catch {
            // The file was not ours after all; keep going with the rest.
          }
        }
        await refreshFiles(handle);
        setStatus(
          removed < names.length
            ? `Removed ${removed} of ${names.length} Path of Exile 2 filters; PoE 1 files and files ${SITE_NAME} did not write were left alone.`
            : names.length === 1
              ? `Removed ${names[0]}.`
              : `Removed ${names.length} Path of Exile 2 filters.`,
        );
      } catch {
        setStatus(
          `Could not remove the Path of Exile 2 filters. ${poe2PermissionHint(platform)}`,
        );
      } finally {
        setBusy(false);
      }
    },
    [abandonRestore, handle, platform, refreshFiles],
  );

  const forget = useCallback(async () => {
    abandonRestore();
    try {
      await clearDirectoryHandle(GAME);
    } catch {
      // Clearing local state below is still the safe outcome.
    }
    setHandle(null);
    setFiles([]);
    setPermission('unknown');
    setProbe(null);
    setStatus('Path of Exile 2 folder forgotten.');
  }, [abandonRestore]);

  return {
    supported,
    platform,
    handle,
    permission,
    files,
    status,
    probe,
    busy,
    choose,
    grant,
    test,
    write,
    autoWrite,
    remove,
    forget,
  };
}
