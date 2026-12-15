import { useEffect } from 'react';
import type { SyncNotice } from '../save/SyncToast.tsx';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import { FILTER_PREFIX } from '../../core/site.ts';
import { poe2BuildPlannerPermissionHint } from '../../sync/platform.ts';
import FolderSyncPanel from '../save/FolderSyncPanel.tsx';
import SyncToast from '../save/SyncToast.tsx';
import ManagedFileStatus from './ManagedFileStatus.tsx';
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
  const { available, folder, fileStatus } = state;
  const managed = fileStatus === 'current' || fileStatus === 'outdated';
  const displayStatus = !available ? 'unavailable'
    : !folder.handle ? 'disconnected'
    : folder.permission !== 'granted' ? 'permission'
    : fileStatus === 'not-saved' ? 'missing'
    : fileStatus;
  const actionLabel = displayStatus === 'disconnected' ? 'Download .build'
    : displayStatus === 'permission' ? 'Grant access'
    : displayStatus === 'missing' ? 'Save to folder'
    : 'Update in folder';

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
        <ManagedFileStatus
          status={displayStatus}
          actionLabel={actionLabel}
          disabled={!available || displayStatus === 'checking' || folder.busy}
          onAction={() => {
            if (displayStatus === 'disconnected') state.download();
            else if (displayStatus === 'permission') void folder.grant();
            else void state.write();
          }}
        />
      </div>
      <p className="mt-1 break-all font-mono text-[11px] text-zinc-300">{state.fileName}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
        Import the whole guide directly into the game.
      </p>
      <FolderSyncPanel
        compact
        statusActionsOnly
        title="BuildPlanner folder"
        folder={folder}
        fileName={state.fileName}
        autoFileName={state.fileName}
        fileNamePrefix={FILTER_PREFIX}
        fileNameSuffix=".build"
        downloadLabel="Download .build"
        onDownload={state.download}
        downloadDisabled={!available}
        permissionHint={poe2BuildPlannerPermissionHint(folder.platform)}
        extraActions={managed && folder.permission === 'granted' ? (
          <button type="button" onClick={() => void state.clear()} disabled={folder.busy}
            className="w-full rounded px-2.5 py-1 text-left text-[11px] text-red-300 hover:bg-ink-800 disabled:opacity-40">
            Clear local .build
          </button>
        ) : undefined}
        className="mt-2"
      />
      {state.status && <p role="status" className="mt-2 break-words text-[11px] leading-relaxed text-zinc-400">{state.status}</p>}
      {state.error && <p role="alert" className="mt-2 break-words text-[11px] leading-relaxed text-zinc-400">{state.error}</p>}
      {!onNotice && <SyncToast notice={state.autoSync} onDismiss={state.dismissAutoSync} />}
    </section>
  );
}
