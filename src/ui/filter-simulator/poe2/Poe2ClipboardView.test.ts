// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Poe2ClipboardView, { type Poe2Evaluator } from './Poe2ClipboardView.tsx';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';

describe('shared PoE 2 simulator presentation', () => {
  it('uses the same curated legend as the PoE 1 simulator', () => {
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
    expect(html).toContain('Mirror of Kalandra');
    expect(html).toContain('Tier 1 currency');
    expect(html).toContain('Rare armour');
    expect(html).toContain('Say');
    expect(html).not.toContain('PoE 2 filter rules');
    expect(html).not.toContain('Class == Stackable Currency');
  });
});
