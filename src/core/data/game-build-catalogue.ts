import index from '../../generated/poe1/builds/index.json';
import patchFacts from '../../generated/poe1/patch-facts.json';
import type { BuildIndexEntry } from '../builds/types.ts';
import type { GameId } from '../games/types.ts';

export interface GameBuildCatalogue {
  gameId: 'poe1';
  builds: BuildIndexEntry[];
  version: string;
  patch: string;
  patchHash: string;
}

const poe1Catalogue: GameBuildCatalogue = {
  gameId: 'poe1',
  builds: index.builds as BuildIndexEntry[],
  version: index.version,
  patch: patchFacts.patch,
  patchHash: patchFacts.patchHash,
};

/** Returns the catalogue owned by a game; unavailable games never borrow PoE 1 data. */
export function getGameBuildCatalogue(gameId: GameId): GameBuildCatalogue {
  if (gameId !== 'poe1') {
    throw new Error(`Build catalogue is not available for "${gameId}"`);
  }
  return poe1Catalogue;
}
