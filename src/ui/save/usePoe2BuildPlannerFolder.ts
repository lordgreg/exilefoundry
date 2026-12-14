import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ensurePermission,
  pickDirectory,
  probeDirectory,
  readTextFile,
  supportsDirectoryPicker,
  type WriteProbe,
} from '../../sync/file-system.ts';
import {
  listBuildFiles,
  managedBuildStatus,
  removeManagedBuildFile,
  type ManagedBuildStatus,
  validateBuildArtifact,
  writeBuildFile,
  type BuildFileInfo,
} from '../../sync/build-files.ts';
import {
  syncBuildPlannerFile,
  type BuildPlannerSyncResult,
} from '../../sync/build-planner-sync.ts';
import { hashText } from '../../sync/snapshot.ts';
import {
  clearDirectoryHandle,
  clearWriteSnapshot,
  loadBuildPlannerWriteSnapshot,
  loadDirectoryHandle,
  saveBuildPlannerWriteSnapshot,
  saveDirectoryHandle,
} from '../../sync/handles.ts';
import {
  poe2BuildPlannerPathHint,
  poe2BuildPlannerPermissionHint,
  type Platform,
} from '../../sync/platform.ts';
import { detectPlatform } from '../../sync/platform.ts';
import { SITE_NAME } from '../../core/site.ts';

const GAME = 'poe2' as const;

export interface BuildPlannerWriteResult {
  ok: boolean;
  message: string;
}

export interface Poe2BuildPlannerFolder {
  supported: boolean;
  platform: Platform;
  handle: FileSystemDirectoryHandle | null;
  permission: PermissionState | 'unknown';
  status: string | null;
  probe: WriteProbe | null;
  busy: boolean;
  /** The `.build` files in the folder, for the last-saved timestamp. */
  files: readonly BuildFileInfo[];
  choose: () => Promise<void>;
  grant: () => Promise<void>;
  test: () => Promise<void>;
  write: (fileName: string, text: string) => Promise<BuildPlannerWriteResult>;
  /** Rewrites an outdated build only when the write is proven safe. */
  autoWrite: (
    fileName: string,
    text: string,
    verifyText?: (text: string) => boolean,
  ) => Promise<BuildPlannerSyncResult>;
  forget: () => Promise<void>;
  check: (fileName: string, text: string) => Promise<ManagedBuildStatus>;
  clear: (fileName: string, text: string) => Promise<BuildPlannerWriteResult>;
}

/**
 * PoE 2's BuildPlanner folder, restored from its own IndexedDB key so it never
 * shares a handle with the filter folder. Restore only queries permission;
 * a verified rewrite runs separately so a changed or foreign file is kept.
 */
export function usePoe2BuildPlannerFolder(): Poe2BuildPlannerFolder {
  const [supported] = useState(supportsDirectoryPicker);
  const [platform] = useState<Platform>(detectPlatform);
  const [handle, setHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [permission, setPermission] = useState<PermissionState | 'unknown'>('unknown');
  const [status, setStatus] = useState<string | null>(null);
  const [probe, setProbe] = useState<WriteProbe | null>(null);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<readonly BuildFileInfo[]>([]);

  const restoreEpoch = useRef(0);
  const abandonRestore = useCallback(() => {
    restoreEpoch.current += 1;
  }, []);

  const refreshFiles = useCallback(
    async (directory: FileSystemDirectoryHandle) => {
      try {
        setFiles(await listBuildFiles(directory));
      } catch {
        setFiles([]);
      }
    },
    [],
  );

  const runProbe = useCallback(
    async (directory: FileSystemDirectoryHandle) => {
      setBusy(true);
      try {
        const result = await probeDirectory(directory);
        setProbe(result.write);
        await refreshFiles(directory);
        if (!result.read) {
          setStatus('The folder could not be read. Choose it again.');
        } else if (result.write === 'ok') {
          setStatus(
            `Using ${directory.name}: read/write OK. ${SITE_NAME} cannot confirm this is the game's BuildPlanner folder.`,
          );
        } else {
          setStatus(
            `Using ${directory.name}: read only. ${poe2BuildPlannerPermissionHint(platform)}`,
          );
        }
      } catch {
        setProbe('error');
        setStatus(
          `Could not test ${directory.name}. ${poe2BuildPlannerPermissionHint(platform)}`,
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
        const stored = await loadDirectoryHandle(GAME, 'build-planner');
        if (restoreEpoch.current !== epoch || !stored) return;
        setHandle(stored);
        const current = await ensurePermission(stored, false);
        if (restoreEpoch.current !== epoch) return;
        setPermission(current);
        setProbe(null);
        if (current !== 'granted') {
          setStatus(
            `Restored the BuildPlanner folder ${stored.name}. Grant write access to write builds.`,
          );
          return;
        }
        setStatus(
          `Restored the BuildPlanner folder ${stored.name}. Choose Test access to prove writing.`,
        );
        await refreshFiles(stored);
      } catch {
        if (restoreEpoch.current === epoch) {
          setStatus('The saved BuildPlanner folder could not be restored. Choose it again.');
        }
      }
    })();
    return () => {
      restoreEpoch.current += 1;
    };
  }, [refreshFiles]);

  const choose = useCallback(async () => {
    if (!supported) return;
    abandonRestore();
    setBusy(true);
    try {
      const directory = await pickDirectory();
      const current = await ensurePermission(directory);
      // A different physical directory may not reuse another directory's
      // previous-write snapshots, even if the files have the same names.
      if (!handle || !(await handle.isSameEntry(directory))) {
        await clearDirectoryHandle(GAME, 'build-planner');
      }
      setHandle(directory);
      setPermission(current);
      try {
        await saveDirectoryHandle(directory, GAME, 'build-planner');
      } catch {
        setStatus('The folder works now, but could not be remembered.');
      }
      if (current === 'granted') {
        await runProbe(directory);
      } else {
        setProbe(null);
        setFiles([]);
        setStatus('Folder selected, but write permission was not granted. Retry access below.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setStatus('Could not open that folder.');
    } finally {
      setBusy(false);
    }
  }, [abandonRestore, handle, runProbe, supported]);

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
          `Write permission was not granted. ${poe2BuildPlannerPermissionHint(platform)} Retry when the folder is writable.`,
        );
      }
    } catch {
      setStatus(
        `Write permission could not be checked. ${poe2BuildPlannerPermissionHint(platform)}`,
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
    async (fileName: string, text: string): Promise<BuildPlannerWriteResult> => {
      if (!handle) {
        return {
          ok: false,
          message: 'No BuildPlanner folder is connected. Choose the folder first.',
        };
      }

      abandonRestore();

      // The UI state is not trusted: re-validate the exact bytes first.
      const checked = validateBuildArtifact(fileName, text);
      if (!checked.ok) {
        return {
          ok: false,
          message: `Refused to write ${String(fileName)}: validation failed (${checked.reason}).`,
        };
      }

      setBusy(true);
      try {
        const current = await ensurePermission(handle);
        setPermission(current);
        if (current !== 'granted') {
          return {
            ok: false,
            message: `Folder write permission was not granted. ${poe2BuildPlannerPermissionHint(platform)}`,
          };
        }

        const previous = await readTextFile(handle, checked.fileName);
        const snapshot = await loadBuildPlannerWriteSnapshot(checked.fileName, GAME);
        if (previous !== null && previous !== checked.text &&
            managedBuildStatus(checked.fileName, previous, checked.text, snapshot) === 'problem' &&
            !window.confirm(`Replace ${checked.fileName}? This file is untracked or has been modified. The previous file is kept as a backup.`)) {
          return { ok: false, message: 'File not replaced.' };
        }
        const { backup } = await writeBuildFile(handle, checked.fileName, checked.text, previous);
        await saveBuildPlannerWriteSnapshot({
          fileName: checked.fileName,
          textHash: hashText(checked.text),
        }, GAME);
        setProbe('ok');
        await refreshFiles(handle);
        return {
          ok: true,
          message: backup
            ? `Build written. Previous version copied to ${backup}.`
            : `Build written to ${handle.name}.`,
        };
      } catch (error) {
        const detail = error instanceof Error ? ` ${error.message}` : '';
        return {
          ok: false,
          message: `Could not write the Build Planner file.${detail} ${poe2BuildPlannerPermissionHint(platform)}`,
        };
      } finally {
        setBusy(false);
      }
    },
    [abandonRestore, handle, platform, refreshFiles],
  );

  const autoWrite = useCallback(
    async (
      fileName: string,
      text: string,
      verifyText?: (text: string) => boolean,
    ): Promise<BuildPlannerSyncResult> => {
      if (!handle) return { ok: false, reason: 'missing-file' };

      const current = await ensurePermission(handle, false);
      setPermission(current);
      if (current !== 'granted') return { ok: false, reason: 'permission' };

      setBusy(true);
      try {
        const result = await syncBuildPlannerFile(
          {
            readText: (name) => readTextFile(handle, name),
            write: async (name, next, expectedPrevious) => {
              await writeBuildFile(handle, name, next, expectedPrevious);
            },
          },
          {
            load: (name) => loadBuildPlannerWriteSnapshot(name, GAME),
            save: (snapshot) => saveBuildPlannerWriteSnapshot(snapshot, GAME),
          },
          { fileName, text, ...(verifyText ? { verifyText } : {}) },
        );
        if (result.ok) {
          setProbe('ok');
          await refreshFiles(handle);
        }
        return result;
      } finally {
        setBusy(false);
      }
    },
    [handle, refreshFiles],
  );

  const check = useCallback(async (fileName: string, text: string): Promise<ManagedBuildStatus> => {
    if (!handle) return 'not-saved';
    try {
      return managedBuildStatus(
        fileName, await readTextFile(handle, fileName), text,
        await loadBuildPlannerWriteSnapshot(fileName, GAME),
      );
    } catch {
      return 'problem';
    }
  }, [handle]);

  const clear = useCallback(async (fileName: string, text: string): Promise<BuildPlannerWriteResult> => {
    if (!handle || !validateBuildArtifact(fileName, text).ok) {
      return { ok: false, message: 'No valid local Build Planner file selected.' };
    }
    setBusy(true);
    try {
      const current = await ensurePermission(handle);
      setPermission(current);
      if (current !== 'granted') return { ok: false, message: 'Grant folder access before clearing the file.' };
      await removeManagedBuildFile(handle, fileName, text,
        () => loadBuildPlannerWriteSnapshot(fileName, GAME),
        () => clearWriteSnapshot(fileName, GAME, 'build-planner'),
      );
      await refreshFiles(handle);
      return { ok: true, message: `Removed ${fileName}. Any backup was kept.` };
    } catch (error) {
      await refreshFiles(handle);
      return { ok: false, message: error instanceof Error ? error.message : 'The file could not be removed.' };
    } finally {
      setBusy(false);
    }
  }, [handle, refreshFiles]);

  const forget = useCallback(async () => {
    abandonRestore();
    try {
      await clearDirectoryHandle(GAME, 'build-planner');
    } catch {
      // Clearing local state below is still the safe outcome.
    }
    setHandle(null);
    setPermission('unknown');
    setProbe(null);
    setFiles([]);
    setStatus('BuildPlanner folder forgotten.');
  }, [abandonRestore]);

  const pathHint = poe2BuildPlannerPathHint(platform);

  return {
    supported,
    platform,
    handle,
    permission,
    status: status ?? (handle ? null : pathHint),
    probe,
    busy,
    files,
    choose,
    grant,
    test,
    write,
    autoWrite,
    check,
    clear,
    forget,
  };
}
