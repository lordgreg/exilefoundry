import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RELEASES } from '../content/changelog.ts';
import { DISCORD_URL, REPO_URL } from '../core/site.ts';
import LandingPage, { showReleaseCard } from './LandingPage.tsx';

afterEach(() => {
  vi.useRealTimers();
});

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
    expect(html).toContain(`href="${REPO_URL}"`);
    expect(html).toContain(`href="${DISCORD_URL}"`);
    expect(html).toContain('rel="noreferrer noopener"');
    expect(html).not.toContain('BuildPath');
    expect(html).toContain('poe.ninja');
    expect(html).not.toContain('Start building');
    expect(html).not.toContain('Filter builder');
    expect(html.match(/<main/g)).toHaveLength(1);
  });

  it('hides the release card once the newest release is over a month old', () => {
    const latest = RELEASES[0]!;
    const released = new Date(`${latest.date}T00:00:00Z`);
    vi.useFakeTimers();
    vi.setSystemTime(released);

    expect(showReleaseCard(latest.date)).toBe(true);
    expect(renderToStaticMarkup(createElement(LandingPage))).toContain(
      'news-card',
    );

    vi.setSystemTime(new Date(released.getTime() + 31 * 24 * 60 * 60 * 1000));

    expect(showReleaseCard(latest.date)).toBe(false);
    expect(renderToStaticMarkup(createElement(LandingPage))).not.toContain(
      'news-card',
    );
  });
});
