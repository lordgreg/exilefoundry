import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('dedicated PoE 2 filter page', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('keeps the production page disabled and noindex', async () => {
    vi.stubEnv('VITE_POE2_BETA_CANDIDATE', '0');
    vi.resetModules();
    const { default: Poe2FilterPage } = await import('./Poe2FilterPage.tsx');
    const html = renderToStaticMarkup(createElement(Poe2FilterPage));

    expect(html).toContain('Filter candidate unavailable');
    expect(html).toContain('Production builds keep the PoE 2 candidate disabled.');
    expect(html).not.toContain('Compile filter');
  });

  it('renders the empty shared builder only when the local candidate flag is enabled', async () => {
    vi.stubEnv('VITE_POE2_BETA_CANDIDATE', '1');
    vi.resetModules();
    const { default: Poe2FilterPage } = await import('./Poe2FilterCandidate.tsx');
    const html = renderToStaticMarkup(createElement(Poe2FilterPage));

    expect(html).toContain('Nothing is selected yet');
    expect(html).not.toContain('Generate candidate filter');
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('How to install');
  });
});
