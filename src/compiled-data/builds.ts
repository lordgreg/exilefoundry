import { getGameBuildCatalogue } from '../core/data/game-build-catalogue.ts';
import { isPoe1Deprecated } from '../core/builds/deprecation.ts';
import type { BuildIndexEntry } from '../core/builds/types.ts';

/**
 * Accessors over the compiled build seeds. Seeds are YAML under `src/builds-poe1/`,
 * compiled by `npm run builds:build:poe1`; the browser only ever sees this JSON.
 */
const catalogue = getGameBuildCatalogue('poe1');

export const BUILDS = catalogue.builds;

/** The same publication gate for catalogue browsing and recommendations. */
export function publishedBuilds(entries: readonly BuildIndexEntry[] = BUILDS): BuildIndexEntry[] {
  return entries.filter((build) => build.status === 'verified' && !isPoe1Deprecated(build.id));
}

export const BUILD_VERSION = catalogue.version;

export function getBuildEntry(id: string): BuildIndexEntry | undefined {
  return BUILDS.find((build) => build.id === id);
}

export function isBuildId(id: string | undefined): boolean {
  return typeof id === 'string' && BUILDS.some((build) => build.id === id);
}
