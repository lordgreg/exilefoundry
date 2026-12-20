/**
 * Catalogue snapshot hashing (browser-safe).
 *
 * `seedHash` covers what Path of Building measured; editorial content no
 * longer belongs to it, so the version needs its own editorial digest.
 */
import { digestHex } from './digest.ts';

/**
 * Editorial content changed even when the mechanics hash did not: index the
 * catalogue snapshot by it so a rating or guide edit busts caches, while a
 * rating edit never invalidates the measured gates.
 */
export function editorialDigestFor(build: {
  ratings?: unknown;
  funRatings?: unknown;
  season?: unknown;
  changelog?: unknown;
  wickerman?: unknown;
  stepPlans?: unknown;
  guide?: unknown;
  gameplayVideos?: unknown;
}): string {
  return digestHex(
    JSON.stringify({
      ratings: build.ratings ?? null,
      funRatings: build.funRatings ?? null,
      season: build.season ?? null,
      changelog: build.changelog ?? null,
      wickerman: build.wickerman ?? null,
      stepPlans: build.stepPlans ?? null,
      guide: build.guide ?? null,
      ...(build.gameplayVideos ? { gameplayVideos: build.gameplayVideos } : {}),
    }),
  );
}

export interface CatalogueVersionEntry {
  id: string;
  seedHash: string;
  editorialHash: string;
}

export function catalogueVersionFor(entries: CatalogueVersionEntry[]): string {
  return digestHex(
    JSON.stringify(entries.map((entry) => [entry.id, entry.seedHash, entry.editorialHash])),
  );
}
