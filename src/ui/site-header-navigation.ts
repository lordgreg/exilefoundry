import type { GameId } from '../core/games/types.ts';

export type SitePage =
  | 'filter'
  | 'builds'
  | 'tier-list'
  | 'pob'
  | 'find-my-build'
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
  return `/builds.html?game=${game}`;
}

/** The shared tier list route; the game is selected by its query string. */
export function tierListPageHref(game: GameId): string {
  return `/tier-list.html?game=${game}`;
}

/** The shared, read-only Path of Building character sheet. */
export function pobPageHref(game: GameId): string {
  return `/pob.html?game=${game}`;
}

/** The bare legacy wizard URL originally meant PoE 2. */
export function findMyBuildGame(search: string): GameId {
  return new URLSearchParams(search).get('game') === 'poe1' ? 'poe1' : 'poe2';
}

export function findMyBuildHref(game: GameId): string {
  return `/find-my-build.html?game=${game}`;
}

/** Selecting another game starts at that game's matching tool or catalogue. */
export function gameSelectionDestination(game: GameId, active: SitePage): string {
  if (active === 'tier-list') return tierListPageHref(game);
  if (active === 'pob') return pobPageHref(game);
  if (active === 'find-my-build') return findMyBuildHref(game);
  if (game === 'poe1') {
    if (active === 'filter') return '/filter.html';
    if (active === 'demo') return '/filter-simulator.html';
    return buildsPageHref('poe1');
  }

  if (active === 'filter') return '/filter.html?game=poe2';
  if (active === 'demo') return '/filter-simulator.html#game=poe2';
  return buildsPageHref('poe2');
}

export function sharedNavHref(item: SharedNavItem, game: GameId): string {
  if (item === 'builds') return buildsPageHref(game);
  return game === 'poe2' ? '/filter.html?game=poe2' : '/filter.html';
}

export function filterToolHref(tool: FilterTool, game: GameId): string {
  if (tool === 'filter') return sharedNavHref('filter', game);
  if (tool === 'tests') {
    return game === 'poe1' ? '/filter-audit.html' : '/filter-audit.html#game=poe2';
  }
  return game === 'poe1' ? '/filter-simulator.html' : '/filter-simulator.html#game=poe2';
}
