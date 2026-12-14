import { useCallback, useMemo, useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import SyncToast, { type SyncNotice } from '../save/SyncToast.tsx';
import BuildFilterFiles from './BuildFilterFiles.tsx';
import ManagedPobFiles from './ManagedPobFiles.tsx';
import BuildPlannerExport from './BuildPlannerExport.tsx';

const AUTO_UPDATE_KEY = 'exilefoundry.ui.build-files.auto-update';
type Source = 'pob' | 'filter' | 'planner';
type Notices = Partial<Record<Source, SyncNotice>>;

function initialAutoUpdate(): boolean {
  try {
    // Existing automatic sync is on by default, once a file is saved locally.
    return window.localStorage.getItem(AUTO_UPDATE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Show one shared popup even when more than one file format is updated. */
export function combineFileNotices(notices: Notices): SyncNotice | null {
  const values = Object.values(notices);
  const first = values[0];
  if (!first) return null;
  if (values.length === 1) return first;
  const hasError = values.some((notice) => notice.kind === 'error');
  return {
    kind: hasError ? 'error' : 'success',
    title: hasError ? 'Some build files need attention' : 'Build file sync complete',
    detail: values.map(({ title, detail }) => detail ? `${title}: ${detail}` : title).join(' · '),
  };
}

const CARD = 'min-w-0 rounded-xl border border-ink-700 bg-ink-900/40 p-3 sm:p-4';

export default function BuildFilesPanel({
  buildId, game, recommendedPhase, poe1Build, poe2Guide,
}: {
  buildId: string;
  game: 'poe1' | 'poe2';
  recommendedPhase: 'leveling' | 'maps' | 'endgame';
  poe1Build?: Build;
  poe2Guide?: Poe2Guide;
}) {
  const [autoUpdate, setAutoUpdate] = useState(initialAutoUpdate);
  const [syncRequest, setSyncRequest] = useState(0);
  const [notices, setNotices] = useState<Notices>({});
  const notice = useMemo(() => combineFileNotices(notices), [notices]);
  const onPobNotice = useCallback((value: SyncNotice) => {
    setNotices((current) => ({ ...current, pob: value }));
  }, []);
  const onFilterNotice = useCallback((value: SyncNotice) => {
    setNotices((current) => ({ ...current, filter: value }));
  }, []);
  const onPlannerNotice = useCallback((value: SyncNotice) => {
    setNotices((current) => ({ ...current, planner: value }));
  }, []);

  return (
    <section id="build-files" aria-labelledby="build-files-title" className="min-w-0 scroll-mt-36">
      <div className="mb-3">
        <h2 id="build-files-title" className="text-lg font-semibold tracking-tight text-white">
          Build &amp; Loot Filter
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Export this guide and its recommended filter together, without leaving the build.
        </p>
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-950/60 p-3">
        <div className="min-w-0 flex-1">
          <label className="flex cursor-pointer items-start gap-2 text-sm font-medium text-zinc-200">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0 accent-gold-400"
              checked={autoUpdate}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setAutoUpdate(checked);
                try { window.localStorage.setItem(AUTO_UPDATE_KEY, checked ? 'on' : 'off'); } catch { /* The preference still works for this visit. */ }
              }}
            />
            Keep my locally saved build files updated
          </label>
          <p className="mt-1 pl-6 text-[11px] leading-relaxed text-zinc-400">
            {autoUpdate
              ? 'Check files saved for this guide when you open it. Folder access is required.'
              : 'Automatic updates on guide pages are paused. Downloads and manual sync still work.'}
          </p>
        </div>
        <button
          type="button"
          className="rounded border border-gold-400/50 bg-gold-400/10 px-3 py-2 text-xs font-medium text-gold-200 hover:bg-gold-400/20"
          onClick={() => {
            setNotices({});
            setSyncRequest((current) => current + 1);
          }}
        >
          Sync all files for this guide
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={CARD}>
          <ManagedPobFiles
            buildId={buildId} game={game} poe1Build={poe1Build} poe2Guide={poe2Guide}
            autoUpdate={autoUpdate} syncRequest={syncRequest} onNotice={onPobNotice}
          />
        </div>
        <div className={CARD}>
          <BuildFilterFiles
            buildId={buildId} game={game} recommendedPhase={recommendedPhase}
            autoUpdate={autoUpdate} syncRequest={syncRequest} onNotice={onFilterNotice}
          />
        </div>
        {game === 'poe2' && poe2Guide && (
          <div className={`${CARD} md:col-span-2`}>
            <BuildPlannerExport
              guide={poe2Guide} autoUpdate={autoUpdate} syncRequest={syncRequest}
              onNotice={onPlannerNotice}
            />
          </div>
        )}
      </div>
      <SyncToast notice={notice} onDismiss={() => setNotices({})} />
    </section>
  );
}
