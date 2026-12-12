import generatedBuilds from '../generated/poe2/filter-builds.json';

/** The league a game's guides currently target. */
export interface GameLeague {
  id: string;
  name: string;
}

/**
 * The pinned current league from `src/presets/poe2/league.yaml`, compiled into
 * the filter build list. The catalogue and the filter page read the same value,
 * so a season tag and a league label can never disagree.
 */
export const POE2_CURRENT_LEAGUE: GameLeague | null =
  generatedBuilds.league ?? null;
