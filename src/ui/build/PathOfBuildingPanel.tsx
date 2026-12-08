import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2Guides.ts';
import BuildPlannerExport from './BuildPlannerExport.tsx';
import PobCodeActions from './PobCodeActions.tsx';

/**
 * Shared Path of Building section. PoE 1 shows the published code; PoE 2 adds
 * the local Build Planner export above it and only shows a code when one is
 * actually published.
 */
export default function PathOfBuildingPanel({
  buildId,
  pob,
  game = 'poe1',
  guide,
  step,
}: {
  buildId: string;
  pob?: Build['pob'];
  game?: 'poe1' | 'poe2';
  guide?: Poe2Guide;
  step?: string;
}) {
  const isPoe2 = game === 'poe2';
  return (
    <section id="pob" aria-labelledby="pob-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2
          id="pob-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Path of Building
        </h2>
        <span className="rounded border border-ink-700 bg-ink-900/40 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-zinc-400">
          {isPoe2 ? 'PoE 2' : 'PoE 1'}
        </span>
      </div>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        {isPoe2
          ? 'A local Build Planner file generated from this guide. The PoB2 code opens the build in Path of Building when one is published.'
          : 'The published code opens every measured step in Path of Building. Nothing is uploaded, and no account is needed.'}
      </p>

      {isPoe2 && guide && step && <BuildPlannerExport guide={guide} step={step} />}

      {pob ? (
        <PobCodeActions buildId={buildId} pob={pob} game={game} />
      ) : (
        <p className="mt-4 border-t border-ink-700 pt-3 text-[11px] leading-relaxed text-zinc-400">
          {isPoe2
            ? 'No PoB2 share code is published for this guide yet. The Build Planner file above is generated from the authored step data.'
            : 'No Path of Building share code is published for this guide yet.'}
        </p>
      )}
    </section>
  );
}
