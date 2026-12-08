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

/**
 * The PoE 2 Build Planner export: one local `.build` file built from the step
 * the reader is viewing, with an optional direct write into the game folder.
 */
export default function BuildPlannerExport({
  guide,
  step,
}: {
  guide: Poe2Guide;
  step: string;
}) {
  const state = useBuildPlannerExport(guide, step);
  const { preview, folder } = state;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-ink-700 bg-gradient-to-br from-ink-900/80 via-ink-900/40 to-ink-950/60">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ink-800 px-4 py-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300/80">
            PoE 2 Build Planner
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-white">
            Put this build in the game
          </h3>
        </div>
        <span className="rounded border border-ink-700 bg-ink-950/60 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
          .build
        </span>
      </div>

      <div className="p-4">
        <BuildPlannerStats preview={preview} />
        <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
          The in-game Build Planner reads one JSON file and highlights this
          step&apos;s passives, ascendancy points, gems and gear slots. It does not
          change your character.
        </p>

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
          <details className="mt-3 border-t border-ink-800 pt-2">
            <summary className="cursor-pointer text-[10px] uppercase tracking-wide text-zinc-500 hover:text-zinc-300">
              Show the file
            </summary>
            <pre className="mt-2 max-h-56 overflow-auto rounded border border-ink-800 bg-ink-950/70 p-2 font-mono text-[10px] leading-snug text-zinc-500">
              {preview.value.text}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
