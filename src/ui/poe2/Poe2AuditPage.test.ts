import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Poe2AuditPage from './Poe2AuditPage.tsx';

describe('PoE 2 Behaviour audit page', () => {
  it('renders local candidate outcomes across selections and evidence samples', () => {
    const html = renderToStaticMarkup(createElement(Poe2AuditPage));
    expect(html).toContain('Behaviour audit');
    expect(html).toContain('offline candidate evaluator');
    expect(html).toContain('not verified');
    expect(html).toContain('aria-label="Select audit preset"');
    expect(html).toContain('From Scratch');
    expect(html).toContain('Family');
    expect(html).toContain('Ascendancy');
    expect(html).toContain('Build fixture');
    expect(html).toMatch(/<details[^>]*open/);
    expect(html.match(/<details[^>]*open/g)).toHaveLength(1);
    expect(html).toContain('<summary');
    expect(html).toContain('Waystone');
    expect(html).toContain('Orb of Transmutation');
    expect(html).toContain('No candidate match');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('aria-pressed="false"');
    expect(html).not.toContain('GO');
    expect(html).not.toContain('STOP');
  }, 20_000);
});
