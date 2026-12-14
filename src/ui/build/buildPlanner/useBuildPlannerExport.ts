import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPoe2BuildPlannerFile,
  type BuildPlannerExport,
} from '../../../compiled-data/poe2-build-planner.ts';
import type { Poe2Guide } from '../../../compiled-data/poe2-guides.ts';
import { hashText } from '../../../sync/snapshot.ts';
import { loadBuildPlannerWriteSnapshot } from '../../../sync/handles.ts';
import type { BuildPlannerSyncReason } from '../../../sync/build-planner-sync.ts';
import { usePoe2BuildPlannerFolder } from '../../save/usePoe2BuildPlannerFolder.ts';
import type { SyncNotice } from '../../save/SyncToast.tsx';
import { copyText, downloadFilter } from '../../download.ts';

export type BuildPlannerPreview =
  | { ok: true; value: BuildPlannerExport }
  | { ok: false; error: string };

export interface BuildPlannerExportState {
  preview: BuildPlannerPreview;
  folder: ReturnType<typeof usePoe2BuildPlannerFolder>;
  status: string | null;
  fileName: string;
  autoFileName: string;
  setFileName: (name: string | null) => void;
  copied: boolean;
  changedSinceWrite: boolean;
  autoSync: SyncNotice | null;
  dismissAutoSync: () => void;
  download: (fileName?: string) => void;
  copyJson: () => Promise<void>;
  write: (fileName?: string) => Promise<void>;
}

/** A resolved sync clears its stale failure; a success notice is left alone. */
function dismissSyncError(current: SyncNotice | null): SyncNotice | null {
  return current?.kind === 'error' ? null : current;
}

function syncFailure(reason: BuildPlannerSyncReason): string {
  switch (reason) {
    case 'permission':
      return 'Grant folder write access in the Build Planner section; the sync retries automatically.';
    case 'file-changed':
      return 'The file in BuildPlanner changed outside ExileFoundry, so it was left untouched.';
    case 'missing-file':
      return 'The previous file is no longer in the BuildPlanner folder. Save it again from the section below.';
    case 'no-snapshot':
      return 'This folder does not have a file ExileFoundry wrote before.';
    case 'write-failed':
      return 'The folder write could not be completed. The existing file was kept.';
  }
}

/**
 * One export for every design variant: build the whole-guide file, download
 * it, and keep the BuildPlanner folder state. The variants only choose how to
 * show this.
 */
export function useBuildPlannerExport(
  guide: Poe2Guide,
  autoUpdate = true,
  syncRequest = 0,
): BuildPlannerExportState {
  const preview = useMemo<BuildPlannerPreview>(() => {
    try {
      return { ok: true, value: buildPoe2BuildPlannerFile(guide) };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'The export could not be built.',
      };
    }
  }, [guide]);

  const folder = usePoe2BuildPlannerFolder();
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fileNameOverride, setFileNameOverride] = useState<string | null>(null);
  const [written, setWritten] = useState<{ fileName: string; hash: string } | null>(null);
  const [autoSync, setAutoSync] = useState<SyncNotice | null>(null);
  const autoSyncKey = useRef<string | null>(null);
  const lastManualSync = useRef(0);

  const autoFileName = preview.ok ? preview.value.fileName : '';
  const fileName = fileNameOverride ?? autoFileName;
  const currentHash = preview.ok ? hashText(preview.value.text) : '';
  const writtenForCurrent = preview.ok && written?.fileName === fileName;
  const changedSinceWrite =
    writtenForCurrent && written !== null && written.hash !== currentHash;

  // A different guide is a different artifact; an override from the previous
  // guide must not silently rename this one.
  useEffect(() => {
    setFileNameOverride(null);
  }, [guide.id]);

  const listed = folder.files.some((file) => file.name === fileName);

  // Mirrors the filter rewrite: only a file ExileFoundry wrote before is
  // replaced, and only while it still matches the stored snapshot.
  useEffect(() => {
    // Wait until restore has resolved the handle's permission. A later Grant
    // access, or a successful Test access, changes the key and retries.
    const manual = syncRequest !== lastManualSync.current;
    if (!autoUpdate && !manual) {
      autoSyncKey.current = null;
      return;
    }
    if (!preview.ok || !folder.handle) {
      if (manual) {
        lastManualSync.current = syncRequest;
        setAutoSync(!preview.ok
          ? { kind: 'error', title: 'Build Planner unavailable', detail: preview.error }
          : { kind: 'success', title: 'Build Planner not connected', detail: 'No local .build file to check.' });
      }
      return;
    }
    if (folder.permission === 'unknown') return;
    const value = preview.value;
    const key = `${fileName}:${currentHash}:${folder.handle.name}:${folder.permission}:${folder.probe ?? 'unprobed'}:${listed}:${syncRequest}`;
    if (autoSyncKey.current === key) return;
    autoSyncKey.current = key;
    lastManualSync.current = syncRequest;

    // An export written before snapshots existed is still ours when its link
    // points at this guide. That lets the file update on open, like the filter.
    const verifyText = (text: string): boolean => {
      try {
        const parsed = JSON.parse(text) as { link?: unknown };
        return parsed.link === value.document.link;
      } catch {
        return false;
      }
    };

    void (async () => {
      // A connected folder can contain unrelated guides. A missing file with
      // no snapshot has never been saved here and must not raise a sync error.
      if (!listed && !(await loadBuildPlannerWriteSnapshot(fileName, 'poe2'))) return;
      return folder.autoWrite(fileName, value.text, verifyText);
    })().then((result) => {
      if (!result) {
        if (manual) setAutoSync({ kind: 'success', title: 'Build Planner not saved', detail: 'No local .build file for this guide to check.' });
        return;
      }
      if (result.ok) {
        if (!result.wrote) {
          // The recheck proved the file is current; the earlier failure is gone.
          if (manual) setAutoSync({ kind: 'success', title: 'Build Planner is current', detail: fileName });
          else setAutoSync(dismissSyncError);
          return;
        }
        setWritten({ fileName, hash: currentHash });
        setStatus(`Updated ${fileName} in ${folder.handle?.name}.`);
        setAutoSync({
          kind: 'success',
          title: 'Build Planner synced',
          detail: `${fileName} in ${folder.handle?.name} was updated for this guide.`,
        });
        return;
      }
      // No file was written by this site yet: the user has not opted into sync.
      // A stale permission failure must not outlive the recheck.
      if (result.reason === 'no-snapshot') {
        if (manual) setAutoSync({ kind: 'error', title: 'Build Planner file not managed', detail: 'The existing file was left untouched.' });
        else setAutoSync(dismissSyncError);
        return;
      }
      setAutoSync({
        kind: 'error',
        title: 'Build Planner sync failed',
        detail: syncFailure(result.reason),
      });
    }).catch(() => {
      setAutoSync({
        kind: 'error',
        title: 'Build Planner sync failed',
        detail: 'The folder write could not be completed. The existing file was kept.',
      });
    });
  }, [
    preview,
    fileName,
    currentHash,
    folder.handle,
    folder.permission,
    folder.probe,
    folder.autoWrite,
    listed,
    autoUpdate,
    syncRequest,
  ]);

  const download = (name = fileName) => {
    if (!preview.ok) {
      setStatus(preview.error);
      return;
    }
    downloadFilter(name, preview.value.text);
    setStatus(`Downloaded ${name}.`);
  };

  const copyJson = async () => {
    if (!preview.ok) return;
    setCopied(false);
    const ok = await copyText(preview.value.text);
    setCopied(ok);
    setStatus(ok ? 'Copied the .build JSON.' : 'Copy failed.');
  };

  const write = async (name = fileName) => {
    if (!preview.ok) {
      setStatus(preview.error);
      return;
    }
    const result = await folder.write(name, preview.value.text);
    setStatus(result.message);
    if (result.ok) {
      setWritten({ fileName: name, hash: currentHash });
      // The user resolved it by hand; the automatic failure is no longer true.
      setAutoSync(dismissSyncError);
    }
  };

  return {
    preview,
    folder,
    status,
    fileName,
    autoFileName,
    setFileName: setFileNameOverride,
    copied,
    changedSinceWrite,
    autoSync,
    dismissAutoSync: () => setAutoSync(null),
    download,
    copyJson,
    write,
  };
}
