import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AdvancedRules from './AdvancedRules.tsx';

describe('PoE 1 advanced rules panel', () => {
  it('starts collapsed and offers the rule editor on demand', () => {
    const html = renderToStaticMarkup(createElement(AdvancedRules, {
      baseRules: [],
      customRules: [],
      onChange: () => undefined,
    }));

    expect(html).toMatch(/<details class="min-w-0 rounded-xl/);
    expect(html).not.toMatch(/<details open=""><summary[^>]*>[\s\S]*?Advanced rules/);
    expect(html).toContain('Advanced rules');
    expect(html).toContain('Add rule');
    expect(html).not.toContain('Quick chips');
    expect(html).not.toContain('Templates');
    expect(html).toContain('No custom rules yet.');
    expect(html).toContain('Locked preset');
    expect(html).toContain('Test an item');
  });

  it('keeps the editor available for a simulator prefill', () => {
    const html = renderToStaticMarkup(createElement(AdvancedRules, {
      baseRules: [],
      customRules: [],
      prefill: { bases: 'Gold' },
      onChange: () => undefined,
    }));

    expect(html).toContain('Quick chips');
    expect(html).toContain('Add rule');
    expect(html).toContain('Cancel');
    expect(html).toContain('Gold');
  });
});
