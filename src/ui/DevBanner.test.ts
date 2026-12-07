import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DevBanner from './DevBanner.tsx';

describe('DevBanner', () => {
  it('renders nothing in production', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, { env: 'production', commitSha: 'abcdef1234567' }),
    );
    expect(html).toBe('');
  });

  it('renders status banner with short commit link and production link in development', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, {
        env: 'development',
        commitSha: '1234567890abcdef',
        repoUrl: 'https://github.com/lordgreg/exilefoundry',
        prodUrl: 'https://exilefoundry.app',
      }),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('DEV ENVIRONMENT');
    expect(html).toContain('1234567');
    expect(html).not.toContain('1234567890abcdef</a>');
    expect(html).toContain('href="https://github.com/lordgreg/exilefoundry/commit/1234567890abcdef"');
    expect(html).toContain('href="https://exilefoundry.app"');
  });

  it('labels the preview lane separately and does not link to a PR', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, {
        env: 'preview',
        commitSha: '1234567890abcdef',
        repoUrl: 'https://github.com/lordgreg/exilefoundry',
        prodUrl: 'https://exilefoundry.app',
      }),
    );
    expect(html).toContain('PREVIEW ENVIRONMENT');
    expect(html).not.toContain('DEV ENVIRONMENT');
    expect(html).toContain('aria-label="Preview environment"');
    expect(html).not.toContain('/pull/');
    expect(html).toContain('https://github.com/lordgreg/exilefoundry/commit/1234567890abcdef');
  });

  it('renders plain-text short SHA when REPO_URL is unavailable', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, {
        env: 'development',
        commitSha: 'deadbeef1234',
        repoUrl: '',
        prodUrl: 'https://exilefoundry.app',
      }),
    );
    expect(html).toContain('DEV ENVIRONMENT');
    expect(html).toContain('deadbee');
    expect(html).not.toContain('/commit/');
  });
});
