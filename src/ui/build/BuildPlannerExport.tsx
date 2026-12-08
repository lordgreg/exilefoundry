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
 * The PoE 2 Build Planner export: one local `.build` file for the whole guide,
 * built from every authored step with level intervals. It keeps the optional
 * direct write into the game folder and adds the official subscription path.
 * It uses the same section title treatment as the shared Path of Building
 * export and deliberately has no extra card chrome.
 */
export default function BuildPlannerExport({ guide }: { guide: Poe2Guide }) {
  const state = useBuildPlannerExport(guide);
  const { preview, folder } = state;

  return (
    <section
      id="build-planner"
      aria-labelledby="build-planner-title"
      className="mt-8"
    >
      <h3
        id="build-planner-title"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        Build Planner
      </h3>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        One local <code className="rounded bg-ink-900 px-1">.build</code> file
        covers the whole guide. As you level, the game highlights the passives,
        ascendancy points, gems and gear for your level; it does not change your
        character.
      </p>

      <div className="mt-3">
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
          {state.subscribeUrl && (
            <a
              href={state.subscribeUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="rounded-lg border border-gold-400/60 px-3 py-1.5 text-xs font-semibold text-gold-200 hover:border-gold-300 hover:text-gold-100"
            >
              Subscribe in-game
            </a>
          )}
        </div>

        <div className="mt-3 rounded-lg border border-ink-800 bg-ink-900/30 px-3 py-2.5">
          {state.subscribeUrl ? (
            <p className="text-[11px] leading-relaxed text-zinc-400">
              <span className="font-medium text-zinc-200">Subscribe in-game</span>{' '}
              opens the official Path of Exile 2 page. Sign in and confirm once;
              the build then appears in the in-game Build Planner, and the guide
              author&apos;s updates reach you automatically. Consoles are
              supported.
            </p>
          ) : (
            <p className="text-[11px] leading-relaxed text-zinc-400">
              <span className="font-medium text-zinc-200">Not published yet.</span>{' '}
              The guide author has not linked an official Path of Exile 2 build,
              so download the file or save it to the BuildPlanner folder. The
              author publishes one file per guide; readers subscribe to it.
            </p>
          )}
          <details className="mt-2 border-t border-ink-800 pt-2">
            <summary className="cursor-pointer text-[10px] uppercase tracking-wide text-zinc-500 hover:text-zinc-300">
              Guide author: publish or update on pathofexile2.com
            </summary>
            <div className="mt-2 space-y-2">
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Download the file, sign in on the official upload page, and add
                it once. Record the resulting build id as{' '}
                <code className="rounded bg-ink-900 px-1">
                  pathofexile2BuildId
                </code>{' '}
                in this guide&apos;s JSON. Re-upload from the same build to
                update subscribers.
              </p>
              <button
                type="button"
                onClick={state.publish}
                disabled={!preview.ok}
                className="rounded border border-ink-600 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40"
              >
                Download and open the official upload page
              </button>
            </div>
          </details>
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
    </section>
  );
}
