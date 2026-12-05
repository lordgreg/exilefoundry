import type { AssetRegistry } from './types';
import type { GameId } from '../games/types';
import {
  assetOperations,
  decideOperations,
  locatorKey,
  type AssetLocator,
  type AssetOperation,
  type AssetPolicy,
} from './permissions';
import { createPlaceholder, type AssetDescriptor, type AssetEntityType } from './placeholders';
import {
  constructResolvedDescriptor,
  locatorCandidates,
  selectValidatedRepresentation,
} from './resolve-internals';

export interface ResolveAssetRequest {
  game: GameId;
  entityType: AssetEntityType;
  /** Asset ID or alias; aliases are resolved only inside the requested game. */
  canonicalId: string;
  /** Select a named variant. An unknown selector fails closed; it never falls back. */
  variantId?: string;
  alt: string;
  /** Required rights for the caller's intended use. */
  operations: readonly AssetOperation[];
}

// Production grants are intentionally unavailable until reviewed evidence is
// committed here. Callers cannot supply authorization policy.
const trustedPolicy: AssetPolicy = new Map();

export interface ResolveAssetResult {
  descriptor: AssetDescriptor;
  decisions: ReturnType<typeof decideOperations>;
}

const trustedResults = new WeakSet<object>();

/** True only for immutable results issued by this resolver instance. */
export function isTrustedResolveAssetResult(value: unknown): value is ResolveAssetResult {
  return value !== null && typeof value === 'object' && trustedResults.has(value);
}

export function resolveAsset(
  registry: AssetRegistry,
  locators: ReadonlyMap<string, AssetLocator>,
  request: ResolveAssetRequest,
): ResolveAssetResult {
  if (!isValidOperations(request.operations)) {
    return placeholder(request, 'invalid or empty operation request');
  }

  const gameAssets = registry.assets.get(request.game);
  // Resolve from validated per-game asset data rather than the legacy global
  // aliasMap, which cannot represent aliases shared across games.
  const matches = [...(gameAssets?.entries() ?? [])].filter(([id, asset]) =>
    asset.game === request.game && (id === request.canonicalId
      || asset.id === request.canonicalId || asset.aliases?.includes(request.canonicalId)));
  if (matches.length !== 1) {
    return placeholder(request, 'no unique same-game asset ID or alias');
  }
  const [registryAssetId, asset] = matches[0];
  if (registryAssetId !== asset.id) {
    return placeholder(request, 'registry asset key does not match asset ID');
  }
  const canonicalId = asset.id;
  const canonicalRequest = { ...request, canonicalId };
  const locator = locators.get(locatorKey(request.game, request.entityType, canonicalId));
  if (!locator || locator.game !== request.game
    || locator.entityType !== request.entityType || locator.canonicalId !== canonicalId) {
    return placeholder(canonicalRequest, 'no exact game/entity/canonical-ID locator');
  }

  if (locator.registryAssetId !== registryAssetId) {
    return placeholder(canonicalRequest, 'locator references a different registry asset');
  }
  const representation = selectValidatedRepresentation(asset.representation, asset.variants, request.variantId);
  if (!representation) {
    return placeholder(canonicalRequest, request.variantId === undefined
      ? 'registry asset missing or has invalid representation'
      : 'requested variant is missing or has invalid representation');
  }

  for (const candidate of locatorCandidates(locator)) {
    if (candidate.kind === 'local' && !isSafeRelativePath(candidate.path)) continue;
    const decisions = decideOperations(trustedPolicy, candidate.source, request.operations);
    if (!decisions.every((decision) => decision.state === 'allowed')) continue;
    if (candidate.kind === 'remote' && !request.operations.includes('access')) continue;
    return trustedResult({
      descriptor: constructResolvedDescriptor(
        candidate, request.game, request.entityType, canonicalId, request.alt, representation,
      ),
      decisions,
    });
  }
  return placeholder(canonicalRequest, 'no candidate has explicit permission for every requested operation');
}

function isValidOperations(operations: unknown): operations is readonly AssetOperation[] {
  return Array.isArray(operations)
    && operations.length > 0
    && Array.from(operations).every((operation) => assetOperations.includes(operation as AssetOperation));
}

function isSafeRelativePath(path: string): boolean {
  return path.length > 0 && !path.startsWith('/') && !path.includes('\\')
    && path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

function placeholder(request: ResolveAssetRequest, reason: string): ResolveAssetResult {
  return trustedResult({
    descriptor: createPlaceholder(
      request.game,
      request.entityType,
      request.canonicalId,
      request.alt,
      reason,
    ),
    decisions: (Array.isArray(request.operations) ? request.operations : [])
      .filter((operation): operation is AssetOperation =>
        assetOperations.includes(operation as AssetOperation))
      .map((operation) => ({
        operation,
        state: 'unresolved' as const,
        evidenceRef: null,
      })),
  });
}

function trustedResult(result: ResolveAssetResult): ResolveAssetResult {
  const descriptor = { ...result.descriptor };
  if (result.descriptor.representation) {
    const sourceRepresentation = result.descriptor.representation;
    const representation = {
      ...sourceRepresentation,
      ...(sourceRepresentation.size
        ? { size: Object.freeze([...sourceRepresentation.size]) as unknown as typeof sourceRepresentation.size }
        : {}),
    };
    descriptor.representation = Object.freeze(representation);
  }
  Object.freeze(descriptor);
  const decisions = Object.freeze(result.decisions.map((decision) => Object.freeze({ ...decision })));
  const trusted = Object.freeze({ descriptor, decisions }) as unknown as ResolveAssetResult;
  trustedResults.add(trusted);
  return trusted;
}

/** Convert a safe relative local path to a URL at the UI boundary. */
export function localAssetUrl(basePath: string, assetPath: string): string {
  if (!isSafeRelativePath(assetPath)) throw new Error('Asset path must be a safe relative path');
  const segments = basePath.split('/').filter(Boolean);
  const base = segments.length ? `/${segments.join('/')}/` : '/';
  const path = assetPath.split('/').map(encodeURIComponent).join('/');
  return `${base}${path}`;
}
