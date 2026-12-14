import { useEffect, useMemo, useRef, useState } from 'react';
import { STRICTNESS_LABELS_PUBLIC, STRICTNESS_ORDER, type Phase, type Strictness } from '../../core/filter/presets.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { FILTER_PREFIX, POE2_FILTER_PREFIX } from '../../core/site.ts';
import { backupName, filterUpdateKind, isOwnedFilterFile, parseFilterHeader, readFilterText, sameFileName, type FilterFileInfo } from '../../sync/file-system.ts';
import { loadWriteSnapshot } from '../../sync/handles.ts';
import { hashText } from '../../sync/snapshot.ts';
import { poe2PermissionHint } from '../../sync/poe2-file.ts';
import { APP_VERSION } from '../../version.ts';
import { downloadFilter } from '../download.ts';
import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';
import { asSelected, parseWizardHash, wizardHash, type WizardState } from '../wizard-state.ts';
import { encodePoe2CandidateHash, type Poe2Phase } from '../poe2/candidate-state.ts';
import { compileLocalPoe2Filter, POE2_LOCAL_BUILDS, POE2_LOCAL_CATALOGUE_IDS, POE2_PRESET_VERSION } from '../poe2/local-candidate.ts';
import { parsePoe2FilterMetadata } from '../poe2/filter-metadata.ts';
import { downloadValidatedPoe2Artifact } from '../poe2/download.ts';
import { useFiltersFolder } from '../save/useFiltersFolder.ts';
import { usePoe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import FolderSyncPanel, { type FolderSyncState } from '../save/FolderSyncPanel.tsx';
import type { SyncNotice } from '../save/SyncToast.tsx';
import { filterBelongsToGuide, filterNeedsContentCheck, generatePoe1BuildFilter, poe1BuildFilterState, poe2BuildFilterState, recommendedFilterPhase, recommendedStrictness, type GuidePhase } from './build-filter-files.ts';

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
  const [phaseOverride, setPhaseOverride] = useState<P>();
  const [strictnessOverride, setStrictnessOverride] = useState<Strictness>();
  return {
    phase: phaseOverride ?? phase,
    strictness: strictnessOverride ?? strictness,
    setPhase: setPhaseOverride,
    setStrictness: setStrictnessOverride,
  };
}

function FilterControls<P extends Phase | Poe2Phase>({ phases, choice, recommended }: {
  phases: readonly P[];
  choice: ReturnType<typeof useFilterChoice<P>>;
  recommended: { phase: P; strictness: Strictness };
}) {
  const style = 'mt-1 w-full min-w-0 rounded border border-ink-600 bg-ink-900/60 px-2 py-1.5 text-xs text-zinc-200';
  return (
    <>
      <div className="mt-2 grid max-w-md grid-cols-2 gap-2">
        <label className="min-w-0 text-[11px] text-zinc-400">
          Progression
          <select className={style} value={choice.phase} onChange={(event) => choice.setPhase(event.target.value as P)}>
            {phases.map((phase) => <option key={phase} value={phase}>{PHASE_LABELS[phase]}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-[11px] text-zinc-400">
          Strictness
          <select className={style} value={choice.strictness} onChange={(event) => choice.setStrictness(event.target.value as Strictness)}>
            {STRICTNESS_ORDER.map((id) => <option key={id} value={id}>{STRICTNESS_LABELS_PUBLIC[id]}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1 text-[10px] text-zinc-400"><span>For this checkpoint: {PHASE_LABELS[recommended.phase]} · {STRICTNESS_LABELS_PUBLIC[recommended.strictness]}</span>
        <button type="button" className="text-gold-300 underline underline-offset-2" onClick={() => { choice.setPhase(undefined); choice.setStrictness(undefined); }}>Use recommendation</button>
      </p>
    </>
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
  return { owned, pending, problems };
}

function FilterStatus({ fileName, owned, pending, problems, folder }: {
  fileName: string;
  owned: FilterFileInfo[];
  pending: FilterFileInfo[];
  problems: FilterFileInfo[];
  folder: FolderSyncState;
}) {
  const saved = owned.find((file) => sameFileName(file.name, fileName));
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
      <span className="min-w-0 break-all font-mono text-zinc-300">{fileName}</span>
      <span className="flex flex-wrap items-center gap-1.5" role="status">
        {!folder.handle ? <span className="text-zinc-500">Not saved locally</span> :
          folder.permission !== 'granted' ? <StoredFileBadge status="problem">Permission needed</StoredFileBadge> :
          !saved ? <span className="text-zinc-500">Not saved locally</span> :
          problems.includes(saved) ? <StoredFileBadge status="problem">Needs attention</StoredFileBadge> :
          pending.includes(saved) ? <StoredFileBadge status="outdated">Update available</StoredFileBadge> :
          <StoredFileBadge status="current">Saved locally</StoredFileBadge>}
        {owned.length > 0 && <span className="text-zinc-500">{owned.length} guide filter{owned.length === 1 ? '' : 's'} in folder</span>}
      </span>
    </div>
  );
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
        const current = await readFilterText(handle, file.name);
        if (!current || !filterBelongsToGuide({ ...file, ...parseFilterHeader(current) }, game, buildId)) continue;
        const backup = await readFilterText(handle, backupName(file.name));
        if (backup !== null) {
          const info = { ...file, ...parseFilterHeader(backup) };
          if (isOwnedFilterFile(info, game) && !filterBelongsToGuide(info, game, buildId)) continue;
        }
        names.push(file.name);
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

function Poe1Files(props: Props) {
  const folder = useFiltersFolder();
  const recommendation = { phase: recommendedFilterPhase('poe1', props.recommendedPhase), strictness: recommendedStrictness(props.recommendedPhase) };
  const choice = useFilterChoice(recommendation.phase, recommendation.strictness);
  const state = useMemo(() => poe1BuildFilterState(props.buildId, choice.phase, choice.strictness), [props.buildId, choice.phase, choice.strictness]);
  const filter = useMemo(() => state && generatePoe1BuildFilter(state), [state]);
  const [notice, setNotice] = useState('');
  const sync = useBuildFilterSync({
    ...props, folder, presetVersion: PRESET_VERSION,
    updateFile: async (file) => {
      const snapshot = await loadWriteSnapshot(file.name);
      if (!snapshot || snapshot.selection.mode !== 'build' || snapshot.selection.buildId !== props.buildId || !file.selection) return filterUpdateKind(file, APP_VERSION, PRESET_VERSION) ? 'skipped' : 'current';
      const parsed = parseWizardHash(file.selection);
      const saved = snapshot.selection as Partial<WizardState>;
      // The exact state from the writing snapshot may include section choices;
      // the header is authoritative for the old phase, strictness and theme.
      const state = { ...parsed, ...saved, mode: 'build' as const };
      if (wizardHash(state) !== file.selection) return 'skipped';
      const generated = generatePoe1BuildFilter(state, snapshot.rules);
      if (hashText(generated.text) === snapshot.textHash) return 'current';
      return (await folder.autoWrite({ fileName: file.name, text: generated.text, selection: snapshot.selection, rules: snapshot.rules, dirty: false, imported: false })).ok ? 'updated' : 'skipped';
    },
  });
  if (!filter || !state) return <p className="mt-2 text-xs text-zinc-400">This guide has no build-specific filter.</p>;
  const write = async (name: string) => {
    if (folder.permission !== 'granted') { setNotice('Grant access before saving.'); return; }
    try {
      if (!await confirmFilterReplacement(folder.handle, name, filter.text)) return;
      const result = await folder.write(name, filter.text, { source: { selection: asSelected(state), rules: [] } });
      setNotice(result.message);
    } catch { setNotice('Could not write the filter. Check folder access.'); }
  };
  return <>
    <FilterStatus fileName={filter.fileName} folder={folder} {...sync} />
    <FilterControls phases={['leveling', 'endgame'] as const} choice={choice} recommended={recommendation} />
    <FolderSyncPanel compact title="Filters folder" folder={folder} fileName={filter.fileName} autoFileName={filter.fileName} fileNamePrefix={FILTER_PREFIX} fileNameSuffix=".filter"
      downloadLabel="Download .filter" onDownload={() => downloadFilter(filter.fileName, filter.text)} writeLabel="Save to folder" onWrite={() => void write(filter.fileName)}
      className="mt-2" extraActions={<>
        <ClearGuideFilters game={props.game} buildId={props.buildId} folder={folder} files={sync.owned} onStatus={setNotice} />
        <a className="self-center text-[11px] text-gold-300 underline underline-offset-2" href={`./filter.html#${wizardHash(state)}`}>Advanced filter customization</a>
      </>} />
    {notice && <p className="mt-2 text-[11px] text-zinc-300" role="status">{notice}</p>}
  </>;
}

function Poe2Files(props: Props) {
  const folder = usePoe2FiltersFolder();
  const recommendation = { phase: recommendedFilterPhase('poe2', props.recommendedPhase), strictness: recommendedStrictness(props.recommendedPhase) };
  const choice = useFilterChoice(recommendation.phase, recommendation.strictness);
  const state = useMemo(() => poe2BuildFilterState(props.buildId, choice.phase, choice.strictness), [props.buildId, choice.phase, choice.strictness]);
  const compiled = useMemo(() => state && compileLocalPoe2Filter({ state, rules: [] }), [state]);
  const [notice, setNotice] = useState('');
  const sync = useBuildFilterSync({
    ...props, folder, presetVersion: POE2_PRESET_VERSION,
    updateFile: async (file) => {
      if (!folder.handle || !POE2_LOCAL_CATALOGUE_IDS || !file.selection) return 'skipped';
      const snapshot = await loadWriteSnapshot(file.name, 'poe2');
      if (!snapshot) return filterUpdateKind(file, APP_VERSION, POE2_PRESET_VERSION) ? 'skipped' : 'current';
      const text = await readFilterText(folder.handle, file.name);
      if (text === null || parseFilterHeader(text).selection !== file.selection || hashText(text) !== snapshot.textHash) return 'skipped';
      const metadata = parsePoe2FilterMetadata(text, { ...POE2_LOCAL_CATALOGUE_IDS, builds: POE2_LOCAL_BUILDS.map((build) => build.id) });
      if (!metadata || encodePoe2CandidateHash(metadata.state).slice(1) !== file.selection || metadata.state.mode !== 'build' || metadata.state.buildId !== props.buildId) return 'skipped';
      const generated = compileLocalPoe2Filter({ state: metadata.state, rules: metadata.rules });
      if (!generated.ok) return 'skipped';
      if (hashText(generated.artifact.text) === snapshot.textHash) return 'current';
      const result = await folder.autoWrite({ artifact: { ...generated.artifact, fileName: file.name }, selection: file.selection, dirty: false, checkContent: true });
      return result.ok ? 'updated' : result.reason === 'up-to-date' ? 'current' : 'skipped';
    },
  });
  if (!compiled?.ok || !state) return <p className="mt-2 text-xs text-zinc-400">This guide has no validated build-specific filter.</p>;
  const artifact = compiled.artifact;
  const write = async (name: string) => {
    if (folder.permission !== 'granted') { setNotice('Grant access before saving.'); return; }
    try {
      if (!await confirmFilterReplacement(folder.handle, name, artifact.text)) return;
      const result = await folder.write(artifact, name);
      setNotice(result.message);
    } catch { setNotice('Could not write the filter. Check folder access.'); }
  };
  return <>
    <FilterStatus fileName={artifact.fileName} folder={folder} {...sync} />
    <FilterControls phases={['campaign', 'maps', 'endgame'] as const} choice={choice} recommended={recommendation} />
    <FolderSyncPanel compact title="Filters folder" folder={folder} fileName={artifact.fileName} autoFileName={artifact.fileName} fileNamePrefix={POE2_FILTER_PREFIX} fileNameSuffix=".filter"
      downloadLabel="Download .filter" onDownload={() => setNotice(downloadValidatedPoe2Artifact(artifact).message)} writeLabel="Save to folder" onWrite={() => void write(artifact.fileName)}
      permissionHint={poe2PermissionHint(folder.platform)} className="mt-2" extraActions={<>
        <ClearGuideFilters game={props.game} buildId={props.buildId} folder={folder} files={sync.owned} onStatus={setNotice} />
        <a className="self-center text-[11px] text-gold-300 underline underline-offset-2" href={`./filter.html?game=poe2${encodePoe2CandidateHash(state)}`}>Advanced filter customization</a>
      </>} />
    {notice && <p className="mt-2 text-[11px] text-zinc-300" role="status">{notice}</p>}
  </>;
}

export default function BuildFilterFiles(props: Props) {
  return <section id="filter" aria-labelledby="filter-title" className="min-w-0">
    <h3 id="filter-title" className="text-sm font-semibold tracking-tight text-white">Recommended loot filter</h3>
    {props.game === 'poe2' ? <Poe2Files key={props.buildId} {...props} /> : <Poe1Files key={props.buildId} {...props} />}
  </section>;
}
