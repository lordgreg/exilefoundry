import { useEffect } from 'react';
import type { SyncNotice } from '../save/SyncToast.tsx';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import { FILTER_PREFIX } from '../../core/site.ts';
import { poe2BuildPlannerPermissionHint } from '../../sync/platform.ts';
import FolderSyncPanel from '../save/FolderSyncPanel.tsx';
import SyncToast from '../save/SyncToast.tsx';
import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';
import { BuildPlannerStats, BuildPlannerStatus } from './buildPlanner/shared.tsx';
import { useBuildPlannerExport } from './buildPlanner/useBuildPlannerExport.ts';

/** Native PoE 2 export: the whole guide as the game's .build file. */
export default function BuildPlannerExport({
  guide, autoUpdate = true, syncRequest = 0, onNotice,
}: {
  guide: Poe2Guide;
  autoUpdate?: boolean;
  syncRequest?: number;
  onNotice?: (notice: SyncNotice) => void;
}) {
  const state = useBuildPlannerExport(guide, autoUpdate, syncRequest);
  useEffect(() => {
    if (state.autoSync && onNotice) onNotice(state.autoSync);
  }, [state.autoSync, onNotice]);
  const { preview, folder, fileStatus } = state;
  const managed = fileStatus === 'current' || fileStatus === 'outdated';

  return (
    <section
      id="build-planner"
      aria-labelledby="build-planner-title"
      className="min-w-0 scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="build-planner-title" className="text-sm font-semibold text-white">
          Build Planner
        </h3>
        <span className="text-[11px] text-zinc-400" role="status">
          {!preview.ok ? <StoredFileBadge status="problem">Unavailable</StoredFileBadge>
            : !folder.handle ? 'Not connected'
            : folder.permission !== 'granted' ? <StoredFileBadge status="problem">Permission needed</StoredFileBadge>
            : fileStatus === 'checking' ? 'Checking…'
            : fileStatus === 'not-saved' ? 'Not saved locally'
            : fileStatus === 'problem' ? <StoredFileBadge status="problem">Changed or untracked</StoredFileBadge>
            : fileStatus === 'outdated' ? <StoredFileBadge status="outdated">Update available</StoredFileBadge>
            : <StoredFileBadge status="current">Up to date</StoredFileBadge>}
        </span>
      </div>
      <p className="mt-1 break-all font-mono text-[11px] text-zinc-300">{state.fileName}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
        Import the whole guide directly into the game.
      </p>
      <FolderSyncPanel
        compact
        title="BuildPlanner folder"
        folder={folder}
        fileName={state.fileName}
        autoFileName={state.autoFileName}
        fileNamePrefix={FILTER_PREFIX}
        fileNameSuffix=".build"
        onFileNameChange={state.setFileName}
        downloadLabel="Download .build"
        onDownload={state.download}
        downloadDisabled={!preview.ok}
        writeLabel={state.changedSinceWrite ? 'Update in folder' : 'Save to folder'}
        onWrite={state.write}
        writeDisabled={!preview.ok}
        permissionHint={poe2BuildPlannerPermissionHint(folder.platform)}
        extraActions={managed && folder.permission === 'granted' ? (
          <button type="button" onClick={() => void state.clear()} disabled={folder.busy}
            className="rounded border border-ink-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-red-400/50 hover:text-red-200 disabled:opacity-40">
            Clear local .build
          </button>
        ) : undefined}
        className="mt-2"
      />
      <BuildPlannerStatus status={state.status} />
      {preview.ok && (
        <details className="mt-2 min-w-0">
          <summary className="cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-200">
            Build Planner details
          </summary>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
            The game highlights passives, ascendancy points, gems and gear for your level; it does not change your character.
          </p>
          <BuildPlannerStats preview={preview} className="mt-2" />
          <button type="button" onClick={() => void state.copyJson()}
            className="mt-2 rounded border border-ink-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200">
            {state.copied ? 'Copied' : 'Copy JSON'}
          </button>
          <pre className="mt-2 max-h-56 w-full min-w-0 max-w-full overflow-auto rounded border border-ink-800 bg-ink-950/70 p-2 font-mono text-[10px] leading-snug text-zinc-500">
            {preview.value.text}
          </pre>
        </details>
      )}
      {!preview.ok && <BuildPlannerStatus status={preview.error} />}
      {!onNotice && <SyncToast notice={state.autoSync} onDismiss={state.dismissAutoSync} />}
    </section>
  );
}
