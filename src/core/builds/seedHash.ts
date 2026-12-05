/**
 * What belongs in a build's mechanics hash (the `seedHash` the measurements
 * were produced against).
 *
 * Editorial fields are deliberately absent: a rating, its evidence, the guide
 * prose, a season tag or a Wickerman note never changes what Path of Building
 * measured. `legacyMechanicsOf` reproduces the pre-ratings-schema hash so a
 * catalogue compiled before this split can keep its existing measurements
 * instead of forcing a re-measurement.
 */
export const EDITORIAL_SEED_KEYS = [
  'guide',
  'season',
  'changelog',
  'wickerman',
  'stepPlan',
  'ratings',
  'ratingEvidence',
] as const;

export type EditorialSeedKey = (typeof EDITORIAL_SEED_KEYS)[number];

type SeedRecord = Record<string, unknown>;

function withoutSwaps(leveling: unknown): unknown {
  if (!leveling || typeof leveling !== 'object') return leveling;
  const copy = { ...(leveling as SeedRecord) };
  // A swap is advice about what to use between checkpoints; it never changes
  // what PoB measured.
  delete copy.swaps;
  return copy;
}

/**
 * The mechanics half of a seed, in the seed's own key order. Deleting keys from
 * a copy preserves the order of the rest, so the digest stays stable.
 */
export function mechanicsOf(seed: SeedRecord): SeedRecord {
  const copy = { ...seed };
  for (const key of EDITORIAL_SEED_KEYS) delete copy[key];
  if ('leveling' in copy) copy.leveling = withoutSwaps(copy.leveling);
  return copy;
}

/**
 * The mechanics half as the compiler hashed it before ratings left the hash:
 * the seed's ratings are put back where they were, with the ratings the last
 * compiled catalogue published. A rating-only edit therefore reproduces the
 * published hash exactly and keeps its measurements.
 *
 * Assigning an existing key preserves its position; a seed without ratings
 * falls back to appending them, which only affects a catalogue that never had
 * a published hash to match.
 */
export function legacyMechanicsOf(seed: SeedRecord, publishedRatings: unknown): SeedRecord {
  const copy = { ...seed };
  for (const key of EDITORIAL_SEED_KEYS) {
    if (key === 'ratings') continue;
    delete copy[key];
  }
  copy.ratings = publishedRatings;
  // The old compiler always hashed a `leveling` key, even when a steps seed
  // had none (as `{}`). Reproduce that so a steps build keeps its measurements too.
  copy.leveling = withoutSwaps(copy.leveling) ?? {};
  return copy;
}
