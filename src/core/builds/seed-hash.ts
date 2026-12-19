/**
 * What belongs in a build's mechanics hash (the `seedHash` the snapshots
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
  'ratings',
  'funRatings',
  'notice',
  'gameplayVideos',
] as const;

export type EditorialSeedKey = (typeof EDITORIAL_SEED_KEYS)[number];

/**
 * Step fields that describe what to do, not what was measured. Editing a goal,
 * a gear suggestion or the checkpoint label must not discard the step's frozen
 * measurement, so they stay out of the hash like the guide prose.
 */
export const EDITORIAL_STEP_KEYS = [
  'goals',
  'lookFor',
  'crafting',
  'watch',
  'label',
  'summary',
  'reason',
  'band',
  'act',
] as const;

export type EditorialStepKey = (typeof EDITORIAL_STEP_KEYS)[number];

type SeedRecord = Record<string, unknown>;

/** A gem or flask note is advice about the slot, not a measurement input. */
function withoutNotes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNotes);
  if (!value || typeof value !== 'object') return value;
  const copy: SeedRecord = {};
  for (const [key, entry] of Object.entries(value as SeedRecord)) {
    if (key === 'note') continue;
    copy[key] = withoutNotes(entry);
  }
  return copy;
}

/** Step prose, stripped from every root's sub-steps while keeping their order. */
function withoutStepProse(steps: unknown): unknown {
  if (!steps || typeof steps !== 'object') return steps;
  const copy: SeedRecord = {};
  for (const [rootId, root] of Object.entries(steps as SeedRecord)) {
    const sub = (root as SeedRecord | null)?.sub;
    if (!Array.isArray(sub)) {
      copy[rootId] = root;
      continue;
    }
    copy[rootId] = {
      ...(root as SeedRecord),
      sub: sub.map((step) => {
        if (!step || typeof step !== 'object') return step;
        const cleaned: SeedRecord = { ...(step as SeedRecord) };
        for (const key of EDITORIAL_STEP_KEYS) delete cleaned[key];
        return withoutNotes(cleaned) as SeedRecord;
      }),
    };
  }
  return copy;
}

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
  if ('steps' in copy) copy.steps = withoutStepProse(copy.steps);
  return copy;
}
