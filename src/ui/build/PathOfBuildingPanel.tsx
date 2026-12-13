import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import Pob2CodeActions from '../poe2/Pob2CodeActions.tsx';
import PobCodeActions from './PobCodeActions.tsx';

/**
 * The shared Path of Building export. It is the same section in both games;
 * PoE 2 adds the separate Build Planner section below it on the guide page.
 */
export default function PathOfBuildingPanel({
  buildId,
  pob,
  poe2Guide,
  game = 'poe1',
}: {
  buildId: string;
  pob?: Build['pob'];
  poe2Guide?: Poe2Guide;
  game?: 'poe1' | 'poe2';
}) {
  const isPoe2 = game === 'poe2';
  return (
    <section id="pob" aria-labelledby="pob-title">
      <h2
        id="pob-title"
        className="text-lg font-semibold tracking-tight text-white"
      >
        Path of Building
      </h2>
      {isPoe2 && poe2Guide ? (
        <Pob2CodeActions key={poe2Guide.id} guide={poe2Guide} />
      ) : pob ? (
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
