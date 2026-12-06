import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import SiteHeader from './SiteHeader.tsx';
import {
  filterToolHref,
  pageGame,
  gameSelectionDestination,
  sharedNavHref,
} from './siteHeaderNavigation.ts';

describe('site header game selection', () => {
  it('switches between matching filter tools only in the local candidate', () => {
    expect(gameSelectionDestination('poe2', 'filter', true)).toBe(
      './poe2-filter.html#game=poe2',
    );
    expect(gameSelectionDestination('poe2', 'demo', true)).toBe(
      './demo.html#game=poe2',
    );
    expect(gameSelectionDestination('poe2', 'filter', false)).toBe(
      './builds.html?game=poe2',
    );
    expect(gameSelectionDestination('poe2', 'demo', false)).toBe(
      './builds.html?game=poe2',
    );
  });

  it('switches detail pages to the other game catalogue, not an incompatible id', () => {
    expect(gameSelectionDestination('poe2', 'build', true)).toBe(
      './builds.html?game=poe2',
    );
    expect(gameSelectionDestination('poe1', 'builds', true)).toBe(
      './builds.html?game=poe1',
    );
    expect(gameSelectionDestination('poe1', 'filter', true)).toBe(
      './filter.html',
    );
    expect(gameSelectionDestination('poe1', 'demo', true)).toBe('./demo.html');
  });

  it('keeps shared navigation game-aware and marks unavailable tools', () => {
    expect(sharedNavHref('builds', 'poe1', false)).toBe(
      './builds.html?game=poe1',
    );
    expect(sharedNavHref('builds', 'poe2', false)).toBe('./builds.html?game=poe2');
    expect(sharedNavHref('filter', 'poe1', false)).toBe('./filter.html');
    expect(sharedNavHref('filter', 'poe2', true)).toBe(
      './poe2-filter.html#game=poe2',
    );
    expect(sharedNavHref('filter', 'poe2', false)).toBeNull();
    expect(filterToolHref('tests', 'poe2', true)).toBe('./filter-audit.html#game=poe2');
    expect(filterToolHref('tests', 'poe2', false)).toBeNull();
    expect(filterToolHref('demo', 'poe2', false)).toBeNull();
  });

  it('resolves the selected game for the shared catalogue and guide routes', () => {
    expect(pageGame('?game=poe2')).toBe('poe2');
    expect(pageGame('?game=poe1')).toBe('poe1');
    expect(pageGame('')).toBe('poe1');
  });

  it('renders the full-size brand and grouped, accessible game controls above shared navigation', () => {
    const markup = renderToStaticMarkup(
      createElement(SiteHeader, { active: 'builds' }),
    );

    expect(markup).toContain('exilefoundry-icon-512.webp');
    expect(markup).toContain('href="./"');
    expect(markup).toContain('class="size-12 shrink-0 rounded-md"');
    expect(markup).toContain('aria-label="Game selection"');
    expect(markup).toContain('Path of Exile 1');
    expect(markup).toContain('Path of Exile 2');
    expect(markup).toContain('aria-pressed="true" data-game="poe1"');
    expect(markup.indexOf('aria-label="Game selection"')).toBeLessThan(
      markup.indexOf('aria-label="Site"'),
    );
  });

  it('gates PoE 2 filter navigation to the local candidate build', async () => {
    const renderCandidate = async (enabled: '0' | '1') => {
      vi.stubEnv('VITE_POE2_BETA_CANDIDATE', enabled);
      vi.resetModules();
      const { default: Header } = await import('./SiteHeader.tsx');
      return renderToStaticMarkup(
        createElement(Header, { active: 'builds', game: 'poe2' }),
      );
    };

    try {
      const production = await renderCandidate('0');
      expect(production).toContain('Filter unavailable');
      expect(production).toContain('Search unavailable');
      expect(production).toContain('aria-disabled="true"');
      expect(production).not.toContain('href="./poe2-filter.html#game=poe2"');

      const candidate = await renderCandidate('1');
      expect(candidate).toContain('href="./poe2-filter.html#game=poe2"');
      expect(candidate).not.toContain('Filter unavailable');
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
