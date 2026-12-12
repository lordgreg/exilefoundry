import { useMemo } from 'react';
import type { Rule } from '../../core/filter/types.ts';
import { evaluateRules, type MatchResult, type PreviewItem } from '../../core/preview/match.ts';
import { SAMPLE_ITEMS } from '../../core/preview/samples.ts';
import { lootLabelStyle } from './loot-label.ts';
import FilterLootPreview from './FilterLootPreview.tsx';
import { pickBoard } from './pick-board.ts';

/**
 * Read-only loot overlay shown in the builder. The whole card links to the
 * loot simulator, where items can be pasted and inspected. PoE 1 uses the
 * default rules evaluator; PoE 2 passes its own sample items and evaluator.
 */
export default function ThemePreview({
  rules = [],
  hash = '',
  items = SAMPLE_ITEMS,
  evaluate,
  href,
  gameName = 'PoE 1',
  countCaption = 'reshuffled for this filter',
}: {
  rules?: readonly Rule[];
  hash?: string;
  items?: readonly PreviewItem[];
  evaluate?: (item: PreviewItem) => MatchResult;
  href?: string;
  gameName?: string;
  countCaption?: string;
}) {
  const evaluateItem = useMemo(
    () => evaluate ?? ((item: PreviewItem) => evaluateRules(rules, item)),
    [evaluate, rules],
  );
  const rows = useMemo(
    () => pickBoard(items, evaluateItem),
    [items, evaluateItem],
  );
  return (
    <FilterLootPreview
      href={href ?? `./filter-simulator.html#${hash}`}
      gameName={gameName}
      countCaption={countCaption}
      items={rows.map(({ item, result }) => ({
        id: item.id,
        label: item.name,
        shown: result.shown,
        style: lootLabelStyle(
          result.shown ? result.rule?.style : undefined,
          item.rarity,
          result.shown,
        ),
      }))}
    />
  );
}
