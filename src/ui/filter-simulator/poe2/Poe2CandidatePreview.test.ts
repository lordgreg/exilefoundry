import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  POE2_SIMULATOR_PREVIEW_ITEMS,
  type Poe2Evaluator,
} from './Poe2ClipboardView.tsx';
import Poe2CandidatePreview from './Poe2CandidatePreview.tsx';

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
        createElement(Poe2CandidatePreview, {
          evaluator,
          href: './filter-simulator.html#game=poe2',
        }),
      );

    const first = render();
    for (const item of POE2_SIMULATOR_PREVIEW_ITEMS) {
      expect(first).toContain(item.name.replaceAll("'", '&#x27;'));
    }
    expect(first).toContain('color:rgba(255, 0, 0, 1)');
    expect(first).toContain('border-color:rgba(0, 255, 0, 1)');
    expect(first).toContain('background-color:rgba(0, 0, 255, 1)');
    expect(first).toContain('font-size:16px');
    expect(first).not.toContain('#f0d98a');
    expect(first).toBe(render());
  });
});
