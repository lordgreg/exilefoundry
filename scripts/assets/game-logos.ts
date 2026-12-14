/** Official game logos approved by the owner for fan-content display.
 * Source bytes are cached outside git, verified, and served from this site.
 * The PoE 1 logo is the classic GGG mark (mirrored by Wikimedia), rather than
 * the league-specific logo currently distributed on Steam.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const LOGOS = [
  {
    file: 'poe1.png',
    url: 'https://upload.wikimedia.org/wikipedia/en/0/08/Path_of_Exile_Logo.png',
    sha256: '77b0dabcbb5f066c83d15d00c6f927e3237cad41525169723ed1e0ff0bbdc185',
  },
  {
    file: 'poe2.png',
    url: 'https://cdn.cloudflare.steamstatic.com/steam/apps/2694490/logo.png',
    sha256: '32ca140b0e3930b1ae24fee54b37e992e88e07a04f414ddadde85306327151e7',
  },
] as const;
const PREFIX = '/assets/game-logos/';
const CACHE = resolve('.cache/game-logos');
type Logo = (typeof LOGOS)[number];

function verified(body: Buffer, logo: Logo): boolean {
  return createHash('sha256').update(body).digest('hex') === logo.sha256;
}

async function loadLogo(logo: Logo): Promise<Buffer> {
  const path = resolve(CACHE, logo.file);
  try {
    const cached = await readFile(path);
    if (verified(cached, logo)) return cached;
  } catch { /* Missing cache: retrieve the exact approved source. */ }
  const response = await fetch(logo.url, {
    signal: AbortSignal.timeout(15_000),
    headers: { 'User-Agent': 'ExileFoundry/1.1 (https://exilefoundry.app; fan-content asset import)' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = Buffer.from(await response.arrayBuffer());
  if (!verified(body, logo)) throw new Error('Logo checksum mismatch');
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, body);
  return body;
}

/** Only preview/dev needs these temporary designs; production bundles neither. */
export function gameLogosPlugin(reviewBuild: boolean): Plugin {
  let building = false;
  return {
    name: 'exilefoundry-game-logos',
    configResolved(config) {
      building = config.command === 'build';
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const logo = LOGOS.find(item => request.url === PREFIX + item.file);
        if (!logo || (request.method !== 'GET' && request.method !== 'HEAD')) return next();
        void loadLogo(logo).then(body => {
          response.setHeader('Content-Type', 'image/png');
          response.setHeader('Content-Length', body.length);
          response.end(request.method === 'HEAD' ? undefined : body);
        }).catch((error: unknown) => {
          server.config.logger.warn(`Game logo ${logo.file}: ${String(error)}`);
          response.statusCode = 404;
          response.end();
        });
      });
    },
    async buildStart() {
      if (!building || !reviewBuild) return;
      await Promise.all(LOGOS.map(async logo => {
        try {
          const body = await loadLogo(logo);
          this.emitFile({ type: 'asset', fileName: PREFIX.slice(1) + logo.file, source: body });
        } catch (error) {
          this.warn(`Game logo ${logo.file} unavailable: ${String(error)}; the header will use its text fallback.`);
        }
      }));
    },
  };
}
