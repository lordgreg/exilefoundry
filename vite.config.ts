import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readDeployEnv } from './scripts/deploy-env.mjs';
import { SITE_ORIGIN } from './src/core/site.ts';
import { officialAssetsDevEnabled } from './src/core/assets/official-tree/cache.ts';
import { officialAssetsDevPlugin } from './scripts/assets/official-tree/vite-plugin.ts';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

const deployEnv = readDeployEnv();
const commitSha = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || '';
const officialAssetsPlugin = officialAssetsDevPlugin({
  enabled: officialAssetsDevEnabled(process.env),
  projectRoot: root,
});

const PAGE_FILES = {
  main: 'index.html',
  filter: 'filter.html',
  changelog: 'changelog.html',
  demo: 'demo.html',
  filterAudit: 'filter-audit.html',
  build: 'build.html',
  builds: 'builds.html',
  poe2filter: 'poe2-filter.html',
} as const;

const NOINDEX_PAGES = new Set<string>(['filter-audit.html', 'poe2-filter.html']);

/**
 * Vite serves `public/docs/index.html` at `/docs/index.html` but falls back to
 * the app shell for `/docs/` in dev. Production hosts resolve the directory
 * index themselves; this keeps the dev Docs link working too.
 */
function docsIndexPlugin(): Plugin {
  return {
    name: 'exilefoundry-docs-index',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const url = request.url ?? '';
        if (url === '/docs' || url.startsWith('/docs?')) {
          request.url = '/docs/index.html';
        } else if (url.startsWith('/docs/') && !url.includes('.')) {
          request.url = '/docs/index.html';
        }
        next();
      });
    },
  };
}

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
    docsIndexPlugin(),
    deployEnvironmentPlugin(deployEnv),
    ...(officialAssetsPlugin ? [officialAssetsPlugin] : []),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ENV__: JSON.stringify(deployEnv),
    __COMMIT_SHA__: JSON.stringify(commitSha),
    'import.meta.env.EXILEFOUNDRY_OFFICIAL_ASSETS': JSON.stringify(
      process.env.EXILEFOUNDRY_OFFICIAL_ASSETS ?? '',
    ),
  },
  envPrefix: ['VITE_'],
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
