import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { REPO_URL, SITE_NAME, SITE_TAGLINE } from '../core/site.ts';
import { BUILD_VERSION } from '../compiled-data/builds.ts';
import { APP_VERSION } from '../version.ts';
import SiteFooter from './SiteFooter.tsx';

describe('site footer', () => {
  it('renders site identity, attribution and useful links', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));

    expect(html).toContain(SITE_NAME);
    expect(html).toContain(SITE_TAGLINE);
    expect(html).toContain(
      'ExileFoundry isn&#x27;t affiliated with or endorsed by Grinding Gear Games.',
    );
    expect(html).toContain(
      'Base item data from RePoE; economy data, when shown, from',
    );
    expect(html).toContain('href="https://poe.ninja/"');
    expect(html).toContain('>poe.ninja</a>.');
    expect(html).toContain('href="/docs/licence.html"');
    expect(html).toContain(`href="${REPO_URL}"`);
    expect(html).toContain(`builds ${BUILD_VERSION} · app ${APP_VERSION}`);
  });

  it('renders exactly one landmark footer with every destination', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));

    expect(html.match(/<footer/g)).toHaveLength(1);

    for (const [href, label] of [
      ['/', 'Home'],
      ['/filter.html', 'Filter'],
      ['/docs/', 'Docs'],
      ['/changelog.html', 'Changelog'],
      ['/docs/validation.html', 'Validation'],
      ['/docs/community.html', 'Community'],
    ] as const) {
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain(`>${label}</a>`);
    }

    expect(html).toContain(`href="${REPO_URL}"`);
    expect(html).toContain('rel="noreferrer noopener"');
    expect(html).toContain('target="_blank"');
  });

  it('does not rely on colour alone to mark links', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));

    // Every link carries an underline or a focus ring class, so neither the
    // resting state nor keyboard focus is conveyed by colour only.
    for (const anchor of html.match(/<a [^>]*>/g) ?? []) {
      expect(anchor).toMatch(/underline|focus-visible:ring/);
    }
  });
});
