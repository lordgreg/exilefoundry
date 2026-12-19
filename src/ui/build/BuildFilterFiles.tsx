import { useEffect, useMemo, useRef, useState } from 'react';
import { STRICTNESS_LABELS_PUBLIC, STRICTNESS_ORDER, type Phase, type Strictness } from '../../core/filter/presets.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { FILTER_PREFIX, POE2_FILTER_PREFIX } from '../../core/site.ts';
import { backupName, filterUpdateKind, isOwnedFilterFile, parseFilterHeader, readFilterText, sameFileName, type FilterFileInfo } from '../../sync/file-system.ts';
import { loadWriteSnapshot } from '../../sync/handles.ts';
import { hashText, headerMatchesSnapshot, type WriteSnapshot } from '../../sync/snapshot.ts';
import { poe2PermissionHint } from '../../sync/poe2-file.ts';
import { APP_VERSION } from '../../version.ts';
import { downloadFilter } from '../download.ts';
import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';
import ManagedFileStatus, { type ManagedFileStatusKind } from './ManagedFileStatus.tsx';
import { asSelected, parseWizardHash, wizardHash, type WizardState } from '../wizard-state.ts';
import { encodePoe2CandidateHash, type Poe2Phase } from '../poe2/candidate-state.ts';
import { compileLocalPoe2Filter, POE2_LOCAL_BUILDS, POE2_LOCAL_CATALOGUE_IDS, POE2_PRESET_VERSION } from '../poe2/local-candidate.ts';
import { parsePoe2FilterMetadata } from '../poe2/filter-metadata.ts';
import { downloadValidatedPoe2Artifact } from '../poe2/download.ts';
import { useFiltersFolder } from '../save/useFiltersFolder.ts';
import { usePoe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import FolderSyncPanel, { type FolderSyncState } from '../save/FolderSyncPanel.tsx';
import type { SyncNotice } from '../save/SyncToast.tsx';
import { getBuildEntry } from '../../compiled-data/builds.ts';
import { filterBelongsToGuide, filterNeedsContentCheck, generatePoe1BuildFilter, poe1BuildFilterState, poe2BuildFilterState, recommendedFilterPhase, recommendedStrictness, type GuidePhase } from './build-filter-files.ts';
import { collectPoe1CustomFilters, collectPoe2CustomFilters, type GuideCustomFilter } from './custom-filters.ts';
import GuideCustomFilters from './GuideCustomFilters.tsx';

interface Props {
  game: 'poe1' | 'poe2';
  buildId: string;
  recommendedPhase: GuidePhase;
  autoUpdate: boolean;
  syncRequest: number;
  onNotice: (notice: SyncNotice) => void;
}

const PHASE_LABELS = { leveling: 'Campaign / early maps', campaign: 'Campaign', maps: 'Mapping', endgame: 'Endgame' };

function useFilterChoice<P extends Phase | Poe2Phase>(phase: P, strictness: Strictness) {
  const [phaseOverride, setPhaseOverride] = useState<P[]>();
  const [strictnessOverride, setStrictnessOverride] = useState<Strictness>();
  const phases = useMemo(() => phaseOverride ?? [phase], [phaseOverride, phase]);
  return {
    phases,
    strictness: strictnessOverride ?? strictness,
    setPhases: setPhaseOverride,
    setStrictness: setStrictnessOverride,
  };
}

const PHASE_HINTS = {
  leveling: 'Acts to early maps',
  campaign: 'Acts 1–3',
  maps: 'Maps T1+',
  endgame: 'Maps T1+',
} as const;

function FilterControls<P extends Phase | Poe2Phase>({ phases, choice, recommended, disabled }: {
  phases: readonly P[];
  choice: ReturnType<typeof useFilterChoice<P>>;
  recommended: { phase: P; strictness: Strictness };
  disabled: boolean;
}) {
  const poe2 = phases.some((phase) => (phase as string) === 'campaign');
  const hint = (phase: P) =>
    poe2 && phase === 'endgame' ? 'Pinnacle targets' : PHASE_HINTS[phase];
  const togglePhase = (phase: P) => {
    choice.setPhases((current) => {
      const next = new Set(current ?? [recommended.phase]);
      if (next.has(phase)) next.delete(phase);
      else next.add(phase);
      return phases.filter((entry) => next.has(entry));
    });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_1.1fr]">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">Progression</legend>
        <div className={`mt-1.5 grid gap-1.5 ${phases.length === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
          {phases.map((phase) => {
            const selected = choice.phases.includes(phase);
            return (
              <button
                key={phase}
                type="button"
                aria-pressed={selected}
                onClick={() => togglePhase(phase)}
                className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'border-gold-400/60 bg-gold-400/10' : 'border-ink-700 bg-ink-900/50 hover:border-ink-600'}`}
              >
                <span className={`flex items-center gap-1.5 text-[11px] font-medium ${selected ? 'text-gold-100' : 'text-zinc-300'}`}>
                  <span className={`grid size-3.5 place-items-center rounded-sm border text-[9px] ${selected ? 'border-gold-400/80 bg-gold-400/20 text-gold-100' : 'border-ink-600'}`}>
                    {selected ? '✓' : ''}
                  </span>
                  {PHASE_LABELS[phase]}
                </span>
                <span className="mt-0.5 pl-5 text-[10px] text-zinc-500">{hint(phase)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">Strictness</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {STRICTNESS_ORDER.map((id) => {
            const selected = choice.strictness === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => choice.setStrictness(id)}
                className={`rounded-lg border px-2 py-2 text-center text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'border-gold-400/60 bg-gold-400/10 font-medium text-gold-100' : 'border-ink-700 bg-ink-900/50 text-zinc-400 hover:border-ink-600 hover:text-zinc-200'}`}
              >
                {STRICTNESS_LABELS_PUBLIC[id]}
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-zinc-500">
          <span>
            Checkpoint recommends{' '}
            <span className="text-zinc-300">{PHASE_LABELS[recommended.phase]} · {STRICTNESS_LABELS_PUBLIC[recommended.strictness]}</span>.
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => { choice.setPhases(undefined); choice.setStrictness(undefined); }}
            className="text-gold-300 underline underline-offset-2 disabled:opacity-40"
          >
            Use recommendation
          </button>
        </p>
      </fieldset>
    </div>
  );
}

function useBuildFilterSync({
  game, buildId, autoUpdate, syncRequest, onNotice, folder, presetVersion, updateFile,
}: Props & {
  folder: Omit<FolderSyncState, 'files'> & { files: FilterFileInfo[] };
  presetVersion: string;
  updateFile: (file: FilterFileInfo) => Promise<'updated' | 'current' | 'skipped'>;
}) {
  const attempted = useRef(new Set<string>());
  const lastFolder = useRef(folder.handle);
  const lastManual = useRef(syncRequest);
  const running = useRef(false);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const owned = folder.files.filter((file) => filterBelongsToGuide(file, game, buildId));
  const pending = owned.filter((file) => filterUpdateKind(file, APP_VERSION, presetVersion));
  // A build profile can change without a new app or global preset version.
  // Check same-version snapshots as well; never downgrade a newer release.
  const candidates = owned.filter((file) => filterNeedsContentCheck(file, game, presetVersion));
  useEffect(() => {
    if (lastFolder.current !== folder.handle) {
      lastFolder.current = folder.handle;
      attempted.current.clear();
      setFailed(new Set());
    }
    const manual = syncRequest !== lastManual.current;
    if (running.current || folder.busy) return;
    if (manual) {
      lastManual.current = syncRequest;
      attempted.current.clear();
    }
    if (!autoUpdate && !manual) return;
    if (!folder.handle || folder.permission !== 'granted') {
      if (manual) onNotice({ kind: 'error', title: 'Filter not synced', detail: folder.handle ? 'Grant access to the filters folder before syncing.' : 'Connect a filters folder to manage local filters.' });
      return;
    }
    const key = (file: FilterFileInfo) => `${file.name}:${file.appVersion}:${file.presetVersion}:${file.modified}`;
    const targets = candidates.filter((file) => !attempted.current.has(key(file)));
    if (!targets.length) {
      if (manual) onNotice({ kind: 'success', title: 'Filter sync checked', detail: owned.length ? 'No saved filters for this build need an update.' : 'No filters for this build are saved in the connected folder.' });
      return;
    }
    running.current = true;
    setChecking(true);
    for (const file of targets) attempted.current.add(key(file));
    void (async () => {
      const updated: string[] = [];
      const skipped: string[] = [];
      for (const file of targets) {
        try {
          const result = await updateFile(file);
          if (result === 'updated') updated.push(file.name);
          else if (result === 'skipped') skipped.push(file.name);
        } catch {
          skipped.push(file.name);
        }
      }
      running.current = false;
      setChecking(false);
      setFailed((recent) => {
        const next = new Set(recent);
        for (const file of targets) next.delete(key(file));
        for (const file of targets) if (skipped.includes(file.name)) next.add(key(file));
        return next;
      });
      if (skipped.length) {
        onNotice({ kind: 'error', title: 'Some filters could not be synced', detail: `${updated.length} updated. Left untouched: ${skipped.join(', ')}. Check the original filters on the Filter page.` });
      } else if (updated.length) {
        onNotice({ kind: 'success', title: 'Filters synced', detail: updated.join(', ') });
      } else if (manual) {
        onNotice({ kind: 'success', title: 'Filter sync checked', detail: 'No saved filters for this build need an update.' });
      }
    })();
  }, [autoUpdate, syncRequest, folder.handle, folder.permission, folder.busy, folder.files, candidates, updateFile, onNotice]);
  const problems = owned.filter((file) => failed.has(`${file.name}:${file.appVersion}:${file.presetVersion}:${file.modified}`));
  return { owned, pending, problems, checking };
}

type ManagedStatus = ManagedFileStatusKind;
type FilterArtifact = { fileName: string; text: string };

function regeneratePoe1Original(buildId: string, selection: string, snapshot: WriteSnapshot) {
  const saved = snapshot.selection as Partial<WizardState>;
  if (saved.mode !== 'build' || saved.buildId !== buildId) return null;
  // The snapshot includes exact section choices and custom rules; the old
  // header proves that the phase, strictness, name and theme still match.
  const state = { ...parseWizardHash(selection), ...saved, mode: 'build' as const };
  return wizardHash(state) === selection ? generatePoe1BuildFilter(state, snapshot.rules) : null;
}

function regeneratePoe2Original(buildId: string, selection: string, text: string) {
  if (!POE2_LOCAL_CATALOGUE_IDS) return null;
  const metadata = parsePoe2FilterMetadata(text, { ...POE2_LOCAL_CATALOGUE_IDS, builds: POE2_LOCAL_BUILDS.map((build) => build.id) });
  if (!metadata || encodePoe2CandidateHash(metadata.state).slice(1) !== selection || metadata.state.mode !== 'build' || metadata.state.buildId !== buildId) return null;
  const generated = compileLocalPoe2Filter({ state: metadata.state, rules: metadata.rules });
  return generated.ok ? generated.artifact : null;
}

async function inspectSelectedFilter(
  game: Props['game'], buildId: string, handle: FileSystemDirectoryHandle, file: FilterArtifact,
): Promise<ManagedStatus> {
  const text = await readFilterText(handle, file.fileName);
  if (text === null) return 'missing';
  if (text === file.text) return 'current';
  const header = parseFilterHeader(text);
  const local = { ...header, name: file.fileName, modified: 0, size: text.length };
  if (!filterBelongsToGuide(local, game, buildId) || !header.selection) return 'problem';
  // A reused name may have belonged to a different phase, strictness or theme.
  if (header.selection !== parseFilterHeader(file.text).selection) return 'problem';
  const snapshot = await loadWriteSnapshot(file.fileName, game);
  if (!snapshot || hashText(text) !== snapshot.textHash || !headerMatchesSnapshot(snapshot, header)) return 'problem';
  const presetVersion = game === 'poe2' ? POE2_PRESET_VERSION : PRESET_VERSION;
  if (!filterNeedsContentCheck(local, game, presetVersion)) return 'problem';
  const generated = game === 'poe1'
    ? regeneratePoe1Original(buildId, header.selection, snapshot)
    : regeneratePoe2Original(buildId, header.selection, text);
  if (!generated) return 'problem';
  return generated.text === text ? 'current' : 'outdated';
}

function useSelectedFilterStatus(
  game: Props['game'], buildId: string, files: FilterArtifact[], folder: FolderSyncState, busy: boolean,
) {
  const [results, setResults] = useState<{ handle: FileSystemDirectoryHandle; files: FilterArtifact[]; listed: FolderSyncState['files']; statuses: Map<string, ManagedStatus> }>();
  useEffect(() => {
    if (!folder.handle || folder.permission !== 'granted' || busy || !files.length) {
      setResults(undefined);
      return;
    }
    let active = true;
    setResults(undefined);
    const handle = folder.handle;
    Promise.all(files.map(async (file): Promise<[string, ManagedStatus]> => {
      try { return [file.fileName, await inspectSelectedFilter(game, buildId, handle, file)]; }
      catch { return [file.fileName, 'problem']; }
    })).then((entries) => {
      if (active) setResults({ handle, files, listed: folder.files, statuses: new Map(entries) });
    });
    return () => { active = false; };
  }, [game, buildId, files, folder.handle, folder.permission, folder.files, busy]);
  const statuses = !busy && results?.handle === folder.handle && results.files === files && results.listed === folder.files
    ? results.statuses : new Map<string, ManagedStatus>();
  const status: ManagedStatus = !files.length ? 'unavailable' : busy ? 'checking' : !folder.handle ? 'disconnected'
    : folder.permission !== 'granted' ? 'permission'
    : statuses.size !== files.length ? 'checking'
    : [...statuses.values()].includes('problem') ? 'problem'
    : [...statuses.values()].includes('outdated') ? 'outdated'
    : [...statuses.values()].includes('missing') ? 'missing' : 'current';
  return { status, statuses };
}

function FilterRowHeader() {
  return <div className="flex flex-wrap items-start justify-between gap-2">
    <div>
      <h3 id="filter-title" className="text-sm font-semibold tracking-tight text-white">Recommended loot filter</h3>
      <p className="mt-0.5 text-[11px] text-zinc-400">Pick the guide preset settings.</p>
    </div>
    <span className="inline-flex items-center gap-1 rounded-full border border-ink-600 px-2 py-1 text-[10px] text-zinc-400">Guide default</span>
  </div>;
}

function FilterActionStatus({ status, enabled, locked, folder, onDownload, onSave }: {
  status: ManagedStatus; enabled: boolean; locked: boolean; folder: FolderSyncState; onDownload: () => void; onSave: () => void;
}) {
  const action = !folder.handle ? onDownload : folder.permission !== 'granted' ? folder.grant : onSave;
  const actionLabel = !folder.handle ? 'Download selected filters' : folder.permission !== 'granted' ? 'Grant filters folder access' : 'Save selected filters to folder';
  return <ManagedFileStatus status={enabled ? status : 'unavailable'} onAction={() => void action()} actionLabel={actionLabel} disabled={!enabled || locked || status === 'checking'} />;
}

function FilterStatus({ fileName, owned, pending, problems, folder, verified, onDelete, deleteDisabled }: {
  fileName: string;
  owned: FilterFileInfo[];
  pending: FilterFileInfo[];
  problems: FilterFileInfo[];
  folder: FolderSyncState;
  verified?: ManagedStatus;
  onDelete?: (file: FilterFileInfo) => void;
  deleteDisabled?: boolean;
}) {
  const saved = owned.find((file) => sameFileName(file.name, fileName));
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
      <span className="min-w-0 break-all font-mono text-zinc-300">{fileName}</span>
      <span className="flex flex-wrap items-center gap-1.5" role="status">
        {!folder.handle ? <span className="text-zinc-500">Not saved locally</span> :
          folder.permission !== 'granted' ? <StoredFileBadge status="problem">Permission needed</StoredFileBadge> :
          verified === 'checking' ? <span className="text-zinc-500">Checking…</span> :
          verified === 'current' ? <StoredFileBadge status="current">Saved locally</StoredFileBadge> :
          verified === 'outdated' ? <StoredFileBadge status="outdated">Update available</StoredFileBadge> :
          verified === 'problem' ? <StoredFileBadge status="problem">Needs attention</StoredFileBadge> :
          verified === 'missing' ? <span className="text-zinc-500">Not saved locally</span> :
          !saved ? <span className="text-zinc-500">Not saved locally</span> :
          problems.includes(saved) ? <StoredFileBadge status="problem">Needs attention</StoredFileBadge> :
          pending.includes(saved) ? <StoredFileBadge status="outdated">Update available</StoredFileBadge> :
          <StoredFileBadge status="current">Saved locally</StoredFileBadge>}
      </span>
      {saved && onDelete && <button type="button" onClick={() => onDelete(saved)} disabled={deleteDisabled}
        aria-label={`Delete ${fileName}`}
        className="rounded border border-ink-600 px-1.5 py-0.5 text-[10px] text-red-300 hover:border-red-400/50 disabled:opacity-40">Delete</button>}
    </div>
  );
}

function FilterFileList({ names, sync, folder, statuses, onDelete }: {
  names: string[];
  sync: ReturnType<typeof useBuildFilterSync>;
  statuses: Map<string, ManagedStatus>;
  folder: FolderSyncState;
  onDelete: (file: FilterFileInfo) => void;
}) {
  const otherSaved = sync.owned.filter((file) => !names.some((name) => sameFileName(file.name, name)));
  const deleteDisabled = folder.busy || folder.permission !== 'granted';
  return <div className="mt-2">
    {names.length ? <ul aria-label="Selected filter files" className="space-y-1">
      {names.map((name) => <li key={name}><FilterStatus fileName={name} folder={folder} verified={statuses.get(name) ?? 'checking'} onDelete={onDelete} deleteDisabled={deleteDisabled} {...sync} /></li>)}
    </ul> : <p className="text-[11px] text-zinc-500">Select at least one progression phase to download or save.</p>}
    {otherSaved.length > 0 && <details className="mt-1 text-[11px] text-zinc-500">
      <summary className="cursor-pointer">Other saved filters for this guide ({otherSaved.length})</summary>
      <ul className="space-y-1">
        {otherSaved.map((file) => <li key={file.name}><FilterStatus fileName={file.name} folder={folder} onDelete={onDelete} deleteDisabled={deleteDisabled} {...sync} /></li>)}
      </ul>
    </details>}
  </div>;
}

async function isGuideFilterSafeToDelete(handle: FileSystemDirectoryHandle, game: Props['game'], buildId: string, file: FilterFileInfo) {
  const current = await readFilterText(handle, file.name);
  if (!current || !filterBelongsToGuide({ ...file, ...parseFilterHeader(current) }, game, buildId)) return false;
  const backup = await readFilterText(handle, backupName(file.name));
  if (backup !== null) {
    const info = { ...file, ...parseFilterHeader(backup) };
    if (isOwnedFilterFile(info, game) && !filterBelongsToGuide(info, game, buildId)) return false;
  }
  return true;
}

async function deleteGuideFilter({ game, buildId, file, folder, onStatus }: {
  game: Props['game'];
  buildId: string;
  file: FilterFileInfo;
  folder: Omit<FolderSyncState, 'files'> & { remove: (names: string[]) => Promise<void> };
  onStatus: (message: string) => void;
}) {
  const handle = folder.handle;
  if (!handle) return;
  if (!window.confirm(`Remove ${file.name} and its ExileFoundry .bak copy from ${handle.name}?`)) return;
  try {
    if (!await isGuideFilterSafeToDelete(handle, game, buildId, file)) {
      onStatus('Filter was left untouched because its guide or backup no longer matched.');
      return;
    }
    await folder.remove([file.name]);
    onStatus('');
  } catch {
    onStatus('Could not remove the local filter. Check folder access.');
  }
}

function ClearGuideFilters({ game, buildId, folder, files, onStatus }: {
  game: Props['game'];
  buildId: string;
  folder: Omit<FolderSyncState, 'files'> & { remove: (names: string[]) => Promise<void> };
  files: FilterFileInfo[];
  onStatus: (message: string) => void;
}) {
  if (!folder.handle || !files.length) return null;
  async function clear() {
    const handle = folder.handle;
    if (!handle || !window.confirm(`Remove these ${files.length} filters for this guide from ${handle.name}, including their ExileFoundry-owned .bak copies?\n\n${files.map((file) => file.name).join('\n')}`)) return;
    try {
      // The listing can be stale. Re-check the build identity of the target
      // and its backup before giving the names to the existing folder remover.
      const names: string[] = [];
      for (const file of files) {
        if (await isGuideFilterSafeToDelete(handle, game, buildId, file)) names.push(file.name);
      }
      if (names.length) await folder.remove(names);
      onStatus(names.length < files.length ? 'Some filters were left untouched because their guide or backup no longer matched.' : '');
    } catch {
      onStatus('Could not clear local filters. Check folder access.');
    }
  }
  return <button type="button" disabled={folder.busy || folder.permission !== 'granted'} onClick={() => void clear()}
    className="rounded border border-ink-600 px-2 py-1 text-[11px] text-red-300 hover:border-red-400/50 disabled:opacity-40">Clear local files</button>;
}

async function confirmFilterReplacement(handle: FileSystemDirectoryHandle | null, fileName: string, text: string) {
  if (!handle) return false;
  const current = await readFilterText(handle, fileName);
  return current === null || current === text || window.confirm(`Replace ${fileName} with the recommended filter? The previous file is kept as a backup.`);
}

/** Batch writes stay sequential: each existing filter gets an explicit replacement
 * decision, and a declined or failed file cannot prevent the others from saving. */
function useBatchSave<T extends { fileName: string; text: string }>(
  folder: FolderSyncState,
  write: (file: T) => Promise<{ ok: boolean; message: string }>,
  setNotice: (message: string) => void,
) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function save(files: T[]) {
    if (lock.current || !files.length) return;
    if (folder.permission !== 'granted' || !folder.handle) { setNotice('Grant access before saving.'); return; }
    lock.current = true;
    setBusy(true);
    const saved: string[] = [];
    const skipped: string[] = [];
    const failed: string[] = [];
    try {
      for (const file of files) {
        try {
          if (!await confirmFilterReplacement(folder.handle, file.fileName, file.text)) {
            skipped.push(file.fileName);
            continue;
          }
          const result = await write(file);
          if (result.ok) saved.push(file.fileName);
          else failed.push(`${file.fileName}: ${result.message}`);
        } catch { failed.push(`${file.fileName}: Could not write; check folder access.`); }
      }
      setNotice([`Saved ${saved.length} of ${files.length} selected filters.`,
        skipped.length ? `Skipped: ${skipped.join(', ')}.` : '',
        failed.length ? `Failed: ${failed.join(' · ')}` : ''].filter(Boolean).join(' '));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, save };
}

function Poe1Files(props: Props) {
  const folder = useFiltersFolder();
  const recommendation = { phase: recommendedFilterPhase('poe1', props.recommendedPhase), strictness: recommendedStrictness(props.recommendedPhase) };
  const choice = useFilterChoice(recommendation.phase, recommendation.strictness);
  const files = useMemo(() => choice.phases.flatMap((phase) => {
    const state = poe1BuildFilterState(props.buildId, phase, choice.strictness);
    return state ? [{ ...generatePoe1BuildFilter(state), state }] : [];
  }), [props.buildId, choice.phases, choice.strictness]);
  const [notice, setNotice] = useState('');
  const batch = useBatchSave<typeof files[number]>(folder, (file) => folder.write(file.fileName, file.text, { source: { selection: asSelected(file.state), rules: [] } }), setNotice);
  const sync = useBuildFilterSync({
    ...props, folder: { ...folder, busy: folder.busy || batch.busy }, presetVersion: PRESET_VERSION,
    updateFile: async (file) => {
      const snapshot = await loadWriteSnapshot(file.name);
      if (!folder.handle || !file.selection) return 'skipped';
      if (!snapshot) {
        const text = await readFilterText(folder.handle, file.name);
        return text === generatePoe1BuildFilter(parseWizardHash(file.selection)).text ? 'current' : 'skipped';
      }
      const generated = regeneratePoe1Original(props.buildId, file.selection, snapshot);
      if (!generated) return 'skipped';
      if (hashText(generated.text) === snapshot.textHash) {
        const text = await readFilterText(folder.handle, file.name);
        return text === generated.text ? 'current' : 'skipped';
      }
      return (await folder.autoWrite({ fileName: file.name, text: generated.text, selection: snapshot.selection, rules: snapshot.rules, dirty: false, imported: false })).ok ? 'updated' : 'skipped';
    },
  });
  const first = files[0];
  const advancedState = first?.state ?? poe1BuildFilterState(props.buildId, recommendation.phase, choice.strictness);
  const advancedHref = advancedState ? `/filter.html#${wizardHash(advancedState)}` : '/filter.html';
  const locked = folder.busy || batch.busy || sync.checking;
  const uiFolder = { ...folder, busy: locked };
  const enabled = files.length > 0 && files.length === choice.phases.length;
  const { status, statuses } = useSelectedFilterStatus(props.game, props.buildId, files, folder, locked);
  const download = () => { for (const file of files) downloadFilter(file.fileName, file.text); if (files.length > 1) setNotice('Multiple downloads requested. Your browser may ask you to allow them.'); };
  const save = () => void batch.save(files);
  const removeFile = (file: FilterFileInfo) => void deleteGuideFilter({ game: props.game, buildId: props.buildId, file, folder: uiFolder, onStatus: setNotice });
  const customFilters = useMemo(
    () => collectPoe1CustomFilters({
      buildId: props.buildId,
      recommendedPhase: recommendation.phase,
      recommendedStrictness: recommendation.strictness,
    }),
    [props.buildId, recommendation.phase, recommendation.strictness],
  );
  const buildName = getBuildEntry(props.buildId)?.name ?? props.buildId;
  const downloadCustom = (entry: GuideCustomFilter) => {
    if (entry.game !== 'poe1') return;
    downloadFilter(entry.fileName, entry.artifact.text);
  };
  const saveCustom = (entry: GuideCustomFilter) => {
    if (entry.game !== 'poe1') return;
    if (!folder.handle || folder.permission !== 'granted') {
      setNotice('Grant filters folder access before saving.');
      return;
    }
    void folder.write(entry.fileName, entry.artifact.text, {
      confirmOverwrite: true,
      source: { selection: asSelected(entry.state), rules: entry.rules },
    }).then((result) => setNotice(result.message))
      .catch(() => setNotice('Could not write the filter. Check folder access.'));
  };
  return <>
    <FilterRowHeader />
    <div className="mt-2 rounded-lg border border-ink-700 bg-ink-950/40 p-3">
      <FilterControls phases={['leveling', 'endgame'] as const} choice={choice} recommended={recommendation} disabled={locked} />
      <div className="mt-3 border-t border-ink-700/70 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">Guide preset files</p>
          <FilterActionStatus status={status} enabled={enabled} locked={locked} folder={folder} onDownload={download} onSave={save} />
        </div>
        <FilterFileList names={files.map((file) => file.fileName)} folder={uiFolder} sync={sync} statuses={statuses} onDelete={removeFile} />
        {choice.phases.length > files.length && <p className="mt-1 text-[11px] text-red-300">This guide has no build-specific filter for the selected phase.</p>}
        <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">Saving over your custom file asks first and keeps a <span className="font-mono">.bak</span> backup.</p>
        <FolderSyncPanel compact statusActionsOnly title="Filters folder" folder={uiFolder} fileName={first?.fileName ?? ''} autoFileName={first?.fileName ?? ''} fileNamePrefix={FILTER_PREFIX} fileNameSuffix=".filter"
          downloadLabel={files.length > 1 ? `Download all (${files.length})` : 'Download .filter'} downloadDisabled={!enabled || locked}
          onDownload={download}
          writeLabel={files.length > 1 ? `Save all (${files.length}) to folder` : 'Save to folder'} writeDisabled={!enabled || locked} onWrite={save}
          className="mt-2 border-t border-ink-700/70 pt-2" extraActions={<>
            <ClearGuideFilters game={props.game} buildId={props.buildId} folder={uiFolder} files={sync.owned} onStatus={setNotice} />
          </>} footerActions={<>{advancedState && <a className="self-center text-[11px] text-gold-300 underline underline-offset-2" href={advancedHref}>Advanced filter customization{files.length > 1 ? ` (${PHASE_LABELS[advancedState.phase]})` : ''}</a>}
          </>} />
      </div>
    </div>
    <GuideCustomFilters
      game="poe1"
      buildName={buildName}
      filters={customFilters}
      advancedHref={advancedHref}
      folder={uiFolder}
      onDownload={downloadCustom}
      onSave={saveCustom}
    />
    {notice && <p className="mt-2 text-[11px] text-zinc-300" role="status">{notice}</p>}
  </>;
}

function Poe2Files(props: Props) {
  const folder = usePoe2FiltersFolder();
  const recommendation = { phase: recommendedFilterPhase('poe2', props.recommendedPhase), strictness: recommendedStrictness(props.recommendedPhase) };
  const choice = useFilterChoice(recommendation.phase, recommendation.strictness);
  const files = useMemo(() => choice.phases.flatMap((phase) => {
    const state = poe2BuildFilterState(props.buildId, phase, choice.strictness);
    const compiled = state && compileLocalPoe2Filter({ state, rules: [] });
    return state && compiled?.ok ? [{ ...compiled.artifact, state }] : [];
  }), [props.buildId, choice.phases, choice.strictness]);
  const [notice, setNotice] = useState('');
  const batch = useBatchSave<typeof files[number]>(folder, (file) => folder.write(file, file.fileName), setNotice);
  const sync = useBuildFilterSync({
    ...props, folder: { ...folder, busy: folder.busy || batch.busy }, presetVersion: POE2_PRESET_VERSION,
    updateFile: async (file) => {
      if (!folder.handle || !POE2_LOCAL_CATALOGUE_IDS || !file.selection) return 'skipped';
      const snapshot = await loadWriteSnapshot(file.name, 'poe2');

      const text = await readFilterText(folder.handle, file.name);
      if (text === null || parseFilterHeader(text).selection !== file.selection || (snapshot && hashText(text) !== snapshot.textHash)) return 'skipped';
      const generated = regeneratePoe2Original(props.buildId, file.selection, text);
      if (!generated) return 'skipped';
      if (generated.text === text) return 'current';
      if (!snapshot) return 'skipped';
      const result = await folder.autoWrite({ artifact: { ...generated, fileName: file.name }, selection: file.selection, dirty: false, checkContent: true });
      return result.ok ? 'updated' : result.reason === 'up-to-date' ? 'current' : 'skipped';
    },
  });
  const first = files[0];
  const advancedState = first?.state ?? poe2BuildFilterState(props.buildId, recommendation.phase, choice.strictness);
  const advancedHref = advancedState ? `/filter.html?game=poe2${encodePoe2CandidateHash(advancedState)}` : '/filter.html?game=poe2';
  const locked = folder.busy || batch.busy || sync.checking;
  const uiFolder = { ...folder, busy: locked };
  const enabled = files.length > 0 && files.length === choice.phases.length;
  const { status, statuses } = useSelectedFilterStatus(props.game, props.buildId, files, folder, locked);
  const download = () => {
    const results = files.map((file) => downloadValidatedPoe2Artifact(file));
    const failed = results.filter((result) => !result.ok);
    setNotice(failed.length ? failed.map((result) => result.message).join(' · ') :
      files.length > 1 ? 'Multiple downloads requested. Your browser may ask you to allow them.' : results[0]?.message ?? '');
  };
  const save = () => void batch.save(files);
  const removeFile = (file: FilterFileInfo) => void deleteGuideFilter({ game: props.game, buildId: props.buildId, file, folder: uiFolder, onStatus: setNotice });
  const customFilters = useMemo(
    () => collectPoe2CustomFilters({
      buildId: props.buildId,
      recommendedPhase: recommendation.phase,
      recommendedStrictness: recommendation.strictness,
    }),
    [props.buildId, recommendation.phase, recommendation.strictness],
  );
  const buildName = POE2_LOCAL_BUILDS.find((entry) => entry.id === props.buildId)?.name ?? props.buildId;
  const downloadCustom = (entry: GuideCustomFilter) => {
    if (entry.game !== 'poe2') return;
    const result = downloadValidatedPoe2Artifact(entry.artifact);
    setNotice(result.message);
  };
  const saveCustom = (entry: GuideCustomFilter) => {
    if (entry.game !== 'poe2') return;
    if (!folder.handle || folder.permission !== 'granted') {
      setNotice('Grant filters folder access before saving.');
      return;
    }
    void folder.write(entry.artifact, entry.fileName).then((result) => setNotice(result.message))
      .catch(() => setNotice('Could not write the filter. Check folder access.'));
  };
  return <>
    <FilterRowHeader />
    <div className="mt-2 rounded-lg border border-ink-700 bg-ink-950/40 p-3">
      <FilterControls phases={['campaign', 'maps', 'endgame'] as const} choice={choice} recommended={recommendation} disabled={locked} />
      <div className="mt-3 border-t border-ink-700/70 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">Guide preset files</p>
          <FilterActionStatus status={status} enabled={enabled} locked={locked} folder={folder} onDownload={download} onSave={save} />
        </div>
        <FilterFileList names={files.map((file) => file.fileName)} folder={uiFolder} sync={sync} statuses={statuses} onDelete={removeFile} />
        {choice.phases.length > files.length && <p className="mt-1 text-[11px] text-red-300">This guide has no validated build-specific filter for the selected phase.</p>}
        <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">Saving over your custom file asks first and keeps a <span className="font-mono">.bak</span> backup.</p>
        <FolderSyncPanel compact statusActionsOnly title="Filters folder" folder={uiFolder} fileName={first?.fileName ?? ''} autoFileName={first?.fileName ?? ''} fileNamePrefix={POE2_FILTER_PREFIX} fileNameSuffix=".filter"
          downloadLabel={files.length > 1 ? `Download all (${files.length})` : 'Download .filter'} downloadDisabled={!enabled || locked}
          onDownload={download}
          writeLabel={files.length > 1 ? `Save all (${files.length}) to folder` : 'Save to folder'} writeDisabled={!enabled || locked} onWrite={save}
          permissionHint={poe2PermissionHint(folder.platform)} className="mt-2 border-t border-ink-700/70 pt-2" extraActions={<>
            <ClearGuideFilters game={props.game} buildId={props.buildId} folder={uiFolder} files={sync.owned} onStatus={setNotice} />
          </>} footerActions={<>{advancedState && <a className="self-center text-[11px] text-gold-300 underline underline-offset-2" href={advancedHref}>Advanced filter customization{files.length > 1 ? ` (${PHASE_LABELS[advancedState.phase]})` : ''}</a>}
          </>} />
      </div>
    </div>
    <GuideCustomFilters
      game="poe2"
      buildName={buildName}
      filters={customFilters}
      advancedHref={advancedHref}
      folder={uiFolder}
      onDownload={downloadCustom}
      onSave={saveCustom}
    />
    {notice && <p className="mt-2 text-[11px] text-zinc-300" role="status">{notice}</p>}
  </>;
}

export default function BuildFilterFiles(props: Props) {
  return <section id="filter" aria-labelledby="filter-title" className="min-w-0">
    {props.game === 'poe2' ? <Poe2Files key={props.buildId} {...props} /> : <Poe1Files key={props.buildId} {...props} />}
  </section>;
}
