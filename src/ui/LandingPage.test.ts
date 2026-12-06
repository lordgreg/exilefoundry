import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LandingPage from './LandingPage.tsx';

describe('landing game chooser', () => {
  it('offers one entry into each game catalogue', () => {
    const html = renderToStaticMarkup(createElement(LandingPage));

    expect(html).toContain('exilefoundry-icon-512.webp');
    expect(html).toContain('href="./builds.html?game=poe1"');
    expect(html).toContain('href="./builds.html?game=poe2"');
    expect(html).toContain('Path of Exile 1');
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('Authored builds with technical validation at every step.');
    expect(html).toContain('Authored Path of Exile 2 guides in the shared catalogue.');
    expect(html).not.toContain('measured');
    expect(html.match(/<main/g)).toHaveLength(1);
  });
});
