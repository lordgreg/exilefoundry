import { useEffect } from 'react';
import type { SyncNotice } from '../save/SyncToast.tsx';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import { FILTER_PREFIX } from '../../core/site.ts';
import { poe2BuildPlannerPermissionHint } from '../../sync/platform.ts';
import FolderSyncPanel from '../save/FolderSyncPanel.tsx';
import SyncToast from '../save/SyncToast.tsx';
import { BuildPlannerStats, BuildPlannerStatus } from './buildPlanner/shared.tsx';
import { useBuildPlannerExport } from './buildPlanner/useBuildPlannerExport.ts';

/**
 * The PoE 2 Build Planner export: one local `.build` file for the whole guide,
 * built from every authored step with level intervals. It keeps the optional
 * direct write into the game folder. It uses the same section title treatment
 * as the shared Path of Building export and deliberately has no extra card
 * chrome.
 */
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
  const { preview, folder } = state;

  return (
    <section
      id="build-planner"
      aria-labelledby="build-planner-title"
      className="min-w-0 scroll-mt-24"
    >
      <h2
        id="build-planner-title"
        className="text-lg font-semibold tracking-tight text-white"
      >
        Build Planner
      </h2>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        One local <code className="rounded bg-ink-900 px-1">.build</code> file
        covers the whole guide. As you level, the game highlights the passives,
        ascendancy points, gems and gear for your level; it does not change your
        character.
      </p>

      <div className="mt-3 min-w-0">
        <BuildPlannerStats preview={preview} />
      </div>

      <FolderSyncPanel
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
        writeLabel={state.changedSinceWrite ? 'Update in folder' : 'Save to BuildPlanner folder'}
        onWrite={state.write}
        writeDisabled={!preview.ok}
        permissionHint={poe2BuildPlannerPermissionHint(folder.platform)}
        extraActions={
          <button
            type="button"
            onClick={() => void state.copyJson()}
            disabled={!preview.ok}
            className="self-center rounded border border-ink-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-ink-500 hover:text-zinc-200 disabled:opacity-40"
          >
            {state.copied ? 'Copied' : 'Copy JSON'}
          </button>
        }
        className="mt-3 border-t border-ink-800 pt-3 pr-2"
      />

      <BuildPlannerStatus status={state.status} />

      {preview.ok && (
        <details className="mt-3 min-w-0 border-t border-ink-800 pt-2">
          <summary className="cursor-pointer text-[10px] uppercase tracking-wide text-zinc-500 hover:text-zinc-300">
            Show the file
          </summary>
          <pre className="mt-2 max-h-56 w-full min-w-0 max-w-full overflow-auto rounded border border-ink-800 bg-ink-950/70 p-2 font-mono text-[10px] leading-snug text-zinc-500">
            {preview.value.text}
          </pre>
        </details>
      )}
      {!onNotice && <SyncToast notice={state.autoSync} onDismiss={state.dismissAutoSync} />}
    </section>
  );
}
