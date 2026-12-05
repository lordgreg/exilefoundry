import type { GameId } from '../games/types';

export const assetOperations = [
  'access',
  'cache',
  'convert',
  'display',
  'redistribute',
  'commercial',
] as const;

export type AssetOperation = typeof assetOperations[number];
export type PermissionState = 'allowed' | 'denied' | 'unresolved';

export interface OperationDecision {
  state: PermissionState;
  evidenceRef: string | null;
}

export interface SourcePolicy {
  source: string;
  decisions: Partial<Record<AssetOperation, OperationDecision>>;
}

export type AssetPolicy = ReadonlyMap<string, SourcePolicy>;

export interface PolicyDecision {
  operation: AssetOperation;
  state: PermissionState;
  evidenceRef: string | null;
}

export function decideOperation(
  policy: AssetPolicy,
  source: string,
  operation: AssetOperation,
): PolicyDecision {
  const decision = policy.get(source)?.decisions[operation];
  return {
    operation,
    state: decision?.state ?? 'unresolved',
    evidenceRef: decision?.evidenceRef ?? null,
  };
}

export function decideOperations(
  policy: AssetPolicy,
  source: string,
  operations: readonly AssetOperation[],
): PolicyDecision[] {
  return operations.map((operation) => decideOperation(policy, source, operation));
}

export interface AssetLocator {
  game: GameId;
  entityType: string;
  canonicalId: string;
  registryAssetId: string;
  local?: {
    path: string;
    source: string;
  };
  remote?: {
    url: string;
    source: string;
  };
}

export function locatorKey(
  game: GameId,
  entityType: string,
  canonicalId: string,
): string {
  return JSON.stringify([game, entityType, canonicalId]);
}
