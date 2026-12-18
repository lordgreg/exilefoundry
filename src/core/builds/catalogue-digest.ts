/**
 * Catalogue snapshot hashing (browser-safe).
 *
 * `seedHash` covers what Path of Building measured; editorial content no
 * longer belongs to it, so the version needs its own editorial digest. A small
 * deterministic 128-bit digest keeps the catalogue version stable across
 * clients without importing Node's crypto module.
 */
function digest16(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const high = (h2 >>> 0).toString(16).padStart(8, '0');
  const low = (h1 >>> 0).toString(16).padStart(8, '0');
  return `${high}${low}`;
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
  return digest16(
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
  return digest16(
    JSON.stringify(entries.map((entry) => [entry.id, entry.seedHash, entry.editorialHash])),
  );
}
