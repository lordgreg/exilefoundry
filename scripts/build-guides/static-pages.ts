import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { buildGuidePath, parseBuildGuidePath } from '../../src/core/build-urls.ts';
import {
  renderBuildGuideHtml,
  type BuildGuidePreview,
} from '../../src/core/build-guide-page.ts';
import { SITE_ORIGIN } from '../../src/core/site.ts';

export type { BuildGuidePreview };

/** Build metadata needed for static guide pages, in stable catalogue order. */
function previewsFor(game: 'poe1' | 'poe2', directory: string): BuildGuidePreview[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const guide = JSON.parse(readFileSync(join(directory, name), 'utf8')) as {
        id: string;
        name: string;
        summary: string;
      };
      return {
        game,
        id: guide.id,
        name: guide.name,
        summary: guide.summary,
      };
    });
}

export function loadBuildGuidePreviews(root: string): BuildGuidePreview[] {
  return [
    ...previewsFor('poe1', resolve(root, 'src/builds-poe1')),
    ...previewsFor('poe2', resolve(root, 'src/builds-poe2')),
  ];
}

/**
 * Emits one static HTML document per guide with its own Open Graph and Twitter
 * metadata. Social crawlers do not execute the app or receive URL fragments,
 * so the shared guide shell alone cannot describe an individual build.
 */
export function buildGuidePagesPlugin(
  root: string,
  guides: readonly BuildGuidePreview[],
  origin = SITE_ORIGIN,
): Plugin {
  const templatePath = resolve(root, 'build.html');
  const byRoute = new Map(guides.map((guide) => [`${guide.game}/${guide.id}`, guide]));
  let outDir = resolve(root, 'dist');
  return {
    name: 'exilefoundry-build-guide-pages',
    configResolved(config) {
      outDir = resolve(root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const rawUrl = request.url ?? '/';
        const pathname = rawUrl.split('?')[0] ?? '/';
        const route = parseBuildGuidePath(pathname);
        if (!route) return next();
        const guide = byRoute.get(`${route.game}/${route.id}`);
        if (!guide) return next();
        try {
          const template = readFileSync(templatePath, 'utf8');
          const html = renderBuildGuideHtml(template, guide, origin);
          void server.transformIndexHtml(rawUrl, html).then((transformed) => {
            response.statusCode = 200;
            response.setHeader('Content-Type', 'text/html; charset=utf-8');
            response.end(transformed);
          }, next);
        } catch (error) {
          next(error);
        }
      });
    },
    closeBundle() {
      const builtShell = resolve(outDir, 'build.html');
      if (!existsSync(builtShell)) return;
      const template = readFileSync(builtShell, 'utf8');
      for (const guide of guides) {
        const target = resolve(outDir, buildGuidePath(guide.game, guide.id).replace(/^\//, ''));
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, renderBuildGuideHtml(template, guide, origin));
      }
    },
  };
}
