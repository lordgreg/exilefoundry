import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import {
  OFFICIAL_ASSETS_URL_PREFIX,
  officialAssetsCacheRoot,
  officialAssetsManifestPath,
  parseOfficialAssetRequestPath,
} from '../../../src/core/assets/official-tree/cache.ts';
import { parseOfficialTreeManifest } from '../../../src/core/assets/official-tree/manifest.ts';
import { findOfficialTreeSource } from '../../../src/core/assets/official-tree/sources.ts';
import { serveOfficialAssetRequest } from './serve.ts';

export interface OfficialAssetsDevPluginOptions {
  readonly enabled: boolean;
  /** Test seam; defaults to the XDG external cache root. */
  readonly cacheRoot?: string;
}

function end(res: ServerResponse, status: number, reason: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(reason);
}

function requestPath(req: IncomingMessage): string | null {
  const raw = req.url;
  if (typeof raw !== 'string' || raw.length === 0) return null;
  const query = raw.indexOf('?');
  return query === -1 ? raw : raw.slice(0, query);
}

async function middleware(
  cacheRoot: string,
  req: IncomingMessage,
  res: ServerResponse,
  next: (error?: unknown) => void,
): Promise<void> {
  const pathname = requestPath(req);
  if (!pathname || !pathname.startsWith(OFFICIAL_ASSETS_URL_PREFIX)) {
    next();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    end(res, 405, 'method not allowed');
    return;
  }
  const request = parseOfficialAssetRequestPath(pathname);
  if (!request) {
    end(res, 400, 'invalid official asset path');
    return;
  }
  const source = findOfficialTreeSource(request.sourceId);
  if (!source) {
    end(res, 404, 'unknown source');
    return;
  }
  let manifest;
  try {
    manifest = parseOfficialTreeManifest(
      await readFile(officialAssetsManifestPath(cacheRoot, source.id), 'utf8'),
      source,
    );
  } catch {
    end(res, 404, 'no valid import manifest');
    return;
  }
  const result = await serveOfficialAssetRequest({
    cacheRoot,
    source,
    manifest,
    relativePath: request.relativePath,
  });
  if (result.status !== 200) {
    end(res, result.status, result.reason);
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Length', String(result.body.byteLength));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(result.body);
  }
}

/**
 * Development-only route for validated official tree exports.
 *
 * - Returns `null` unless the explicit local env switch is enabled.
 * - `apply: 'serve'` keeps the plugin out of `vite build`; it has no bundle or
 *   emit hooks, so cached assets can never leak into production output.
 * - Only manifest-listed regular files under the external cache are served.
 */
export function officialAssetsDevPlugin(
  options: OfficialAssetsDevPluginOptions,
): Plugin | null {
  if (!options.enabled) return null;
  const configuredCacheRoot = options.cacheRoot;
  return {
    name: 'exilefoundry-official-assets',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      if (server.config.command !== 'serve') return;
      const cacheRoot = configuredCacheRoot ?? officialAssetsCacheRoot(process.env);
      server.middlewares.use((req, res, next) => {
        void middleware(cacheRoot, req, res, next).catch((error: unknown) => {
          server.config.logger.error(
            `official asset route failed: ${error instanceof Error ? error.message : String(error)}`,
          );
          if (!res.headersSent) end(res, 500, 'official asset route failed');
          else res.destroy();
        });
      });
    },
  };
}
