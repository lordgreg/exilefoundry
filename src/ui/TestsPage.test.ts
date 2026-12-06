// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TestsPage from './TestsPage.tsx';

describe('PoE 1 Behaviour audit page', () => {
  it('renders a preset dropdown and the selected preset audit output', () => {
    const html = renderToStaticMarkup(createElement(TestsPage));
    expect(html).toContain('Behaviour audit');
    expect(html).toContain('aria-label="Select audit preset"');
    expect(html).toContain('shown by rule');
    expect(html).toContain('shown by default');
    expect(html).toContain('hidden');
    expect(html).toContain('variants');
    expect(html).toMatch(/<details[^>]*open/);
    expect(html.match(/<details[^>]*open/g)).toHaveLength(1);
    expect(html).toContain('<summary');
    expect(html).not.toContain('overflow-x-auto');
    expect(html).not.toContain('writing-mode:vertical-rl');
  });
});
