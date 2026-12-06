/**
 * The mechanics identity of a seed, shared by the compiler and the signing
 * helper (compiler-only: `node:crypto`).
 *
 * `builds:sign-rating` must refuse to sign against a compiled build from an
 * older seed. Reusing this computation instead of copying it means the sign
 * command and `builds:build` cannot disagree about what counts as the same
 * mechanics.
 */
import { createHash } from 'node:crypto';
import { mechanicsOf } from './seedHash.ts';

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

/** The hash a seed compiles with today. */
export function seedHashFor(
  seed: Record<string, unknown>,
  gearProfiles: Record<string, unknown>,
  budgets: unknown,
): string {
  return contentHash12(mechanicsInput(mechanicsOf(seed), gearProfiles, budgets));
}
