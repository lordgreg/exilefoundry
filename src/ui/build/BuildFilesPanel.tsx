import { useCallback, useMemo, useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import SyncToast, { type SyncNotice } from '../save/SyncToast.tsx';
import BuildFilterFiles from './BuildFilterFiles.tsx';
import ManagedPobFiles from './ManagedPobFiles.tsx';
import BuildPlannerExport from './BuildPlannerExport.tsx';

type Source = 'pob' | 'filter' | 'planner';
type Notices = Partial<Record<Source, SyncNotice>>;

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

const ROW = 'min-w-0 px-3 py-3 sm:px-4';

export default function BuildFilesPanel({
  buildId, game, recommendedPhase, poe1Build, poe2Guide,
}: {
  buildId: string;
  game: 'poe1' | 'poe2';
  recommendedPhase: 'leveling' | 'maps' | 'endgame';
  poe1Build?: Build;
  poe2Guide?: Poe2Guide;
}) {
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
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="build-files-title" className="text-lg font-semibold tracking-tight text-white">
          Build &amp; Loot Filter
        </h2>
        <a href="/docs/usage.html#build-loot-filter-files" className="text-xs text-gold-300 underline underline-offset-2">How folder connections work</a>
      </div>
      <div className="overflow-hidden rounded-xl border border-ink-700 bg-ink-900/40">
        <div className="divide-y divide-ink-700">
          <div className={ROW}>
            <ManagedPobFiles
              buildId={buildId} game={game} poe1Build={poe1Build} poe2Guide={poe2Guide}
              autoUpdate={true} syncRequest={0} onNotice={onPobNotice}
            />
          </div>
          {game === 'poe2' && poe2Guide && (
            <div className={ROW}>
              <BuildPlannerExport guide={poe2Guide} onNotice={onPlannerNotice} />
            </div>
          )}
          <div className={ROW}>
            <BuildFilterFiles
              buildId={buildId} game={game} recommendedPhase={recommendedPhase}
              autoUpdate={true} syncRequest={0} onNotice={onFilterNotice}
            />
          </div>
        </div>
        <div className="border-t border-ink-700 bg-ink-950/60 px-3 py-2.5 text-[11px] leading-relaxed text-zinc-400 sm:px-4">
          Saved files update automatically when you open this guide and the browser has folder write access.
          Downloads are not managed. Forgetting a folder keeps your files.
        </div>
      </div>
      <SyncToast notice={notice} onDismiss={() => setNotices({})} />
    </section>
  );
}
