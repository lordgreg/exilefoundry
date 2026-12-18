/**
 * The mechanics identity of a build seed, shared by browser and Node code.
 *
 * Browser enrichment and tests use one computation so a build cannot disagree
 * with itself about what counts as the same mechanics.
 */
import { digestHex } from './digest.ts';
import { mechanicsOf } from './seed-hash.ts';

/** The build's 12-hex mechanics content hash. */
export function contentHash12(value: unknown): string {
  return digestHex(JSON.stringify(value), 12);
}

function mechanicsInput(
  mechanics: Record<string, unknown>,
  gearProfiles: Record<string, unknown>,
  budgets: unknown,
): Record<string, unknown> {
  const profile = (mechanics.gearProfile as string | undefined) ?? 'caster';
  return {
    ...mechanics,
    gearProfileHash: contentHash12(gearProfiles[profile] ?? {}),
    budgetsHash: contentHash12(budgets),
  };
}

/**
 * mechanicsOf also keeps editorial copy out of snapshot identity: changing a
 * description or trade-off must not discard frozen gameplay data.
 */
function snapshotMechanics(seed: Record<string, unknown>): Record<string, unknown> {
  const mechanics = mechanicsOf(seed);
  for (const key of ['summary', 'pros', 'cons']) delete mechanics[key];
  if (mechanics.steps && typeof mechanics.steps === 'object') {
    for (const root of Object.values(mechanics.steps as Record<string, { sub?: Record<string, unknown>[] }>)) {
      for (const step of root.sub ?? []) delete step.switchWhen;
    }
  }
  return mechanics;
}

/** The hash a seed compiles with today. */
export function seedHashFor(
  seed: Record<string, unknown>,
  gearProfiles: Record<string, unknown>,
  budgets: unknown,
): string {
  return contentHash12(mechanicsInput(snapshotMechanics(seed), gearProfiles, budgets));
}
