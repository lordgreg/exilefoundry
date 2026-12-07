// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LootSimulator, { shouldPlayMatchedAlert } from './LootSimulator.tsx';
import type { MatchResult } from '../../core/preview/match.ts';
import type { PreviewItem } from '../../core/preview/match.ts';

const item: PreviewItem = {
  id: 'waystone-1',
  name: 'Waystone (Tier 1)',
  itemClass: 'Waystones',
  baseType: 'Waystone',
  rarity: 'Normal',
};

describe('shared simulator candidate outcomes', () => {
  it('only previews alerts for items actually shown by a Show rule', () => {
    const show: MatchResult = {
      shown: true,
      rule: { action: 'Show', style: { alertSound: 3 } },
      index: 0,
      reason: 'matched',
    };
    const hide: MatchResult = {
      shown: false,
      rule: { action: 'Hide', style: { alertSound: 4 } },
      index: 1,
      reason: 'matched',
    };
    const unmatched: MatchResult = {
      shown: false,
      rule: null,
      index: -1,
      reason: 'unmatched',
    };

    expect(shouldPlayMatchedAlert(show)).toBe(true);
    expect(shouldPlayMatchedAlert(hide)).toBe(false);
    expect(shouldPlayMatchedAlert(unmatched)).toBe(false);
  });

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
    expect(hidden).toContain('aria-label="Preview volume"');
    expect(hidden).toContain('Offline candidate matches do not establish PoE 2 client behavior.');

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
