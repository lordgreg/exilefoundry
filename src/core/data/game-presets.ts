import presets from '../../generated/poe1/presets.json';
import type { GameId } from '../games/types.ts';

export function getGamePresets(gameId: GameId) {
  if (gameId !== 'poe1') {
    throw new Error(`Compiled presets are not available for "${gameId}"`);
  }
  return presets;
}
