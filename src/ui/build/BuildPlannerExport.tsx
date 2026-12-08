import type { Poe2Guide } from '../../compiled-data/poe2Guides.ts';
import {
  BrowserFolderNotice,
  BuildPlannerStats,
  BuildPlannerStatus,
  ConnectFolderButton,
  FolderState,
  WriteButton,
} from './buildPlanner/shared.tsx';
import { useBuildPlannerExport } from './buildPlanner/useBuildPlannerExport.ts';
import SyncToast from '../save/SyncToast.tsx';

/**
 * The PoE 2 Build Planner export: one local `.build` file for the whole guide,
 * built from every authored step with level intervals. It keeps the optional
 * direct write into the game folder. It uses the same section title treatment
 * as the shared Path of Building export and deliberately has no extra card
 * chrome.
 */
export default function BuildPlannerExport({ guide }: { guide: Poe2Guide }) {
  const state = useBuildPlannerExport(guide);
  const { preview, folder } = state;

  return (
    <section
      id="build-planner"
      aria-labelledby="build-planner-title"
      className="mt-8 min-w-0"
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

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={state.download}
            disabled={!preview.ok}
            className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40"
          >
            Download .build
          </button>
          {folder.handle ? (
            <WriteButton state={state} />
          ) : (
            <ConnectFolderButton folder={folder} />
          )}
          <button
            type="button"
            onClick={() => void state.copyJson()}
            disabled={!preview.ok}
            className="rounded border border-ink-700 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-ink-500 hover:text-zinc-200 disabled:opacity-40"
          >
            {state.copied ? 'Copied' : 'Copy JSON'}
          </button>
        </div>

        {folder.handle && (
          <div className="mt-3 border-t border-ink-800 pt-3">
            <FolderState folder={folder} />
          </div>
        )}
        {!folder.supported && <BrowserFolderNotice />}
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
      </div>
      <SyncToast notice={state.autoSync} onDismiss={state.dismissAutoSync} />
    </section>
  );
}
