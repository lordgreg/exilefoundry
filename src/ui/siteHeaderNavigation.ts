import type { GameId } from '../core/games/types.ts';

export type SitePage =
  | 'filter'
  | 'builds'
  | 'build'
  | 'poe2builds'
  | 'demo'
  | 'changelog'
  | 'tests';

export type SharedNavItem = 'builds' | 'filter';
export type FilterTool = 'filter' | 'demo' | 'tests';

export function pageGame(search: string): GameId {
  return new URLSearchParams(search).get('game') === 'poe2' ? 'poe2' : 'poe1';
}

/** Selecting another game starts at that game's matching tool or catalogue. */
export function gameSelectionDestination(
  game: GameId,
  active: SitePage,
  poe2Candidate: boolean,
): string {
  if (game === 'poe1') {
    if (active === 'filter') return './filter.html';
    if (active === 'demo') return './demo.html';
    return './';
  }

  if (poe2Candidate && active === 'filter') {
    return './poe2-filter.html#game=poe2';
  }
  if (poe2Candidate && active === 'demo') {
    return './demo.html#game=poe2';
  }
  return './builds.html?game=poe2';
}

export function sharedNavHref(
  item: SharedNavItem,
  game: GameId,
  poe2Candidate: boolean,
): string | null {
  if (item === 'builds') {
    return game === 'poe2' ? './builds.html?game=poe2' : './';
  }
  if (game === 'poe2' && !poe2Candidate) return null;
  return game === 'poe2'
    ? './poe2-filter.html#game=poe2'
    : './filter.html';
}

export function filterToolHref(
  tool: FilterTool,
  game: GameId,
  poe2Candidate: boolean,
): string | null {
  if (tool === 'tests') {
    return game === 'poe1'
      ? './tests.html'
      : poe2Candidate
        ? './tests.html#game=poe2'
        : null;
  }
  if (game === 'poe2' && !poe2Candidate) return null;

  const page =
    tool === 'filter'
      ? game === 'poe2'
        ? 'poe2-filter.html'
        : 'filter.html'
      : 'demo.html';
  return `./${page}${game === 'poe2' ? '#game=poe2' : ''}`;
}
