/**
 * Serve imported PoE 1 / PoE 2 item artwork in Vite development and bundle it into the
 * deployed build. Both paths use the same committed manifest and SHA-256
 * verification; only manifest-listed files under the cache are ever served or
 * emitted. A checkout without an import still builds: missing or mismatched
 * files are skipped and the UI uses its matching fallback.
 */
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import {
  parsePoe1IconManifest,
  parseItemIconRequestPath,
  POE1_ICON_CACHE_DIR,
  POE1_ICON_URL_PREFIX,
  type Poe1IconEntry,
  type Poe1IconManifest,
} from '../../../src/core/assets/poe1-icons.ts';
import { pngPixelSha256 } from './png.ts';
import { parsePoe2IconManifest, POE2_ICON_CACHE_DIR, POE2_ICON_URL_PREFIX } from '../../../src/core/assets/poe2-icons.ts';

export interface Poe1ItemIconsDevPluginOptions {
  /** Test seam; defaults to the repository `.cache/poe1-icons` directory. */
  readonly cacheRoot?: string;
  /** Test seam; defaults to `src/generated/poe1/icons.json`. */
  readonly manifestPath?: string;
  readonly game?: 'poe1' | 'poe2';
}

interface BundledAsset {
  readonly fileName: string;
  readonly body: Buffer;
}

interface WarnLogger {
  warn(message: string): void;
}

const EMPTY_MANIFEST: Poe1IconManifest = Object.freeze({
  schemaVersion: 1,
  source: 'https://web.poecdn.com/image/',
  retrievedAt: '1970-01-01T00:00:00.000Z',
  icons: Object.freeze({}),
});

function defaultManifestPath(): string {
  return resolve('src/generated/poe1/icons.json');
}

function defaultCacheRoot(): string {
  return resolve(POE1_ICON_CACHE_DIR);
}

async function loadManifest(path: string, logger: WarnLogger, game: 'poe1' | 'poe2'): Promise<Poe1IconManifest> {
  try {
    const value = JSON.parse(await readFile(path, 'utf8'));
    return game === 'poe2' ? parsePoe2IconManifest(value) : parsePoe1IconManifest(value);
  } catch {
    logger.warn(
      `${game} item artwork manifest is not available at ${path}; run \`npm run icons:refresh:${game}\``,
    );
    return EMPTY_MANIFEST;
  }
}

function entryByFile(manifest: Poe1IconManifest): Map<string, Poe1IconEntry> {
  const map = new Map<string, Poe1IconEntry>();
  for (const entry of Object.values(manifest.icons)) {
    if (!map.has(entry.file)) map.set(entry.file, entry);
  }
  return map;
}

async function readVerified(file: string, entry: Poe1IconEntry, cacheRoot: string): Promise<Buffer | null> {
  try {
    const body = await readFile(join(cacheRoot, file));
    return pngPixelSha256(body) === entry.pixelSha256 ? body : null;
  } catch {
    return null;
  }
}

async function prepareBundledAssets(
  manifest: Poe1IconManifest,
  cacheRoot: string,
  logger: WarnLogger,
  game: 'poe1' | 'poe2',
  prefix: string,
): Promise<BundledAsset[]> {
  const bundled: BundledAsset[] = [];
  for (const [file, entry] of [...entryByFile(manifest).entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const body = await readVerified(file, entry, cacheRoot);
    if (!body) {
      logger.warn(`${game} item artwork ${file} is missing or does not match its manifest checksum; run \`npm run icons:import:${game}\``);
      continue;
    }
    bundled.push({ fileName: `${prefix.slice(1)}${file}`, body });
  }
  return bundled;
}

function requestPath(req: IncomingMessage): string | null {
  const raw = req.url;
  if (typeof raw !== 'string' || raw.length === 0) return null;
  const query = raw.indexOf('?');
  return query === -1 ? raw : raw.slice(0, query);
}

function end(res: ServerResponse, status: number, reason: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(reason);
}

async function middleware(
  cacheRoot: string,
  manifestPath: string,
  req: IncomingMessage,
  res: ServerResponse,
  next: (error?: unknown) => void,
  logger: WarnLogger,
  game: 'poe1' | 'poe2',
  prefix: string,
): Promise<void> {
  const pathname = requestPath(req);
  if (!pathname || !pathname.startsWith(prefix)) {
    next();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    end(res, 405, 'method not allowed');
    return;
  }
  const file = parseItemIconRequestPath(pathname, prefix);
  if (!file) {
    end(res, 400, 'invalid item artwork path');
    return;
  }
  const manifest = await loadManifest(manifestPath, logger, game);
  const entry = entryByFile(manifest).get(file);
  if (!entry) {
    end(res, 404, 'unknown item artwork');
    return;
  }
  const body = await readVerified(file, entry, cacheRoot);
  if (!body) {
    end(res, 404, 'item artwork is not imported');
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Length', String(body.byteLength));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}

export function poe1ItemIconsDevPlugin(
  options: Poe1ItemIconsDevPluginOptions = {},
): Plugin {
  const game = options.game ?? 'poe1';
  const prefix = game === 'poe2' ? POE2_ICON_URL_PREFIX : POE1_ICON_URL_PREFIX;
  const cacheRoot = options.cacheRoot ?? (game === 'poe2' ? resolve(POE2_ICON_CACHE_DIR) : defaultCacheRoot());
  const manifestPath = options.manifestPath ?? (game === 'poe2' ? resolve('src/generated/poe2/icons.json') : defaultManifestPath());
  let bundledAssets: BundledAsset[] = [];
  let staticBuild = false;
  return {
    name: `exilefoundry-${game}-item-icons`,
    apply(_config, { command }) {
      staticBuild = command === 'build';
      return command === 'serve' || command === 'build';
    },
    configureServer(server: ViteDevServer) {
      if (server.config.command !== 'serve') return;
      server.middlewares.use((req, res, next) => {
        void middleware(cacheRoot, manifestPath, req, res, next, server.config.logger, game, prefix).catch((error: unknown) => {
          server.config.logger.error(
            `item artwork route failed: ${error instanceof Error ? error.message : String(error)}`,
          );
          if (!res.headersSent) end(res, 500, 'item artwork route failed');
          else res.destroy();
        });
      });
    },
    async buildStart() {
      if (!staticBuild) return;
      const manifest = await loadManifest(manifestPath, this, game);
      bundledAssets = await prepareBundledAssets(manifest, cacheRoot, this, game, prefix);
    },
    generateBundle() {
      for (const asset of bundledAssets) {
        this.emitFile({ type: 'asset', fileName: asset.fileName, source: asset.body });
      }
    },
  };
}
