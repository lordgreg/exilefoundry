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

  it('shows a live drop-style example inside the Style section', () => {
    const html = renderToStaticMarkup(createElement(AdvancedRules, {
      baseRules: [],
      customRules: [],
      prefill: { bases: 'Divine Orb' },
      onChange: () => undefined,
    }));

    expect(html).toContain('Style');
    expect(html).toContain('Drop preview');
    expect(html).toContain('Divine Orb');
    expect(html).toMatch(/background-color:rgba\(/);
  });

  it('uses the active theme and category colours for new custom rules', () => {
    const html = renderToStaticMarkup(createElement(AdvancedRules, {
      baseRules: [],
      customRules: [],
      prefill: { classes: ['Sceptres'], bases: 'Rattling Sceptre', rarity: 'Rare' },
      game: 'poe2',
      themeId: 'rarity',
      onChange: () => undefined,
    }));

    expect(html).toContain('type="color"');
    expect(html).toContain('Drop preview');
    expect(html).not.toContain('Appearance');
  });
});
