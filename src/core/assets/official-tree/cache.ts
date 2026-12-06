import { join, resolve } from 'node:path';
import {
  isSafeRelativePath,
  splitSafeRelativePath,
} from './manifest.ts';
import {
  findOfficialTreeSource,
  officialTreeSourceIds,
} from './sources.ts';

export const OFFICIAL_ASSETS_ENV = 'EXILEFOUNDRY_OFFICIAL_ASSETS';
export const OFFICIAL_ASSETS_DIR_ENV = 'EXILEFOUNDRY_OFFICIAL_ASSETS_DIR';
export const OFFICIAL_ASSETS_URL_PREFIX = '/__official-assets/';

export interface OfficialAssetsCacheEnvironment {
  readonly XDG_CACHE_HOME?: string;
  readonly HOME?: string;
  readonly [OFFICIAL_ASSETS_DIR_ENV]?: string;
}

/**
 * Resolve a caller-supplied external import directory first. The default cache
 * remains convenient for local development; deployment builds must use an
 * explicit external directory and explicit asset opt-in.
 *
 * The repository and ordinary build output never contain these files. A
 * static build can opt in only with an external root and the explicit switch.
 */
export function officialAssetsCacheRoot(environment: OfficialAssetsCacheEnvironment): string {
  const configuredRoot = environment[OFFICIAL_ASSETS_DIR_ENV]?.trim();
  if (configuredRoot) return resolve(configuredRoot);
  const configured = environment.XDG_CACHE_HOME?.trim();
  const home = environment.HOME?.trim();
  const base = configured || (home ? join(home, '.cache') : undefined);
  if (!base) {
    throw new Error(`Set XDG_CACHE_HOME or HOME to resolve the ${OFFICIAL_ASSETS_ENV} cache; refusing to default to a temporary directory`);
  }
  return join(base, 'opencode', 'exilefoundry', 'official-assets');
}

/** The switch is opt-in and exact; any other value leaves the dev route off. */
export function officialAssetsDevEnabled(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return environment[OFFICIAL_ASSETS_ENV] === '1';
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
 * Parse a development URL. Only exact, safe relative paths under a known
 * source can produce a request; everything else returns null.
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
