import CataloguePage from '../catalogue/CataloguePage.tsx';
import { POE2_GUIDES } from '../../compiled-data/poe2Guides.ts';
import { guideChips } from './guideChips.ts';

/** The shared catalogue page renders this list for `game=poe2`. */
export function Poe2Catalogue() {
  return (
    <CataloguePage
      game="poe2"
      title="Builds"
      description="Path of Exile 2 build guides. The guide is unmeasured until the pinned PoE 2 verifier is restored."
      countLabel={`${POE2_GUIDES.length} builds`}
      note={
        <p className="mt-5 rounded border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
          This PoE 2 guide is unmeasured and is not a verified build yet.
        </p>
      }
      entries={POE2_GUIDES.map((guide) => ({
        classLine: `${guide.className} / ${guide.ascendancy}`,
        name: guide.name,
        href: `./build.html?game=poe2#build=${encodeURIComponent(guide.id)}`,
        subtitle: guide.mainSkill,
        summary: guide.summary,
        chips: guideChips(guide),
      }))}
    />
  );
}
