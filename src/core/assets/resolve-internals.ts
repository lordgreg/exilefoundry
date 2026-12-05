import type { GameId } from '../games/types';
import type { AssetRepresentationMeta } from './types';
import type { AssetLocator } from './permissions';
import type { AssetDescriptor, AssetEntityType } from './placeholders';

export type LocatorCandidate =
  | { kind: 'local'; path: string; source: string }
  | { kind: 'remote'; url: string; source: string };

export function locatorCandidates(
  locator: Pick<AssetLocator, 'local' | 'remote'>,
): LocatorCandidate[] {
  const candidates: LocatorCandidate[] = [];
  if (locator.local) candidates.push({ ...locator.local, kind: 'local' });
  if (locator.remote) candidates.push({ ...locator.remote, kind: 'remote' });
  return candidates;
}

export function selectValidatedRepresentation(
  primary: unknown,
  variants: readonly { id: string; representation: unknown }[] | undefined,
  variantId: string | undefined,
): AssetRepresentationMeta | undefined {
  const selected = variantId === undefined
    ? primary
    : variants?.find((variant) => variant.id === variantId)?.representation;
  return isValidRepresentation(selected) ? selected : undefined;
}

export function constructResolvedDescriptor(
  candidate: { kind: 'local'; path: string } | { kind: 'remote'; url: string },
  game: GameId,
  entityType: AssetEntityType,
  canonicalId: string,
  alt: string,
  representation: AssetRepresentationMeta,
): AssetDescriptor {
  return {
    kind: candidate.kind,
    game,
    entityType,
    canonicalId,
    alt,
    accessibleLabel: alt,
    representation,
    ...(candidate.kind === 'local' ? { localPath: candidate.path } : { remoteUrl: candidate.url }),
  };
}

function isValidRepresentation(value: unknown): value is AssetRepresentationMeta {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const allowedFields = new Set(['kind', 'size', 'format']);
  if (Object.keys(record).some((field) => !allowedFields.has(field))) return false;
  const kind = record.kind;
  if (typeof kind !== 'string'
    || !['sprite', 'texture', 'node-frame', 'glyph', 'card', 'divination-card'].includes(kind)) return false;
  if (record.format !== undefined && (typeof record.format !== 'string' || record.format.trim() === '')) return false;
  if ((kind === 'sprite' || kind === 'texture') && record.format === undefined) return false;
  if (record.size !== undefined
    && (!Array.isArray(record.size) || record.size.length !== 2
      || !record.size.every((dimension) => typeof dimension === 'number'
        && Number.isFinite(dimension) && Number.isInteger(dimension) && dimension > 0))) return false;
  return true;
}
