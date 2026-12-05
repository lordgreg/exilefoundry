import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Poe2MyRulesPanel } from './Poe2MyRulesPanel.tsx';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';

const presets: Poe2Rule[] = [
  {
    action: 'Show',
    conditions: [{ condition: 'Class', operator: '==', value: 'Crossbows' }],
    styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
  },
  {
    action: 'Show',
    conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }],
    styles: [],
  },
];

function render() {
  return renderToStaticMarkup(createElement(Poe2MyRulesPanel, {
    rules: [{ action: 'Show', Class: 'Crossbows' }],
    notices: ['Legacy notice'],
    onChange: () => undefined,
    onClear: () => undefined,
    presetRules: presets,
    evaluate: () => ({ status: 'no-match' as const, reason: 'No match.' }),
  }));
}

describe('PoE 2 shared advanced rules panel', () => {
  it('uses the shared advanced shell and game-specific registry editor', () => {
    const html = render();
    expect(html).toContain('Advanced rules');
    expect(html).toContain('My rules (1)');
    expect(html).toContain('Crossbows');
    expect(html).toContain('Test a reviewed item');
    expect(html).toContain('Locked preset (2)');
    expect(html).toContain('Search preset rules');
    expect(html).toContain('Legacy notice');
    expect(html).not.toContain('Paste clipboard text');
    expect(html).not.toContain('Quick chips');
    expect(html).not.toContain('Rarity');
  });

  it('offers exact-copy only and explains unsupported preset semantics', () => {
    const html = render();
    expect(html).toContain('Copy exact rule into My rules');
    expect(html).toContain('This condition is not available in PoE 2 My rules.');
    expect(html).toContain('disabled=""');
  });
});
