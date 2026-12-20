import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { buildDocs } from './build-docs.mjs';
import { readDeployEnv } from '../deploy-env.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

const ROOT_SITE_PAGES = new Set([
  '/',
  '/index.html',
  '/filter.html',
  '/builds.html',
  '/build.html',
  '/pob.html',
  '/changelog.html',
  '/filter-simulator.html',
  '/filter-audit.html',
]);

const ALLOWED_EXTERNAL_PREFIXES = [
  'https://github.com/lordgreg/exilefoundry',
  'https://exilefoundry.app',
  'https://discord.gg/',
];

// External source attribution is intentionally limited to the two approved
// artwork references on the licensing page, not entire third-party domains.
const LICENSING_LOGO_SOURCE_URLS = new Set([
  'https://en.wikipedia.org/wiki/File:Path_of_Exile_Logo.png',
  'https://cdn.cloudflare.steamstatic.com/steam/apps/2694490/logo.png',
]);

function stripHash(href) {
  const idx = href.indexOf('#');
  return idx === -1 ? href : href.slice(0, idx);
}

test('docs generator builds all manifest pages with valid links and metadata', async () => {
  const manifest = JSON.parse(
    await readFile(resolve(ROOT, 'docs/manifest.json'), 'utf8'),
  );
  const allPages = manifest.sections.flatMap((s) => s.pages);
  const authoredSlugs = new Set(allPages.map((page) => page.slug));
  assert.equal(authoredSlugs.size, 13, 'expected 13 authored docs pages');

  const outDir = await mkdtemp(join(tmpdir(), 'exilefoundry-docs-'));
  try {
    const result = await buildDocs({ rootDir: ROOT, outDir, deployEnv: 'production' });
    assert.equal(result.count, allPages.length + 1);

    const expectedFiles = ['index.html', ...allPages.map((p) => `${p.slug}.html`)];
    for (const file of expectedFiles) {
      assert.ok(existsSync(join(outDir, file)), `missing generated file: ${file}`);
    }

    for (const file of expectedFiles) {
      const slug = file === 'index.html' ? null : file.replace(/\.html$/, '');
      const html = await readFile(join(outDir, file), 'utf8');

      assert.ok(!html.includes('\r\n'), `${file}: expected LF line endings`);
      assert.match(html, /<html lang="en">/, `${file}: missing lang="en"`);

      const h1Matches = html.match(/<h1[\s>]/g) ?? [];
      assert.equal(
        h1Matches.length,
        1,
        `${file}: expected exactly 1 <h1>, found ${h1Matches.length}`,
      );

      const titleMatch = html.match(/<title>([^<]+)<\/title>/);
      assert.ok(titleMatch && titleMatch[1].trim().length > 0, `${file}: missing <title>`);

      assert.match(
        html,
        /<link rel="canonical" href="https:\/\/exilefoundry\.app\/docs\//,
        `${file}: expected the production canonical URL`,
      );
      assert.ok(
        !html.includes('name="robots"'),
        `${file}: production pages must not carry a robots directive`,
      );

      const descMatch = html.match(
        /<meta name="description" content="([^"]+)"/,
      );
      assert.ok(
        descMatch && descMatch[1].trim().length > 0,
        `${file}: missing meta description`,
      );

      // Every published page is authored documentation, so the legacy brand check
      // applies to all pages and the generated hub index.
      if (slug === null || authoredSlugs.has(slug)) {
        assert.ok(
          !html.includes('BuildPath') && !html.includes('buildpath'),
          `${file}: authored docs page must not contain legacy brand name`,
        );
      }

      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      for (const rawHref of hrefs) {
        if (rawHref.startsWith('#')) {
          continue;
        }

        if (/^https?:\/\//i.test(rawHref)) {
          if (slug === null || authoredSlugs.has(slug)) {
            assert.ok(
              ALLOWED_EXTERNAL_PREFIXES.some((prefix) => rawHref.startsWith(prefix)) ||
                (slug === 'licensing' && LICENSING_LOGO_SOURCE_URLS.has(rawHref)),
              `${file}: unexpected external URL on authored page: ${rawHref}`,
            );
          }
          continue;
        }

        const pathOnly = stripHash(rawHref);
        if (pathOnly.startsWith('./')) {
          const targetFile = pathOnly.slice(2);
          assert.ok(
            existsSync(join(outDir, targetFile)),
            `${file}: broken relative docs link ${rawHref}`,
          );
          continue;
        }

        if (pathOnly === '/docs/' || pathOnly === '/docs/index.html') {
          assert.ok(existsSync(join(outDir, 'index.html')), `${file}: broken /docs/ link`);
          continue;
        }

        if (pathOnly.startsWith('/docs/')) {
          const targetFile = pathOnly.slice('/docs/'.length);
          assert.ok(
            existsSync(join(outDir, targetFile)),
            `${file}: broken /docs/ link ${rawHref}`,
          );
          continue;
        }

        if (pathOnly.startsWith('/brand/')) {
          const brandPath = resolve(ROOT, 'public', pathOnly.slice(1));
          assert.ok(existsSync(brandPath), `${file}: missing brand asset ${rawHref}`);
          continue;
        }

        assert.ok(
          ROOT_SITE_PAGES.has(pathOnly),
          `${file}: unresolved internal href ${rawHref}`,
        );
      }

      const imageSources = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(
        (match) => match[1],
      );
      for (const rawSrc of imageSources) {
        if (/^https?:\/\//i.test(rawSrc) || /^data:/i.test(rawSrc)) continue;
        if (rawSrc.startsWith('./')) {
          assert.ok(
            existsSync(join(outDir, rawSrc.slice(2))),
            `${file}: broken relative image ${rawSrc}`,
          );
          continue;
        }
        if (rawSrc.startsWith('/brand/')) {
          assert.ok(
            existsSync(resolve(ROOT, 'public', rawSrc.slice(1))),
            `${file}: missing brand image ${rawSrc}`,
          );
          continue;
        }
        assert.fail(`${file}: unresolved image source ${rawSrc}`);
      }
    }
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

async function withDeployEnv(value, run) {
  const previous = process.env.DEPLOY_ENV;
  if (value === undefined) delete process.env.DEPLOY_ENV;
  else process.env.DEPLOY_ENV = value;
  try {
    return await run();
  } finally {
    if (previous === undefined) delete process.env.DEPLOY_ENV;
    else process.env.DEPLOY_ENV = previous;
  }
}

test('development builds are noindex and omit the production canonical', async () => {
  const manifest = JSON.parse(
    await readFile(resolve(ROOT, 'docs/manifest.json'), 'utf8'),
  );
  const allPages = manifest.sections.flatMap((s) => s.pages);
  const outDir = await mkdtemp(join(tmpdir(), 'exilefoundry-docs-dev-'));
  try {
    await buildDocs({ rootDir: ROOT, outDir, deployEnv: 'development' });

    const expectedFiles = ['index.html', ...allPages.map((p) => `${p.slug}.html`)];
    for (const file of expectedFiles) {
      const html = await readFile(join(outDir, file), 'utf8');
      assert.match(
        html,
        /<meta name="robots" content="noindex, nofollow" \/>/,
        `${file}: development page must be noindex`,
      );
      assert.ok(
        !html.includes('rel="canonical"'),
        `${file}: development page must not declare a production canonical`,
      );
    }
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

test('rejects an unknown DEPLOY_ENV', async () => {
  await assert.rejects(
    () =>
      withDeployEnv('staging', () =>
        buildDocs({
          rootDir: ROOT,
          outDir: join(tmpdir(), 'exilefoundry-docs-invalid-env'),
        }),
      ),
    /Invalid DEPLOY_ENV "staging": expected "production", "development" or "preview"\./,
  );
});

test('Cloudflare preview lane resolves to preview, not development', () => {
  assert.equal(readDeployEnv({ CF_PAGES_BRANCH: 'preview' }), 'preview');
  assert.equal(readDeployEnv({ CF_PAGES_BRANCH: 'develop' }), 'development');
  assert.equal(readDeployEnv({ CF_PAGES_BRANCH: 'master' }), 'production');
  assert.equal(readDeployEnv({ DEPLOY_ENV: 'preview' }), 'preview');
  assert.throws(
    () => readDeployEnv({ DEPLOY_ENV: 'staging' }),
    /Invalid DEPLOY_ENV "staging": expected "production", "development" or "preview"\./,
  );
});

test('Cloudflare development branches automatically select development for generated docs', async () => {
  const previous = process.env.CF_PAGES_BRANCH;
  const outDir = await mkdtemp(join(tmpdir(), 'exilefoundry-docs-cloudflare-'));
  try {
    for (const branch of ['develop', 'preview']) {
      process.env.CF_PAGES_BRANCH = branch;
      await withDeployEnv(undefined, () => buildDocs({ rootDir: ROOT, outDir }));
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
      assert.ok(!html.includes('rel="canonical"'));
    }

    for (const branch of ['master', 'feature/example']) {
      process.env.CF_PAGES_BRANCH = branch;
      await withDeployEnv(undefined, () => buildDocs({ rootDir: ROOT, outDir }));
      assert.match(await readFile(join(outDir, 'index.html'), 'utf8'), /rel="canonical"/);
    }
    process.env.CF_PAGES_BRANCH = 'develop';
    await withDeployEnv('production', () => buildDocs({ rootDir: ROOT, outDir }));
    assert.match(await readFile(join(outDir, 'index.html'), 'utf8'), /rel="canonical"/);
  } finally {
    if (previous === undefined) delete process.env.CF_PAGES_BRANCH;
    else process.env.CF_PAGES_BRANCH = previous;
    await rm(outDir, { recursive: true, force: true });
  }
});
