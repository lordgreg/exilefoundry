import type { Asset, GameId } from './types';
import { validateAssetCandidate } from './candidate-validation';
import type { PromotionIo } from './promotion-atomic-internal';

export type { PromotionIo } from './promotion-atomic-internal';

export interface PermissionEvidence {
  readonly sourceId: string;
  readonly evidenceId: string;
  readonly cache: boolean;
  readonly convert: boolean;
  readonly publicDisplay: boolean;
  readonly redistribute: boolean;
}

export interface PromotionRequest {
  readonly registryPath: string;
  readonly candidate: readonly Asset[];
  readonly game: GameId;
  readonly provider: { readonly providerId: string; readonly fixtureOnly: boolean };
  readonly evidence?: PermissionEvidence;
  readonly requires: readonly ('cache' | 'convert' | 'publicDisplay' | 'redistribute')[];
}

/** Validate the entire candidate through the registry compiler before staging. */
export function validatePromotionCandidate(candidate: readonly Asset[], game: GameId): Asset[] {
  return validateAssetCandidate(candidate, game);
}

/**
 * Production promotion remains disabled until a trusted complete-snapshot
 * contract binds inventory completeness, candidate provenance, and required
 * permissions. Do not route callers directly to the internal atomic writer.
 */
export async function promoteLastValidRegistry(request: PromotionRequest, _io: PromotionIo): Promise<void> {
  validatePromotionCandidate(request.candidate, request.game);
  if (request.provider.fixtureOnly) throw new Error('Synthetic providers cannot promote registry state');
  throw new Error('Production registry promotion is disabled until a trusted complete-snapshot contract is available');
}
