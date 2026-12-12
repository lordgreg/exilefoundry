import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  POE2_SIMULATOR_PREVIEW_ITEMS,
  poe2PreviewMatchResult,
  type Poe2Evaluator,
} from './poe2/Poe2ClipboardView.tsx';
import ThemePreview from './ThemePreview.tsx';
import { BOARD_SPOTS } from './pick-board.ts';

describe('PoE 2 candidate preview samples', () => {
  it('uses the simulator sample pool, evaluator, and shared item-label styles', () => {
    const evaluator: Poe2Evaluator = () => ({
      status: 'matched',
      index: 0,
      action: 'Show',
      style: {
        textColor: [255, 0, 0, 255],
        borderColor: [0, 255, 0, 255],
        backgroundColor: [0, 0, 255, 255],
        fontSize: 16,
      },
    });
    const render = () =>
      renderToStaticMarkup(
        createElement(ThemePreview, {
          items: POE2_SIMULATOR_PREVIEW_ITEMS,
          evaluate: (item) => poe2PreviewMatchResult(evaluator, item),
          href: './filter-simulator.html#game=poe2',
          gameName: 'PoE 2',
          countCaption: 'offline candidate preview',
        }),
      );

    const first = render();
    const poolNames = new Set(
      POE2_SIMULATOR_PREVIEW_ITEMS.map(({ name }) =>
        name.replaceAll("'", '&#x27;'),
      ),
    );
    const boardNames = [...first.matchAll(/title="([^"]+): (?:shown|hidden) by this candidate"/g)]
      .map((match) => match[1]!);
    expect(boardNames).toHaveLength(BOARD_SPOTS.length);
    for (const name of boardNames) {
      expect(poolNames.has(name)).toBe(true);
    }
    expect(first).toContain('color:rgba(255, 0, 0, 1)');
    expect(first).toContain('border-color:rgba(0, 255, 0, 1)');
    expect(first).toContain('background-color:rgba(0, 0, 255, 1)');
    expect(first).toContain('font-size:16px');
    expect(first).not.toContain('#f0d98a');
    expect(render()).toContain('color:rgba(255, 0, 0, 1)');
  });
});
