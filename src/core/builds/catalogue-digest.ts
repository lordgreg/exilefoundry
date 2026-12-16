/**
 * Catalogue snapshot hashing (compiler-only).
 *
 * `seedHash` covers what Path of Building measured; editorial content no longer
 * belongs to it, so the version needs its own editorial digest. SHA-256 keeps
 * the repository's existing content-hash convention. Browser code never imports
 * this module; it reads the committed `version` and `editorialHash` values.
 */
import { createHash } from 'node:crypto';

function sha256Hex16(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 16);
}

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
  gameplayVideo?: unknown;
}): string {
  return sha256Hex16(
    JSON.stringify({
      ratings: build.ratings ?? null,
      funRatings: build.funRatings ?? null,
      season: build.season ?? null,
      changelog: build.changelog ?? null,
      wickerman: build.wickerman ?? null,
      stepPlans: build.stepPlans ?? null,
      guide: build.guide ?? null,
      ...(build.gameplayVideo ? { gameplayVideo: build.gameplayVideo } : {}),
    }),
  );
}

export interface CatalogueVersionEntry {
  id: string;
  seedHash: string;
  editorialHash: string;
}

export function catalogueVersionFor(entries: CatalogueVersionEntry[]): string {
  return sha256Hex16(
    JSON.stringify(entries.map((entry) => [entry.id, entry.seedHash, entry.editorialHash])),
  );
}