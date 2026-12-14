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
import { pobFileName, pobTextHash, syncPobInFolder } from '../../sync/pob-files.ts';
import { downloadFilter } from '../download.ts';
import type { SyncNotice } from '../save/SyncToast.tsx';
import PathOfBuildingPanel from './PathOfBuildingPanel.tsx';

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
        report('Grant folder access before syncing the XML.', true);
        if (manual) onNotice({ kind: 'error', title: `${label} sync needs permission`, detail: 'Grant folder access before syncing the XML.' });
        return;
      }

      if (!explicitSave) {
        const snapshot = await loadPobWriteSnapshot(fileName, game);
        const current = await readTextFile(folder, fileName);
        if (!snapshot) {
          report(current === null ? 'No locally managed XML yet.' : syncErrors['untracked-file'], current !== null);
          if (manual) onNotice({ kind: current === null ? 'success' : 'error', title: `${label} file skipped`, detail: current === null ? 'No locally managed XML yet.' : syncErrors['untracked-file'] });
          return;
        }
        if (current === null) {
          report(syncErrors['missing-file'], true);
          if (manual) onNotice({ kind: 'error', title: `${label} file missing`, detail: syncErrors['missing-file'] });
          return;
        }
        if (await pobTextHash(current) !== snapshot.textHash) {
          report(syncErrors['file-changed'], true);
          if (update) onNotice({ kind: 'error', title: `${label} file not overwritten`, detail: syncErrors['file-changed'] });
          return;
        }
        if (!update) {
          report('Managed locally · automatic updates paused.');
          return;
        }
      }

      const { xml } = await generate();
      const result = await syncPobInFolder(folder, game, buildId, xml, explicitSave);
      if (!result.ok) {
        report(syncErrors[result.reason], true);
        onNotice({ kind: 'error', title: result.reason === 'write-failed' ? `${label} file sync failed` : `${label} file not overwritten`, detail: syncErrors[result.reason] });
        return;
      }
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
    }
    await saveDirectoryHandle(directory, game, 'pob');
    setFolder(directory);
    setPermission(access);
    report(access === 'granted' ? 'Folder connected. Save the XML to manage it.' : 'Grant access before saving the XML.');
  });

  const grant = () => {
    if (!folder) return;
    void run(async () => {
      const access = await ensurePermission(folder);
      setPermission(access);
      report(access === 'granted' ? 'Folder access granted.' : 'Write access was not granted.', access !== 'granted');
    });
  };

  const forget = () => void run(async () => {
    generation.current += 1;
    await clearDirectoryHandle(game, 'pob');
    setFolder(null);
    setPermission('unknown');
    report('Folder forgotten. Your local XML was kept.');
  });

  const download = () => void run(async () => {
    const { xml } = await generate();
    downloadFilter(fileName, xml);
  });

  return (
    <div className="min-w-0">
      <PathOfBuildingPanel buildId={buildId} poe1Build={poe1Build} poe2Guide={poe2Guide} game={game} />
      {available && (
        <div className="mt-3 min-w-0 border-t border-ink-700 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">Local XML file</h3>
            <span className="rounded border border-ink-700 px-1.5 py-0.5 text-[10px] text-zinc-400">{label} · .xml</span>
          </div>
          <p className="mt-1 break-all font-mono text-[11px] text-zinc-300">{fileName}</p>
          <p role="status" className={`mt-1 text-[11px] leading-relaxed ${problem ? 'text-amber-300' : 'text-zinc-400'}`}>{status}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Choose the Builds folder in Path of Building, or download the XML and open it manually. Keep a separate copy for personal edits; changed files are never replaced automatically.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={download} disabled={busy}
              className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40">
              Download .xml
            </button>
            {supported && folder && (
              <button type="button" disabled={busy} className={buttonClass} onClick={() => void sync(true, true)}>Save to folder</button>
            )}
          </div>
          {supported ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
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
        </div>
      )}
    </div>
  );
}
