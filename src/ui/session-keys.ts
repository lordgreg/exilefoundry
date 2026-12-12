import type { GameId } from '../core/games/types.ts';
import { SESSION_PREFIX, LEGACY_SESSION_PREFIX } from '../core/site.ts';
import { readMigratedSessionItem, writeSessionItem, removeSessionItem } from './legacy-storage.ts';

function newLiveHashKey(game: GameId): string {
  return game === 'poe1' ? `${SESSION_PREFIX}hash` : `${SESSION_PREFIX}${game}:hash`;
}
function legacyLiveHashKey(game: GameId): string {
  return game === 'poe1' ? `${LEGACY_SESSION_PREFIX}hash` : `${LEGACY_SESSION_PREFIX}${game}:hash`;
}

export function liveHashStorageKey(game: GameId): string {
  return newLiveHashKey(game);
}

export function readLiveHash(game: GameId): string | null {
  return readMigratedSessionItem(newLiveHashKey(game), [legacyLiveHashKey(game)]);
}

export function writeLiveHash(game: GameId, hash: string): void {
  writeSessionItem(newLiveHashKey(game), hash);
}

export function clearLiveHash(game: GameId): void {
  removeSessionItem(newLiveHashKey(game));
}

function newSessionChannel(game: GameId): string {
  // PoE 1 channel has no trailing colon for backwards compatibility with the
  // BroadcastChannel name format. PoE 2 channels include the game suffix.
  return game === 'poe1' ? 'exilefoundry' : `${SESSION_PREFIX}${game}`;
}

export function buildSessionChannel(game: GameId): string {
  return newSessionChannel(game);
}
