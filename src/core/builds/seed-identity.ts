/**
 * The mechanics identity of a seed, shared by the compiler and the signing
 * helper (compiler-only: `node:crypto`).
 *
 * The compiler uses one computation so a build cannot disagree with itself
 * about what counts as the same mechanics.
 */
import { createHash } from 'node:crypto';
import { mechanicsOf } from './seed-hash.ts';

/** The compiler's 12-hex content hash. */
export function contentHash12(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);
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
 * The compiler also uses mechanicsOf to carry catalogue copy into the output.
 * That copy is not part of snapshot identity: changing a description or
 * trade-off must not discard frozen gameplay data.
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
