// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LootSimulator from './LootSimulator.tsx';
import type { PreviewItem } from '../../core/preview/match.ts';

const item: PreviewItem = {
  id: 'waystone-1',
  name: 'Waystone (Tier 1)',
  itemClass: 'Waystones',
  baseType: 'Waystone',
  rarity: 'Normal',
};

describe('shared simulator candidate outcomes', () => {
  it('distinguishes an explicit Hide rule from an item with no candidate match', () => {
    const hidden = renderToStaticMarkup(createElement(LootSimulator, {
      game: 'poe2',
      label: 'Offline candidate',
      fileName: 'candidate.filter',
      builderHash: '#game=poe2',
      sampleItems: [item],
      evaluate: () => ({
        shown: false,
        rule: { action: 'Hide' as const },
        index: 0,
        reason: 'matched by the local offline candidate evaluator',
      }),
    }));
    expect(hidden).toContain('hidden by Hide rule');
    expect(hidden).toContain('>hidden</span>');
    expect(hidden).not.toContain('>no match</span>');

    const unmatched = renderToStaticMarkup(createElement(LootSimulator, {
      game: 'poe2',
      label: 'Offline candidate',
      fileName: 'candidate.filter',
      builderHash: '#game=poe2',
      sampleItems: [item],
      evaluate: () => ({
        shown: false,
        rule: null,
        index: -1,
        reason: 'No compiled rule matched.',
      }),
    }));
    expect(unmatched).toContain('no candidate match');
    expect(unmatched).toContain('>no match</span>');
  });
});
