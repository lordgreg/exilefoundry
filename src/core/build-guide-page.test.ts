import { describe, expect, it } from 'vitest';
import {
  buildGuidePath,
  buildGuideSocialImagePath,
  parseBuildGuidePath,
} from './build-urls.ts';
import { renderBuildGuideHtml } from './build-guide-page.ts';

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      name="description"
      content="Generic guide description"
    />
    <meta property="og:title" content="Build Guide | ExileFoundry" />
    <meta property="og:description" content="Generic guide description" />
    <meta property="og:url" content="https://exilefoundry.app/build.html" />
    <meta property="og:image" content="https://exilefoundry.app/brand/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <link rel="canonical" href="https://exilefoundry.app/build.html" />
    <title>Build Guide | ExileFoundry</title>
  </head>
  <body></body>
</html>`;

describe('static build guide pages', () => {
  it('builds and parses shareable guide paths for both games', () => {
    expect(buildGuidePath('poe2', 'djinn-minion-disciple-of-varashta')).toBe(
      '/build/poe2/djinn-minion-disciple-of-varashta.html',
    );
    expect(parseBuildGuidePath('/build/poe2/djinn-minion-disciple-of-varashta.html')).toEqual({
      game: 'poe2',
      id: 'djinn-minion-disciple-of-varashta',
    });
    expect(parseBuildGuidePath('/build/poe1/absolution-guardian.html')?.game).toBe('poe1');
    // Cloudflare Pages (dev/preview) redirects ".html" to the extensionless URL.
    expect(parseBuildGuidePath('/build/poe2/djinn-minion-disciple-of-varashta')).toEqual({
      game: 'poe2',
      id: 'djinn-minion-disciple-of-varashta',
    });
    expect(parseBuildGuidePath('/build/poe1/absolution-guardian')).toEqual({
      game: 'poe1',
      id: 'absolution-guardian',
    });
    expect(parseBuildGuidePath('/build.html')).toBeNull();
    expect(buildGuideSocialImagePath('absolution-guardian')).toBe(
      '/builds/og/absolution-guardian.jpg',
    );
  });

  it('renders build-specific Open Graph metadata that link unfurlers can read', () => {
    const html = renderBuildGuideHtml(TEMPLATE, {
      game: 'poe2',
      id: 'djinn-minion-disciple-of-varashta',
      name: 'Djinn Minion Disciple of Varashta',
      summary: 'Command Kelari and Ruzhan while skeletons handle the battlefield.',
    });

    expect(html).toContain('<title>Djinn Minion Disciple of Varashta Build Guide | ExileFoundry</title>');
    expect(html).toContain(
      '<meta name="description" content="Command Kelari and Ruzhan while skeletons handle the battlefield." />',
    );
    expect(html).toContain(
      '<meta property="og:title" content="Djinn Minion Disciple of Varashta Build Guide | ExileFoundry" />',
    );
    expect(html).toContain(
      '<meta property="og:description" content="Command Kelari and Ruzhan while skeletons handle the battlefield." />',
    );
    expect(html).toContain(
      '<meta property="og:url" content="https://exilefoundry.app/build/poe2/djinn-minion-disciple-of-varashta.html" />',
    );
    expect(html).toContain(
      '<meta property="og:image" content="https://exilefoundry.app/builds/og/djinn-minion-disciple-of-varashta.jpg" />',
    );
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:image:height" content="675" />');
    expect(html).toContain(
      '<meta property="og:image:alt" content="Djinn Minion Disciple of Varashta key art" />',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://exilefoundry.app/build/poe2/djinn-minion-disciple-of-varashta.html" />',
    );
    expect(html).not.toContain('Generic guide description');
    expect(html).not.toContain('/brand/og-image.png');
  });

  it('uses the deployment origin for preview and DEV metadata', () => {
    const html = renderBuildGuideHtml(
      TEMPLATE,
      {
        game: 'poe2',
        id: 'djinn-minion-disciple-of-varashta',
        name: 'Djinn Minion Disciple of Varashta',
        summary: 'Command Kelari and Ruzhan while skeletons handle the battlefield.',
      },
      'https://preview.exilefoundry.app',
    );

    expect(html).toContain(
      '<meta property="og:url" content="https://preview.exilefoundry.app/build/poe2/djinn-minion-disciple-of-varashta.html" />',
    );
    expect(html).toContain(
      '<meta property="og:image" content="https://preview.exilefoundry.app/builds/og/djinn-minion-disciple-of-varashta.jpg" />',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://preview.exilefoundry.app/build/poe2/djinn-minion-disciple-of-varashta.html" />',
    );
  });

  it('escapes authored text and leaves development shells canonical-free', () => {
    const template = TEMPLATE.replace(/<link rel="canonical"[^>]*>/, '');
    const html = renderBuildGuideHtml(template, {
      game: 'poe1',
      id: 'test-guide',
      name: 'A "quoted" & dangerous name',
      summary: '<script>alert(1)</script>',
    });

    expect(html).toContain('A &quot;quoted&quot; &amp; dangerous name');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<link rel="canonical"');
  });
});
