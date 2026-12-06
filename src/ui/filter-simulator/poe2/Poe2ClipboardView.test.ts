// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Poe2ClipboardView, { type Poe2Evaluator } from './Poe2ClipboardView.tsx';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';

describe('shared PoE 2 simulator presentation', () => {
  it('uses the shared rule-derived legend and exposes alert and voice previews', () => {
    const rules: Poe2Rule[] = [{
      action: 'Show',
      conditions: [{ condition: 'Class', operator: '==', value: 'Stackable Currency' }],
      styles: [
        { action: 'PlayAlertSound', values: [3, 300] },
        { action: 'MinimapIcon', values: [1, 'Blue', 'Star'] },
      ],
    }];
    const evaluator: Poe2Evaluator = () => ({
      status: 'matched',
      index: 0,
      action: 'Show',
      style: { alertSound: [3, 300], minimapIcon: [1, 'Blue', 'Star'] },
    });
    const html = renderToStaticMarkup(createElement(Poe2ClipboardView, {
      evaluator,
      rules,
      builderHash: 'game=poe2',
      label: 'Crossbow',
      fileName: 'exilefoundry2-crossbow.filter',
    }));

    expect(html).toContain('Legend');
    expect(html).toContain('Class == Stackable Currency');
    expect(html).toContain('Alert 3 at volume 300');
    expect(html).toContain('Say Alert 3');
    expect(html).toContain('Preview cue');
    expect(html).not.toContain('Candidate style legend');
  });
});
