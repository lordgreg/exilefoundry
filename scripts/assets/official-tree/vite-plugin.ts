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
import {
  findOfficialTreeSource,
  officialTreeSources,
  type OfficialTreeSource,
} from '../../../src/core/assets/official-tree/sources.ts';
import { serveOfficialAssetRequest } from './serve.ts';

export interface OfficialAssetsDevPluginOptions {
  /** Test seam; defaults to the repository `.cache/official-assets` directory. */
  readonly cacheRoot?: string;
  /** Test seam for synthetic hosted-build fixtures. */
  readonly sources?: readonly OfficialTreeSource[];
}

interface BundledOfficialAsset {
  readonly fileName: string;
  readonly body: Buffer;
}

interface WarnLogger {
  warn(message: string): void;
}

async function prepareBundledAssets(
  cacheRoot: string,
  sources: readonly OfficialTreeSource[],
  logger: WarnLogger,
): Promise<BundledOfficialAsset[]> {
  const bundled: BundledOfficialAsset[] = [];
  for (const source of sources) {
    let manifest;
    try {
      manifest = parseOfficialTreeManifest(
        await readFile(officialAssetsManifestPath(cacheRoot, source.id), 'utf8'),
        source,
      );
    } catch {
      logger.warn(
        `official asset ${source.id} is not imported; run \`npm run assets:official:sync\` to deploy it`,
      );
      continue;
    }
    for (const file of manifest.files) {
      const result = await serveOfficialAssetRequest({
        cacheRoot,
        source,
        manifest,
        relativePath: file.path,
      });
      if (result.status !== 200) {
        throw new Error(`Cannot bundle ${source.id}/${file.path}: ${result.reason}`);
      }
      bundled.push({
        fileName: `${OFFICIAL_ASSETS_URL_PREFIX.slice(1)}${source.id}/${file.path}`,
        body: result.body,
      });
    }
  }
  return bundled;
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
 * Serve imported official exports in Vite development and bundle them into the
 * deployed build. Both paths use the same pinned manifests and manifest-listed
 * byte verification.
 *
 * A checkout without an import still builds: sources with no installed manifest
 * are skipped and the UI keeps its neutral artwork. Only manifest-listed regular
 * files under the cache are ever served or emitted.
 */
export function officialAssetsDevPlugin(
  options: OfficialAssetsDevPluginOptions = {},
): Plugin {
  const configuredCacheRoot = options.cacheRoot;
  const sources = options.sources ?? officialTreeSources;
  let bundledAssets: BundledOfficialAsset[] = [];
  let staticBuild = false;
  return {
    name: 'exilefoundry-official-assets',
    apply(_config, { command }) {
      staticBuild = command === 'build';
      return command === 'serve' || command === 'build';
    },
    configureServer(server: ViteDevServer) {
      if (server.config.command !== 'serve') return;
      const cacheRoot = configuredCacheRoot ?? officialAssetsCacheRoot();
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
    async buildStart() {
      if (!staticBuild) return;
      const cacheRoot = configuredCacheRoot ?? officialAssetsCacheRoot();
      bundledAssets = await prepareBundledAssets(cacheRoot, sources, this);
    },
    generateBundle() {
      for (const asset of bundledAssets) {
        this.emitFile({
          type: 'asset',
          fileName: asset.fileName,
          source: asset.body,
        });
      }
    },
  };
}
