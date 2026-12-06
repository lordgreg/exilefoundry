import type { GameId } from '../core/games/types.ts';

export type SitePage =
  | 'filter'
  | 'builds'
  | 'build'
  | 'demo'
  | 'changelog'
  | 'tests';

export type SharedNavItem = 'builds' | 'filter';
export type FilterTool = 'filter' | 'demo' | 'tests';

export function pageGame(search: string): GameId {
  return new URLSearchParams(search).get('game') === 'poe2' ? 'poe2' : 'poe1';
}

/** The one catalogue route; the game is selected by its query string. */
export function buildsPageHref(game: GameId): string {
  return `./builds.html?game=${game}`;
}

/** Selecting another game starts at that game's matching tool or catalogue. */
export function gameSelectionDestination(game: GameId, active: SitePage): string {
  if (game === 'poe1') {
    if (active === 'filter') return './filter.html';
    if (active === 'demo') return './filter-simulator.html';
    return buildsPageHref('poe1');
  }

  if (active === 'filter') return './filter.html?game=poe2';
  if (active === 'demo') return './filter-simulator.html#game=poe2';
  return buildsPageHref('poe2');
}

export function sharedNavHref(item: SharedNavItem, game: GameId): string {
  if (item === 'builds') return buildsPageHref(game);
  return game === 'poe2' ? './filter.html?game=poe2' : './filter.html';
}

export function filterToolHref(tool: FilterTool, game: GameId): string {
  if (tool === 'tests') {
    return game === 'poe1' ? './filter-audit.html' : './filter-audit.html#game=poe2';
  }
  const page =
    tool === 'filter'
      ? game === 'poe2'
        ? 'filter.html?game=poe2'
        : 'filter.html'
      : 'filter-simulator.html';
  return `./${page}${game === 'poe2' ? '#game=poe2' : ''}`;
}
