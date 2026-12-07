import data from '../generated/poe1/icons.json';
import {
  poe1IconKey,
  POE1_ICON_URL_PREFIX,
  type Poe1IconKind,
  type Poe1IconManifest,
} from '../core/assets/poe1-icons.ts';

const manifest = data as unknown as Poe1IconManifest;

/** Bundled file name for a guide item, when the manifest has artwork for it. */
export function poe1IconFile(kind: Poe1IconKind, name: string): string | undefined {
  return manifest.icons[poe1IconKey(kind, name)]?.file;
}

/**
 * Local URL for a guide item's bundled artwork. Never returns a remote URL:
 * the PoE 1 pipeline downloads GGG's CDN bytes at import time and serves them
 * from `/__poe1-icons/`.
 */
export function poe1IconUrl(
  kind: Poe1IconKind,
  name: string,
  baseUrl = '/',
): string | undefined {
  const file = poe1IconFile(kind, name);
  if (!file) return undefined;
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${root}${POE1_ICON_URL_PREFIX.slice(1)}${file}`;
}
