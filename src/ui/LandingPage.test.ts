import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LandingPage from './LandingPage.tsx';

describe('landing game chooser', () => {
  it('offers one build entry into each game catalogue', () => {
    const html = renderToStaticMarkup(createElement(LandingPage));

    expect(html).toContain('exilefoundry-icon-512.webp');
    expect(html).toContain('href="./builds.html?game=poe1"');
    expect(html).toContain('href="./builds.html?game=poe2"');
    expect(html).toContain('data-game="poe1"');
    expect(html).toContain('data-game="poe2"');
    expect(html).toContain('Path of Exile 1');
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('League-start to pinnacle bosses');
    expect(html).toContain('Guides built from PoE 2 data');
    expect(html).toContain('Authored steps');
    expect(html).toContain('Data-checked');
    expect(html).toContain('Matching filters');
    expect(html).toContain('href="/docs/"');
    expect(html).toContain('href="/changelog.html"');
    expect(html).toContain('poe.ninja');
    expect(html).not.toContain('Start building');
    expect(html).not.toContain('Filter builder');
    expect(html.match(/<main/g)).toHaveLength(1);
  });
});
