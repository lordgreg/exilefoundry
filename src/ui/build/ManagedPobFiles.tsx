import { useCallback, useEffect, useRef, useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import type { GameId } from '../../core/games/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import {
  ensurePermission,
  pickDirectory,
  readTextFile,
  supportsDirectoryPicker,
} from '../../sync/file-system.ts';
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  loadPobWriteSnapshot,
  saveDirectoryHandle,
} from '../../sync/handles.ts';
import { clearPobInFolder, pobFileName, pobTextHash, syncPobInFolder } from '../../sync/pob-files.ts';
import { copyText, downloadFilter } from '../download.ts';
import type { SyncNotice } from '../save/SyncToast.tsx';
import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';

const buttonClass = 'rounded border border-ink-600 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40';

const syncErrors = {
  'missing-file': 'The managed XML is missing. Save it again to recreate it.',
  'untracked-file': 'An untracked XML exists with this name. It has not been overwritten.',
  'file-changed': 'The local XML has changed since ExileFoundry saved it. Your edits have been preserved.',
  'write-failed': 'Could not verify or save the XML. Check folder access and browser storage.',
};

interface Props {
  buildId: string;
  game: GameId;
  poe1Build?: Build;
  poe2Guide?: Poe2Guide;
  autoUpdate: boolean;
  syncRequest: number;
  onNotice: (notice: SyncNotice) => void;
}

/** One managed export per guide, with game-specific directory permission. */
export default function ManagedPobFiles(props: Props) {
  // A different guide must never inherit an in-flight export or file status.
  return <ManagedPobFile key={`${props.game}:${props.buildId}`} {...props} />;
}

function ManagedPobFile({ buildId, game, poe1Build, poe2Guide, autoUpdate, syncRequest, onNotice }: Props) {
  const available = game === 'poe2' ? Boolean(poe2Guide) : Boolean(poe1Build?.measurements);
  const label = game === 'poe2' ? 'PoB2' : 'PoB';
  const fileName = pobFileName(game, buildId);
  const [supported] = useState(supportsDirectoryPicker);
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  const [permission, setPermission] = useState<PermissionState | 'unknown'>('unknown');
  const [status, setStatus] = useState('No locally managed XML yet.');
  const [problem, setProblem] = useState(false);
  const [managed, setManaged] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const generation = useRef(0);

  const report = useCallback((message: string, error = false) => {
    setStatus(message);
    setProblem(error);
  }, []);

  useEffect(() => {
    const epoch = ++generation.current;
    void (async () => {
      try {
        const saved = await loadDirectoryHandle(game, 'pob');
        if (!saved || epoch !== generation.current) return;
        const access = await ensurePermission(saved, false);
        if (epoch !== generation.current) return;
        setFolder(saved);
        setPermission(access);
        if (access !== 'granted') report('Grant access to check the locally managed XML.');
      } catch {
        if (epoch === generation.current) report('The saved PoB folder could not be restored.', true);
      }
    })();
    return () => { generation.current += 1; };
  }, [game, report]);

  const generate = useCallback(async () => {
    if (game === 'poe2' && poe2Guide) {
      const { generatePob2 } = await import('../../core/poe2/pob2-export.mjs');
      return generatePob2(poe2Guide);
    }
    if (game === 'poe1' && poe1Build) {
      const { generatePob1 } = await import('../../core/builds/pob1-export.mjs');
      return generatePob1(poe1Build);
    }
    throw new Error('No export is available for this guide.');
  }, [game, poe1Build, poe2Guide]);

  const run = useCallback(async (task: () => Promise<void>) => {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        report(error instanceof Error ? error.message : 'PoB file operation failed.', true);
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }, [report]);

  const sync = useCallback(async (explicitSave: boolean, update: boolean, manual = false) => {
    if (!folder || !available) return;
    await run(async () => {
      const access = await ensurePermission(folder, explicitSave);
      setPermission(access);
      if (access !== 'granted') {
        setManaged(false);
        report('Grant folder access before syncing the XML.', true);
        if (manual) onNotice({ kind: 'error', title: `${label} sync needs permission`, detail: 'Grant folder access before syncing the XML.' });
        return;
      }

      if (!explicitSave) {
        const snapshot = await loadPobWriteSnapshot(fileName, game);
        const current = await readTextFile(folder, fileName);
        if (!snapshot) {
          setManaged(false);
          report(current === null ? 'No locally managed XML yet.' : syncErrors['untracked-file'], current !== null);
          if (manual) onNotice({ kind: current === null ? 'success' : 'error', title: `${label} file skipped`, detail: current === null ? 'No locally managed XML yet.' : syncErrors['untracked-file'] });
          return;
        }
        if (current === null) {
          setManaged(false);
          report(syncErrors['missing-file'], true);
          if (manual) onNotice({ kind: 'error', title: `${label} file missing`, detail: syncErrors['missing-file'] });
          return;
        }
        if (await pobTextHash(current) !== snapshot.textHash) {
          setManaged(false);
          report(syncErrors['file-changed'], true);
          if (update) onNotice({ kind: 'error', title: `${label} file not overwritten`, detail: syncErrors['file-changed'] });
          return;
        }
        setManaged(true);
        if (!update) {
          report('Managed locally · automatic updates paused.');
          return;
        }
      }

      const { xml } = await generate();
      const result = await syncPobInFolder(folder, game, buildId, xml, explicitSave);
      if (!result.ok) {
        setManaged(false);
        report(syncErrors[result.reason], true);
        onNotice({ kind: 'error', title: result.reason === 'write-failed' ? `${label} file sync failed` : `${label} file not overwritten`, detail: syncErrors[result.reason] });
        return;
      }
      setManaged(true);
      report('Managed locally · up to date.');
      if (result.wrote || explicitSave || manual) {
        onNotice({ kind: 'success', title: explicitSave ? `${label} file saved` : result.wrote ? `${label} file updated` : `${label} file already up to date`, detail: fileName });
      }
    });
  }, [folder, available, run, fileName, game, label, generate, buildId, onNotice, report]);

  const lastRequest = useRef(syncRequest);
  useEffect(() => {
    const manual = lastRequest.current !== syncRequest;
    lastRequest.current = syncRequest;
    // Query only: browsers require a user gesture for a permission prompt.
    if (!available) return;
    if (!folder || permission !== 'granted') {
      if (manual) onNotice({ kind: folder ? 'error' : 'success', title: `${label} file skipped`, detail: folder ? 'Grant folder access first.' : 'No PoB folder connected.' });
      return;
    }
    void sync(false, autoUpdate || manual, manual);
  }, [folder, permission, autoUpdate, syncRequest, sync, available, label, onNotice]);

  const choose = () => void run(async () => {
    generation.current += 1;
    const directory = await pickDirectory();
    const access = await ensurePermission(directory);
    if (!folder || !(await folder.isSameEntry(directory))) {
      // A file in a different folder must never inherit verification history.
      await clearDirectoryHandle(game, 'pob');
      setManaged(false);
    }
    await saveDirectoryHandle(directory, game, 'pob');
    setFolder(directory);
    setPermission(access);
    if (access !== 'granted') setManaged(false);
    report(access === 'granted' ? 'Folder connected. Save the XML to manage it.' : 'Grant access before saving the XML.');
  });

  const grant = () => {
    if (!folder) return;
    void run(async () => {
      const access = await ensurePermission(folder);
      setPermission(access);
      if (access !== 'granted') setManaged(false);
      report(access === 'granted' ? 'Folder access granted.' : 'Write access was not granted.', access !== 'granted');
    });
  };

  const forget = () => void run(async () => {
    generation.current += 1;
    await clearDirectoryHandle(game, 'pob');
    setFolder(null);
    setManaged(false);
    setPermission('unknown');
    report('Folder forgotten. Your local XML was kept.');
  });

  const download = () => void run(async () => {
    const { xml } = await generate();
    downloadFilter(fileName, xml);
  });

  const copy = () => void run(async () => {
    const { code } = await generate();
    let ok = false;
    try { ok = await copyText(code); } catch { /* The code remains available for manual copying. */ }
    setCopied(ok);
    setManualCode(ok ? '' : code);
  });

  const clear = () => {
    if (!folder || !managed || !window.confirm(`Remove ${fileName} from ${folder.name}? Your local file will be deleted only if it still exactly matches the last ExileFoundry export.`)) return;
    void run(async () => {
      const access = await ensurePermission(folder, false);
      setPermission(access);
      if (access !== 'granted') {
        setManaged(false);
        report('Grant folder access before clearing the XML.', true);
        return;
      }
      const result = await clearPobInFolder(folder, game, buildId);
      setManaged(false);
      if (result.ok) {
        report('Local XML removed.');
        onNotice({ kind: 'success', title: `${label} file cleared`, detail: fileName });
      } else {
        const message = result.reason === 'remove-failed'
          ? 'Could not remove the XML. Check folder access.'
          : syncErrors[result.reason];
        report(message, true);
        onNotice({ kind: 'error', title: `${label} clear failed`, detail: message });
      }
    });
  };

  return (
    <section id="pob" aria-labelledby="pob-title" className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h3 id="pob-title" className="text-sm font-semibold text-zinc-100">Path of Building</h3>
          {available && <p className="mt-0.5 break-all font-mono text-[11px] text-zinc-400">{fileName}</p>}
        </div>
        {available && (
          <span className="flex shrink-0 items-center gap-1.5 text-[11px]">
            {busy && managed ? <span className="text-zinc-400">Checking…</span> : problem ? <StoredFileBadge status="problem">Needs attention</StoredFileBadge>
              : managed && autoUpdate ? <StoredFileBadge status="current">Up to date</StoredFileBadge>
                : managed ? <span className="text-zinc-400">Saved locally</span>
                  : <span className="text-zinc-500">{folder && permission !== 'granted' ? 'Permission needed' : 'Not saved'}</span>}
          </span>
        )}
      </div>
      {available ? (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} disabled={busy} className={buttonClass}>
              {copied ? 'Copied' : `Copy full ${label} code`}
            </button>
            <button type="button" onClick={download} disabled={busy}
              className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40">
              Download .xml
            </button>
            {supported && (
              <button type="button" disabled={busy || !folder || permission !== 'granted'} className={buttonClass} onClick={() => void sync(true, true)}>Save to folder</button>
            )}
            {managed && permission === 'granted' && (
              <button type="button" disabled={busy} onClick={clear}
                className="rounded border border-ink-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-red-400/60 hover:text-red-300 disabled:opacity-40">Clear local XML</button>
            )}
          </div>
          {manualCode && (
            <div className="mt-2">
              <p role="alert" className="text-[11px] text-amber-300">Clipboard access failed. Select and copy the code below.</p>
              <textarea aria-label="Path of Building code" value={manualCode} readOnly rows={3}
                onFocus={(event) => event.currentTarget.select()} className="mt-1 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] text-zinc-300" />
            </div>
          )}
          {supported ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="min-w-0 break-all text-zinc-400">{folder ? `Folder: ${folder.name}` : 'No folder connected'}</span>
              <button type="button" onClick={choose} className={buttonClass} disabled={busy}>{folder ? 'Change folder' : 'Choose PoB folder'}</button>
              {folder && permission !== 'granted' && (
                <button type="button" onClick={grant} className={buttonClass} disabled={busy}>Grant access</button>
              )}
              {folder && <button type="button" onClick={forget} disabled={busy} className="text-zinc-500 underline hover:text-zinc-300 disabled:opacity-40">Forget</button>}
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-zinc-400">Folder sync requires a supported Chromium browser. XML download and code import remain available.</p>
          )}
          <p role="status" className={`mt-1 text-[11px] leading-relaxed ${problem ? 'text-amber-300' : 'text-zinc-500'}`}>{status}</p>
          <details className="mt-1 text-[11px] text-zinc-500">
            <summary className="cursor-pointer hover:text-zinc-300">About this export</summary>
            <p className="mt-1 leading-relaxed">The generated PoB code and XML open at level 1 and include the authored checkpoints as tree, skill and item sets. Choose the Builds folder in Path of Building for local updates. Keep a separate copy for personal edits; changed files are never replaced automatically.</p>
          </details>
        </>
      ) : <p className="mt-1 text-[11px] text-zinc-400">No {label} export is available for this guide yet.</p>}
    </section>
  );
}
