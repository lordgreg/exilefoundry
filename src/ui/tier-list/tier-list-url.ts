import type { GameId } from '../../core/games/types.ts';
import { tierListPageHref } from '../site-header-navigation.ts';

export const TIER_LIST_DESIGNS = [
  {
    id: 'board',
    number: '1',
    label: 'Tier board',
    hint: 'Classic S+ to C rows, one category at a time.',
  },
  {
    id: 'podium',
    number: '2',
    label: 'Podium',
    hint: 'Editorial spotlight with a top pick and ladder.',
  },
  {
    id: 'columns',
    number: '3',
    label: 'Triple column',
    hint: 'League start, endgame and SSF side by side.',
  },
  {
    id: 'leaderboard',
    number: '4',
    label: 'Leaderboard',
    hint: 'Dense, searchable ranking with the numbers up front.',
  },
  {
    id: 'explorer',
    number: '5',
    label: 'Card explorer',
    hint: 'Goal picker, art-led cards and tier filters.',
  },
] as const;

export type TierListDesignId = (typeof TIER_LIST_DESIGNS)[number]['id'];

export function tierListHref(game: GameId, design: TierListDesignId = 'board'): string {
  return `${tierListPageHref(game)}&design=${design}`;
}

export function readTierListDesign(search: string): TierListDesignId {
  const value = new URLSearchParams(search).get('design');
  if (!value) return 'board';
  const byNumber = TIER_LIST_DESIGNS.find((design) => design.number === value);
  if (byNumber) return byNumber.id;
  const byId = TIER_LIST_DESIGNS.find((design) => design.id === value);
  return byId?.id ?? 'board';
}
