// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import TierBoard from './TierBoard.tsx';
import TierListPage from './TierListPage.tsx';
import { tierListBuilds } from './tier-list-data.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

async function mountTierList(game: 'poe1' | 'poe2', search: string) {
  window.history.replaceState(null, '', `/tier-list.html${search}`);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(TierListPage, { game }));
  });
  return host;
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  window.history.replaceState(null, '', '/');
});

function button(host: HTMLElement, label: string): HTMLButtonElement {
  const match = [...host.querySelectorAll('button')].find((candidate) =>
    candidate.textContent?.trim().startsWith(label),
  );
  if (!match) throw new Error(`Missing button: ${label}`);
  return match;
}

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

  it('keeps the selected board in the URL and restores it on reload', async () => {
    const host = await mountTierList('poe2', '?game=poe2&category=endgame');
    expect(button(host, 'Endgame bossing').getAttribute('aria-pressed')).toBe('true');
    expect(host.textContent).toContain('Sunder Titan');

    await act(async () => {
      button(host, 'SSF').click();
    });
    expect(window.location.search).toBe('?game=poe2&category=ssf');
    expect(button(host, 'SSF').getAttribute('aria-pressed')).toBe('true');
    expect(host.textContent).toContain('8 not eligible for this board');
    expect(host.textContent).not.toContain('Sunder Titan');

    const reloaded = await mountTierList('poe2', window.location.search);
    expect(button(reloaded, 'SSF').getAttribute('aria-pressed')).toBe('true');
    expect(reloaded.textContent).toContain('8 not eligible for this board');
    expect(reloaded.textContent).not.toContain('Sunder Titan');

    await act(async () => {
      button(reloaded, 'League start').click();
    });
    expect(window.location.search).toBe('?game=poe2');
    expect(button(reloaded, 'League start').getAttribute('aria-pressed')).toBe('true');
  });

  it('falls back to League start for an unknown category parameter', async () => {
    const host = await mountTierList('poe2', '?game=poe2&category=nope');
    expect(button(host, 'League start').getAttribute('aria-pressed')).toBe('true');
  });
});
