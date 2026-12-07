import { join, resolve } from 'node:path';
import {
  isSafeRelativePath,
  splitSafeRelativePath,
} from './manifest.ts';
import {
  findOfficialTreeSource,
  officialTreeSourceIds,
} from './sources.ts';

export const OFFICIAL_ASSETS_URL_PREFIX = '/__official-assets/';

/** Repository-local import cache. Gitignored; the deploy build bundles it. */
export const OFFICIAL_ASSETS_CACHE_DIR = join('.cache', 'official-assets');

/**
 * The imported official exports live beside the other pinned caches. They are
 * never committed; `npm run build` copies the manifest-verified files into the
 * deployed output, and the dev server serves them from the same place.
 */
export function officialAssetsCacheRoot(): string {
  return resolve(OFFICIAL_ASSETS_CACHE_DIR);
}

export function officialAssetsSourceDir(cacheRoot: string, sourceId: string): string {
  if (!findOfficialTreeSource(sourceId)) {
    throw new Error(`Unknown official tree source "${sourceId}"`);
  }
  return join(cacheRoot, 'sources', sourceId);
}

export function officialAssetsManifestPath(cacheRoot: string, sourceId: string): string {
  return join(officialAssetsSourceDir(cacheRoot, sourceId), 'manifest.json');
}

export interface OfficialAssetRequest {
  readonly sourceId: string;
  readonly relativePath: string;
}

/**
 * Parse an asset URL. Only exact, safe relative paths under a known source can
 * produce a request; everything else returns null.
 */
export function parseOfficialAssetRequestPath(pathname: string): OfficialAssetRequest | null {
  if (typeof pathname !== 'string' || !pathname.startsWith(OFFICIAL_ASSETS_URL_PREFIX)) {
    return null;
  }
  const encoded = pathname.slice(OFFICIAL_ASSETS_URL_PREFIX.length);
  let decoded: string;
  try {
    decoded = decodeURIComponent(encoded);
  } catch {
    return null;
  }
  const separator = decoded.indexOf('/');
  if (separator <= 0) return null;
  const sourceId = decoded.slice(0, separator);
  const relativePath = decoded.slice(separator + 1);
  if (!officialTreeSourceIds.includes(sourceId)) return null;
  if (relativePath.includes('?') || relativePath.includes('#')) return null;
  if (!isSafeRelativePath(relativePath)) return null;
  return { sourceId, relativePath };
}

/** OS path segments for a validated manifest path, or null when unsafe. */
export function officialAssetPathSegments(relativePath: string): readonly string[] | null {
  return splitSafeRelativePath(relativePath);
}
