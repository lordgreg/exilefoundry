import type { Build } from '../../core/builds/types.ts';
import PobCodeActions from './PobCodeActions.tsx';

/**
 * The shared Path of Building export. It is the same section in both games;
 * PoE 2 adds the separate Build Planner section below it on the guide page.
 */
export default function PathOfBuildingPanel({
  buildId,
  pob,
  game = 'poe1',
}: {
  buildId: string;
  pob?: Build['pob'];
  game?: 'poe1' | 'poe2';
}) {
  const isPoe2 = game === 'poe2';
  return (
    <section id="pob" aria-labelledby="pob-title">
      <h3
        id="pob-title"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        Path of Building
      </h3>
      {pob ? (
        <PobCodeActions buildId={buildId} pob={pob} game={game} />
      ) : (
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          {isPoe2
            ? 'No PoB2 share code is published for this guide yet.'
            : 'No Path of Building share code is published for this guide yet.'}
        </p>
      )}
    </section>
  );
}
