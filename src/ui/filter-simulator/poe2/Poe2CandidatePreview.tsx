import { useMemo } from 'react';
import FilterLootPreview from '../FilterLootPreview.tsx';
import { lootLabelStyle } from '../lootLabel.ts';
import {
  POE2_SIMULATOR_PREVIEW_ITEMS,
  poe2PreviewMatchResult,
  type Poe2Evaluator,
} from './Poe2ClipboardView.tsx';

/**
 * Builder preview of the same compiled evaluator and sample items used by the
 * shared loot simulator. This is offline candidate behavior, not client proof.
 */
export default function Poe2CandidatePreview({
  evaluator,
  href,
}: {
  evaluator: Poe2Evaluator;
  href: string;
}) {
  const items = useMemo(
    () =>
      POE2_SIMULATOR_PREVIEW_ITEMS.map((item) => {
        const result = poe2PreviewMatchResult(evaluator, item);
        return {
          id: item.id,
          label: item.name,
          shown: result.shown,
          style: lootLabelStyle(
            result.shown ? result.rule?.style : undefined,
            item.rarity,
            result.shown,
          ),
        };
      }),
    [evaluator],
  );

  return (
    <FilterLootPreview
      items={items}
      href={href}
      gameName="PoE 2"
      countCaption="offline candidate preview"
    />
  );
}
