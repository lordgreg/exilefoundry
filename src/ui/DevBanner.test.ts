import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DevBanner from './DevBanner.tsx';
import { parsePreviewInfo } from './preview-info.ts';

const previewInfo = {
  baseSha: 'a'.repeat(40),
  included: [
    { number: 409, title: 'Assets', headSha: 'b'.repeat(40) },
    { number: 410, title: 'PoB exports', headSha: 'c'.repeat(40) },
  ],
  conflicting: [{ number: 411, title: 'Conflicting feature', headSha: 'd'.repeat(40) }],
};

describe('DevBanner', () => {
  it('renders nothing in production', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, { env: 'production', commitSha: 'abcdef1234567', previewInfo }),
    );
    expect(html).toBe('');
  });

  it('renders status banner with short commit link and production link in development', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, {
        env: 'development',
        previewInfo,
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
    expect(html).not.toContain('/pull/');
    expect(html).not.toContain('overflow-x-auto');
  });

  it('labels a legacy preview without claiming which PRs it includes', () => {
    const html = renderToStaticMarkup(
      createElement(DevBanner, {
        env: 'preview',
        previewInfo: null,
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

  it('links all actual included and conflicting PRs with title and status on one scrollable line', () => {
    const html = renderToStaticMarkup(createElement(DevBanner, {
      env: 'preview', commitSha: '48c7658bbb', previewInfo,
    }));
    expect(html).toContain('/commit/48c7658bbb');
    expect(html).toContain('/pull/409');
    expect(html).toContain('/pull/410');
    expect(html).toContain('/pull/411');
    expect(html).toContain('title="Included in preview — #409: Assets"');
    expect(html).toContain('title="Skipped due to merge conflict — #411: Conflicting feature"');
    expect(html).toContain('text-emerald-300');
    expect(html).toContain('text-orange-300');
    expect(html).toContain('flex-nowrap');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('overflow-x-auto');
    expect(html).not.toMatch(/\bflex-wrap\b/);
    expect(html).not.toContain('Develop only');
  });

  it('distinguishes known empty merge results from missing metadata', () => {
    const html = renderToStaticMarkup(createElement(DevBanner, {
      env: 'preview', previewInfo: { ...previewInfo, included: [], conflicting: [] },
    }));
    expect(html).toContain('Develop only');
    expect(html).not.toContain('/pull/');
    const legacy = renderToStaticMarkup(createElement(DevBanner, { env: 'preview', previewInfo: null }));
    expect(legacy).not.toContain('Develop only');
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


describe('parsePreviewInfo', () => {
  it('uses the recorded merge outcomes and head SHAs', () => {
    expect(parsePreviewInfo(JSON.stringify(previewInfo))).toEqual(previewInfo);
  });

  it('rejects invalid metadata rather than reporting a misleading deployment', () => {
    expect(() => parsePreviewInfo('{}')).toThrow('Invalid');
    expect(() => parsePreviewInfo(JSON.stringify({ ...previewInfo, included: [{ number: -1 }] }))).toThrow('Invalid');
    expect(() => parsePreviewInfo(JSON.stringify({ ...previewInfo, conflicting: previewInfo.included }))).toThrow('Duplicate PR');
  });
});
