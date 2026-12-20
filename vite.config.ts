import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readDeployEnv } from './scripts/deploy-env.mjs';
import { parsePreviewInfo } from './src/ui/preview-info.ts';
import { SITE_ORIGIN, siteOriginForEnv } from './src/core/site.ts';
import { siteGraph } from './src/core/seo.ts';
import { buildGuidePath, parseBuildGuidePath } from './src/core/build-urls.ts';
import { RELEASES } from './src/content/changelog.ts';
import {
  buildGuidePagesPlugin,
  loadBuildGuidePreviews,
  type BuildGuidePreview,
} from './scripts/build-guides/static-pages.ts';
import { officialAssetsDevPlugin } from './scripts/assets/official-tree/vite-plugin.ts';
import { gameLogosPlugin } from './scripts/assets/game-logos.ts';
import { poe1ItemIconsDevPlugin } from './scripts/assets/poe1-icons/vite-plugin.ts';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

const deployEnv = readDeployEnv();
const deployOrigin = siteOriginForEnv(deployEnv);
const commitSha = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || '';
// The preview branch records actual merge outcomes in its own commit. Cloudflare
// supplies that commit's SHA separately; embedding it in the file would be circular.
const previewInfoPath = resolve(root, '.preview-info.json');
const previewInfo = deployEnv === 'preview' && existsSync(previewInfoPath)
  ? parsePreviewInfo(readFileSync(previewInfoPath, 'utf8'))
  : null;
const guidePages = loadBuildGuidePreviews(root);
const officialAssetsPlugin = officialAssetsDevPlugin();
const poe1ItemIconsPlugin = poe1ItemIconsDevPlugin();
const poe2ItemIconsPlugin = poe1ItemIconsDevPlugin({ game: 'poe2' });

const PAGE_FILES = {
  main: 'index.html',
  filter: 'filter.html',
  changelog: 'changelog.html',
  filterSimulator: 'filter-simulator.html',
  filterAudit: 'filter-audit.html',
  build: 'build.html',
  builds: 'builds.html',
  tierList: 'tier-list.html',
  pob: 'pob.html',
  questChecklist: 'quest-checklist.html',
  findMyBuild: 'find-my-build.html',
} as const;

const NOINDEX_PAGES = new Set<string>(['filter-audit.html']);

const docsManifest = JSON.parse(
  readFileSync(new URL('./docs/manifest.json', import.meta.url), 'utf8'),
) as { sections: { pages: { slug: string }[] }[] };

/** Static docs pages built into `public/docs` by `npm run docs:build`. */
const DOC_PATHS = [
  '/docs/',
  ...docsManifest.sections.flatMap((section) =>
    section.pages.map((page) => `/docs/${page.slug}.html`),
  ),
];

/**
 * `lastmod` has to be useful: the newest release date moves when the site's
 * content moves, while a build timestamp would change on every deploy.
 */
const LATEST_RELEASE_DATE = RELEASES[0]?.date ?? '';

/** Site-wide identity graph, emitted into the static HTML of every page. */
function siteGraphTags(): HtmlTagDescriptor[] {
  return [
    {
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      children: JSON.stringify(siteGraph()).replace(/</g, '\\u003c'),
      injectTo: 'head',
    },
  ];
}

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

function deployEnvironmentPlugin(
  env: 'production' | 'development' | 'preview',
  guides: readonly BuildGuidePreview[],
): Plugin {
  return {
    name: 'exilefoundry-deploy-env',
    transformIndexHtml(html, ctx) {
      const pageName = basename(ctx.filename);
      const requestPath = (ctx.path ?? '').split(/[?#]/)[0] ?? '';
      const guideRoute = parseBuildGuidePath(requestPath);
      if (env !== 'production') {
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
            ...siteGraphTags(),
          ],
        };
      }

      const pagePath = guideRoute
        ? buildGuidePath(guideRoute.game, guideRoute.id)
        : pageName === 'index.html'
          ? '/'
          : `/${pageName}`;
      return [
        {
          tag: 'link',
          attrs: { rel: 'canonical', href: `${SITE_ORIGIN}${pagePath}` },
          injectTo: 'head',
        },
        ...siteGraphTags(),
      ];
    },
    generateBundle() {
      if (env === 'production') {
        const urls = [
          ...Object.values(PAGE_FILES)
            .filter((page) => !NOINDEX_PAGES.has(page))
            .map((page) => `${SITE_ORIGIN}${page === 'index.html' ? '/' : `/${page}`}`),
          ...guides.map((guide) => `${SITE_ORIGIN}${buildGuidePath(guide.game, guide.id)}`),
          ...DOC_PATHS.map((path) => `${SITE_ORIGIN}${path}`),
        ];

        const lastmod = LATEST_RELEASE_DATE
          ? `<lastmod>${LATEST_RELEASE_DATE}</lastmod>`
          : '';
        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((url) => `  <url><loc>${url}</loc>${lastmod}</url>`),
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
    deployEnvironmentPlugin(deployEnv, guidePages),
    buildGuidePagesPlugin(root, guidePages, deployOrigin),
    officialAssetsPlugin,
    poe1ItemIconsPlugin,
    poe2ItemIconsPlugin,
    gameLogosPlugin(),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ENV__: JSON.stringify(deployEnv),
    __SITE_ORIGIN__: JSON.stringify(deployOrigin),
    __COMMIT_SHA__: JSON.stringify(commitSha),
    __PREVIEW_INFO__: JSON.stringify(previewInfo),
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
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
