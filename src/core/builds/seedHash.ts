/**
 * What belongs in a build's mechanics hash (the `seedHash` the measurements
 * were produced against).
 *
 * Editorial fields are deliberately absent: a rating, its evidence, the guide
 * prose, a season tag or a Wickerman note never changes what Path of Building
 * measured.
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
