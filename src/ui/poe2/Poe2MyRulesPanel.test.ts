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

function render(rules: Record<string, unknown>[] = [{ action: 'Show', Class: 'Crossbows' }]) {
  return renderToStaticMarkup(createElement(Poe2MyRulesPanel, {
    rules,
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
    expect(html).not.toMatch(/<details open=""><summary[^>]*>[\s\S]*?Advanced rules/);
    expect(html).toMatch(/<details open=""><summary[^>]*>Locked preset/);
    expect(html).toContain('lg:grid-cols-2');
    expect(html).toContain('My rules (1)');
    expect(html).toContain('Crossbows');
    expect(html).toContain('Test pasted item');
    expect(html).toContain('Quick chips');
    expect(html).toContain('Templates');
    expect(html).toContain('Locked preset (2)');
    expect(html).toContain('Search preset rules');
    expect(html).toContain('Legacy notice');
    expect(html).not.toContain('Paste clipboard text');
    expect(html).not.toContain('Rarity');
  });

  it('offers exact-copy only and explains unsupported preset semantics', () => {
    const html = render();
    expect(html).toContain('Copy exact rule into My rules');
    expect(html).toContain('This condition is not available in PoE 2 My rules.');
    expect(html).toContain('disabled=""');
  });

  it('labels candidate Hide rules as Hide rather than obscuring their action', () => {
    const html = render([{ action: 'Hide', Class: 'Waystones' }]);
    expect(html).toContain('Hide · Class: &quot;Waystones&quot;');
  });
});
