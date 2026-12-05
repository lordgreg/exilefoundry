import type { GameId } from '../games/types';
import type { AssetRepresentationMeta } from './types';

export type AssetEntityType = string;

export interface AssetDescriptor {
  kind: 'local' | 'remote' | 'placeholder';
  game: GameId;
  entityType: AssetEntityType;
  canonicalId: string;
  alt: string;
  accessibleLabel: string;
  representation?: AssetRepresentationMeta;
  localPath?: string;
  localUrl?: string;
  remoteUrl?: string;
  reason?: string;
}

export function createPlaceholder(
  game: GameId,
  entityType: AssetEntityType,
  canonicalId: string,
  alt: string,
  reason: string,
): AssetDescriptor {
  return {
    kind: 'placeholder',
    game,
    entityType,
    canonicalId,
    alt,
    accessibleLabel: alt,
    reason,
  };
}
