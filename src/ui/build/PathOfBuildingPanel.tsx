import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2Guides.ts';
import BuildPlannerExport from './BuildPlannerExport.tsx';
import PobCodeActions from './PobCodeActions.tsx';

/**
 * Shared Export section. The Path of Building block is identical in both games;
 * PoE 2 adds the local Build Planner card underneath it.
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
          Export
        </h2>
        <span className="rounded border border-ink-700 bg-ink-900/40 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-zinc-400">
          {isPoe2 ? 'PoE 2' : 'PoE 1'}
        </span>
      </div>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        {isPoe2
          ? 'One published code carries every step. PoE 2 also generates a local Build Planner file for the step you are viewing.'
          : 'The published code carries every measured step. Nothing is uploaded, and no account is needed.'}
      </p>

      {pob ? (
        <PobCodeActions buildId={buildId} pob={pob} game={game} />
      ) : (
        <p className="mt-4 border-t border-ink-700 pt-3 text-[11px] leading-relaxed text-zinc-400">
          {isPoe2
            ? 'No PoB2 share code is published for this guide yet.'
            : 'No Path of Building share code is published for this guide yet.'}
        </p>
      )}

      {isPoe2 && guide && step && (
        <div className="mt-5 border-t border-ink-700 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Build Planner
          </h3>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
            A local <code className="rounded bg-ink-900 px-1">.build</code> file
            for the selected step, with optional direct writing into the game’s
            BuildPlanner folder.
          </p>
          <BuildPlannerExport guide={guide} step={step} />
        </div>
      )}
    </section>
  );
}
