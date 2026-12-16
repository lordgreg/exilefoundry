import type { GameId } from '../core/games/types.ts';
import {
  poe1SearchEntry,
  poe2SearchEntry,
  type SearchEntry,
} from './search.ts';

/**
 * The build catalogue and PoE 2 guides are much larger than the header that
 * opens the search, so they are imported on first use. The mapped entries are
 * cached per game: reopening the dialog reuses them instead of re-importing
 * and re-mapping the whole catalogue.
 */
const cache = new Map<GameId, Promise<SearchEntry[]>>();

async function buildEntries(game: GameId): Promise<SearchEntry[]> {
  if (game === 'poe2') {
    const { POE2_GUIDES } = await import('../compiled-data/poe2-guides.ts');
    return POE2_GUIDES.map(poe2SearchEntry);
  }
  const { BUILDS } = await import('../compiled-data/builds.ts');
  const { isPoe1Deprecated } = await import('../core/builds/deprecation.ts');
  return BUILDS.filter(({ id }) => !isPoe1Deprecated(id)).map(poe1SearchEntry);
}

export async function loadSearchEntries(game: GameId): Promise<SearchEntry[]> {
  const cached = cache.get(game);
  if (cached) return cached;

  const loading = buildEntries(game);
  cache.set(game, loading);
  try {
    return await loading;
  } catch (error) {
    // Do not cache a failed import; the next open gets a fresh attempt.
    cache.delete(game);
    throw error;
  }
}
