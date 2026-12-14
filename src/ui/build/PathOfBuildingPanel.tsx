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
  poe1Build,
  poe2Guide,
  game = 'poe1',
}: {
  buildId: string;
  poe1Build?: Build;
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
      ) : poe1Build ? (
        <PobCodeActions key={buildId} label="PoB"
          description="Generate a fresh PoB code from this guide. It opens at level 1 and includes every authored checkpoint as a tree, skill set and item set. If the first measured checkpoint is later, the opening character has no allocated passives or gear. Actual checkpoint levels appear in the set titles; PoB has one global character level. Gear and skills are exported from the guide's frozen snapshots."
          generateCode={async () => {
            const { generatePob1 } = await import('../../core/builds/pob1-export.mjs');
            return generatePob1(poe1Build);
          }} />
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
