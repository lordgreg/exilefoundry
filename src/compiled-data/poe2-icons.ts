import data from '../generated/poe2/icons.json';
import { poe1IconKey, type Poe1IconKind } from '../core/assets/poe1-icons.ts';
import { parsePoe2IconManifest, POE2_ICON_URL_PREFIX } from '../core/assets/poe2-icons.ts';

const manifest = parsePoe2IconManifest(data);

/** Local URL only: the build imports, verifies and bundles approved artwork. */
export function poe2IconUrl(kind: Poe1IconKind, name: string, baseUrl = '/'): string | undefined {
  const exact = manifest.icons[poe1IconKey(kind, name)];
  const normalized = kind === 'base' || kind === 'flask' ? manifest.icons[poe1IconKey('base', name.replace(/^Rare /, ''))] : undefined;
  const entry = exact ?? normalized;
  if (!entry) return undefined;
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  // The bundled filename is stable across deploys, while a pinned artwork
  // update changes its pixel digest. Version the URL so a browser or CDN
  // cache cannot serve the previous drawing for up to its four-hour TTL.
  return `${root}${POE2_ICON_URL_PREFIX.slice(1)}${entry.file}?v=${entry.pixelSha256.slice(0, 16)}`;
}
