import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DISCORD_URL, REPO_URL, SITE_NAME } from '../core/site.ts';
import { APP_VERSION } from '../version.ts';
import SiteHeader from './SiteHeader.tsx';
import {
  filterToolHref,
  pageGame,
  gameSelectionDestination,
  pobPageHref,
  sharedNavHref,
  tierListPageHref,
} from './site-header-navigation.ts';

describe('site header game selection', () => {
  it('switches between matching filter tools', () => {
    expect(gameSelectionDestination('poe2', 'filter')).toBe(
      '/filter.html?game=poe2',
    );
    expect(gameSelectionDestination('poe2', 'demo')).toBe(
      '/filter-simulator.html#game=poe2',
    );
    expect(gameSelectionDestination('poe2', 'builds')).toBe(
      '/builds.html?game=poe2',
    );
  });

  it('switches detail pages to the other game catalogue, not an incompatible id', () => {
    expect(gameSelectionDestination('poe2', 'build')).toBe(
      '/builds.html?game=poe2',
    );
    expect(gameSelectionDestination('poe1', 'builds')).toBe(
      '/builds.html?game=poe1',
    );
    expect(gameSelectionDestination('poe1', 'filter')).toBe('/filter.html');
    expect(gameSelectionDestination('poe1', 'demo')).toBe('/filter-simulator.html');
    expect(gameSelectionDestination('poe1', 'tier-list')).toBe('/tier-list.html?game=poe1');
    expect(gameSelectionDestination('poe2', 'tier-list')).toBe('/tier-list.html?game=poe2');
    expect(gameSelectionDestination('poe1', 'pob')).toBe('/pob.html?game=poe1');
    expect(gameSelectionDestination('poe2', 'pob')).toBe('/pob.html?game=poe2');
    expect(pobPageHref('poe1')).toBe('/pob.html?game=poe1');
    expect(pobPageHref('poe2')).toBe('/pob.html?game=poe2');
  });

  it('keeps shared navigation game-aware', () => {
    expect(sharedNavHref('builds', 'poe1')).toBe('/builds.html?game=poe1');
    expect(sharedNavHref('builds', 'poe2')).toBe('/builds.html?game=poe2');
    expect(tierListPageHref('poe1')).toBe('/tier-list.html?game=poe1');
    expect(tierListPageHref('poe2')).toBe('/tier-list.html?game=poe2');
    expect(sharedNavHref('filter', 'poe1')).toBe('/filter.html');
    expect(sharedNavHref('filter', 'poe2')).toBe(
      '/filter.html?game=poe2',
    );
    expect(filterToolHref('tests', 'poe2')).toBe('/filter-audit.html#game=poe2');
    expect(filterToolHref('demo', 'poe2')).toBe('/filter-simulator.html#game=poe2');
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
    expect(markup).toContain('href="/"');
    expect(markup).toContain('class="size-12 shrink-0 rounded-md"');
    expect(markup).toContain('aria-label="Game selection"');
    expect(markup).toContain('Path of Exile 1');
    expect(markup).toContain('Path of Exile 2');
    expect(markup).toContain('aria-pressed="true" data-game="poe1"');
    expect(markup).toContain('aria-pressed="false" data-game="poe2"');
    expect(markup).toContain('/assets/game-logos/poe1.png');
    expect(markup).toContain('/assets/game-logos/poe2.png');
    expect(markup).not.toContain('Game selector design');
    expect(markup.indexOf('aria-label="Game selection"')).toBeLessThan(
      markup.indexOf('aria-label="Site"'),
    );
    expect(markup).toContain('href="/tier-list.html?game=poe1"');
    expect(markup).toContain('>Tier List</a>');
    expect(markup).toContain('href="/pob.html?game=poe1"');
    expect(markup).toContain('>PoB Sheet</a>');
  });

  it('marks PoB Sheet as its own destination instead of highlighting Builds or Filter', () => {
    const markup = renderToStaticMarkup(
      createElement(SiteHeader, { active: 'pob', game: 'poe2' }),
    );
    const openingTag = (href: string) => {
      const hrefIndex = markup.indexOf(`href="${href}"`);
      expect(hrefIndex).toBeGreaterThan(-1);
      return markup.slice(markup.lastIndexOf('<a', hrefIndex), markup.indexOf('>', hrefIndex) + 1);
    };
    expect(openingTag('/pob.html?game=poe2')).toContain('aria-current="page"');
    expect(openingTag('/builds.html?game=poe2')).not.toContain('aria-current');
    expect(openingTag('/filter.html?game=poe2')).not.toContain('aria-current');
  });

  it('marks Tier List as its own destination instead of highlighting Builds', () => {
    const markup = renderToStaticMarkup(
      createElement(SiteHeader, { active: 'tier-list', game: 'poe2' }),
    );
    const openingTag = (href: string) => {
      const hrefIndex = markup.indexOf(`href="${href}"`);
      expect(hrefIndex).toBeGreaterThan(-1);
      return markup.slice(markup.lastIndexOf('<a', hrefIndex), markup.indexOf('>', hrefIndex) + 1);
    };
    expect(openingTag('/tier-list.html?game=poe2')).toContain('aria-current="page"');
    expect(openingTag('/builds.html?game=poe2')).not.toContain('aria-current');
  });

  it('always exposes the PoE 2 filter, demo and audit navigation', () => {
    const markup = renderToStaticMarkup(
      createElement(SiteHeader, { active: 'builds', game: 'poe2' }),
    );
    expect(markup).toContain('href="/filter.html?game=poe2"');
    expect(markup).not.toContain('Filter unavailable');
    expect(markup).toContain('aria-pressed="true" data-game="poe2"');
    expect(markup).toContain('aria-pressed="false" data-game="poe1"');
  });

  it('offers search for both games and shows the changelog version badge', () => {
    for (const game of ['poe1', 'poe2'] as const) {
      const markup = renderToStaticMarkup(
        createElement(SiteHeader, { active: 'builds', game }),
      );
      expect(markup).toContain('aria-label="Search (Ctrl+K)"');
      expect(markup).not.toContain('Search unavailable');
      expect(markup).not.toContain('Search currently covers');
      expect(markup).toContain('href="/changelog.html"');
      expect(markup).toContain('aria-label="Changelog"');
      expect(markup).toContain(`>v${APP_VERSION}</kbd>`);
      expect(markup).not.toContain('>Changelog<');
      expect(markup.indexOf(`${SITE_NAME} on GitHub`)).toBeLessThan(
        markup.indexOf('href="/changelog.html"'),
      );
      expect(markup).toContain(`href="${REPO_URL}"`);
      expect(markup).toContain(`href="${DISCORD_URL}"`);
      expect(markup).toContain('rel="noreferrer noopener"');
    }
  });
});
