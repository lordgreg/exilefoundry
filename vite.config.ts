import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { SITE_ORIGIN } from './src/core/site.ts';
import { officialAssetsDevEnabled } from './src/core/assets/official-tree/cache.ts';
import { officialAssetsDevPlugin } from './scripts/assets/official-tree/vite-plugin.ts';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

const rawDeployEnv = process.env.DEPLOY_ENV;
if (rawDeployEnv && rawDeployEnv !== 'production' && rawDeployEnv !== 'development') {
  throw new Error(
    `Invalid DEPLOY_ENV "${rawDeployEnv}": expected "production" or "development".`,
  );
}
const deployEnv: 'production' | 'development' =
  rawDeployEnv === 'development' ? 'development' : 'production';
const commitSha = process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || '';
const officialAssetsPlugin = officialAssetsDevPlugin({
  enabled: officialAssetsDevEnabled(process.env),
});

const PAGE_FILES = {
  main: 'index.html',
  filter: 'filter.html',
  changelog: 'changelog.html',
  demo: 'demo.html',
  tests: 'tests.html',
  build: 'build.html',
  builds: 'builds.html',
  poe2builds: 'poe2-builds.html',
  poe2filter: 'poe2-filter.html',
} as const;

const NOINDEX_PAGES = new Set<string>(['tests.html', 'poe2-filter.html']);

function deployEnvironmentPlugin(env: 'production' | 'development'): Plugin {
  return {
    name: 'exilefoundry-deploy-env',
    transformIndexHtml(html, ctx) {
      const pageName = basename(ctx.filename);
      if (env === 'development') {
        const cleaned = html.replace(
          /\s*<meta\s+name=["']robots["'][^>]*>\s*/gi,
          '\n    ',
        );
        return {
          html: cleaned,
          tags: [
            {
              tag: 'meta',
              attrs: { name: 'robots', content: 'noindex, nofollow' },
              injectTo: 'head',
            },
          ],
        };
      }

      const pagePath = pageName === 'index.html' ? '/' : `/${pageName}`;
      return [
        {
          tag: 'link',
          attrs: { rel: 'canonical', href: `${SITE_ORIGIN}${pagePath}` },
          injectTo: 'head',
        },
      ];
    },
    generateBundle() {
      if (env === 'production') {
        const urls = Object.values(PAGE_FILES)
          .filter((page) => !NOINDEX_PAGES.has(page))
          .map((page) => `${SITE_ORIGIN}${page === 'index.html' ? '/' : `/${page}`}`);

        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
          '</urlset>',
          '',
        ].join('\n');

        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: sitemap,
        });
        this.emitFile({
          type: 'asset',
          fileName: 'robots.txt',
          source: `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
        });
      } else {
        this.emitFile({
          type: 'asset',
          fileName: 'robots.txt',
          source: 'User-agent: *\nDisallow: /\n',
        });
      }
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    deployEnvironmentPlugin(deployEnv),
    ...(officialAssetsPlugin ? [officialAssetsPlugin] : []),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ENV__: JSON.stringify(deployEnv),
    __COMMIT_SHA__: JSON.stringify(commitSha),
  },
  envPrefix: ['VITE_', 'EXILEFOUNDRY_OFFICIAL_ASSETS'],
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        Object.entries(PAGE_FILES).map(([key, file]) => [key, resolve(root, file)]),
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'agents/skills/*/tests/**/*.test.ts'],
  },
});
