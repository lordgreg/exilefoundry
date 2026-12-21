import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TierBoard from './TierBoard.tsx';
import TierListPage from './TierListPage.tsx';
import { tierListBuilds } from './tier-list-data.ts';

describe('tier list page', () => {
  it('renders the league-start board as its own destination for PoE 1', () => {
    const html = renderToStaticMarkup(createElement(TierListPage, { game: 'poe1' }));

    expect(html).toContain('<h1');
    expect(html).toContain('Build tier list');
    expect(html).toContain('League start');
    expect(html).toContain('Endgame bossing');
    expect(html).toContain('SSF');
    expect(html).toContain('href="/build/poe1/absolution-guardian.html"');
    expect(html).not.toContain('href="/build/poe1/meta-cyclone-of-tumult-slayer.html"');
    expect(html).toContain('not eligible for this board');
    expect(html).not.toContain('Design draft');
    expect(html).toContain('href="/tier-list.html?game=poe1"');
    expect(html).toContain('Tier List');
  });

  it('renders the same board for PoE 2 with game-scoped guide links', () => {
    const html = renderToStaticMarkup(createElement(TierListPage, { game: 'poe2' }));

    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('href="/build/poe2/essence-drain-lich.html"');
    expect(html).toContain('href="/tier-list.html?game=poe2"');
    expect(html).not.toContain('href="/build/poe1/absolution-guardian.html"');
  });

  it('leaves trade-required builds off the SSF board', () => {
    const html = renderToStaticMarkup(
      createElement(TierBoard, {
        builds: tierListBuilds('poe2'),
        categoryId: 'ssf',
        onCategoryChange: () => {},
      }),
    );

    expect(html).toContain('href="/build/poe2/essence-drain-lich.html"');
    expect(html).not.toContain('href="/build/poe2/sunder-titan.html"');
    expect(html).toContain('8 not eligible for this board');
  });
});
