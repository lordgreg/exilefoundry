import { useState } from 'react';
import type { GameId } from '../../core/games/types.ts';
import {
  TIER_LIST_CATEGORY_IDS,
  type TierListCategoryId,
} from '../../core/tier-list/tier-list.ts';
import { PageHeading } from '../PageHeading.tsx';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import { usePageMeta } from '../seo/meta.ts';
import { tierListPageHref } from '../site-header-navigation.ts';
import { tierListBuilds } from './tier-list-data.ts';
import TierBoard from './TierBoard.tsx';

const GAME_NAME: Record<GameId, string> = {
  poe1: 'Path of Exile 1',
  poe2: 'Path of Exile 2',
};

export function tierListCategoryFromSearch(search: string): TierListCategoryId {
  const value = new URLSearchParams(search).get('category');
  return TIER_LIST_CATEGORY_IDS.find((id) => id === value) ?? 'league-start';
}

function syncCategoryUrl(categoryId: TierListCategoryId): void {
  const params = new URLSearchParams(window.location.search);
  if (categoryId === 'league-start') params.delete('category');
  else params.set('category', categoryId);
  const query = params.toString();
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
  );
}

export default function TierListPage({ game }: { game: GameId }) {
  const [categoryId, setCategoryId] = useState<TierListCategoryId>(() =>
    tierListCategoryFromSearch(typeof window === 'undefined' ? '' : window.location.search),
  );
  const builds = tierListBuilds(game);
  const gameName = GAME_NAME[game];
  const season = builds.find((build) => build.season)?.season;

  const selectCategory = (next: TierListCategoryId) => {
    setCategoryId(next);
    syncCategoryUrl(next);
  };

  usePageMeta({
    title: `${gameName} Build Tier List | ExileFoundry`,
    description: `Compare ${gameName} builds for league start, endgame bossing and SSF with one shared scoring rule.`,
    canonicalPath: `/tier-list.html?game=${game}`,
    ogImageAlt: `${gameName} build tier list on ExileFoundry`,
  });

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader
        active="tier-list"
        game={game}
        onGameChange={(nextGame) => {
          const href = tierListPageHref(nextGame);
          window.location.assign(
            categoryId === 'league-start' ? href : `${href}&category=${categoryId}`,
          );
        }}
      />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <header className="rounded-2xl border border-ink-700 bg-ink-900/30 p-5 sm:p-6">
          <PageHeading
            eyebrow={`${gameName}${season ? ` · ${season}` : ''}`}
            title="Build tier list"
            description="Compare published builds for a fresh league start, endgame bossing and SSF. Both games use the same category weights and tier thresholds. League start only ranks builds with no required unique, SSF leaves out trade-only builds, and Endgame ranks every published guide."
          />
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-700/70 pt-3 text-[11px] text-zinc-400">
            <span>
              <strong className="font-medium text-zinc-200">{builds.length}</strong>{' '}
              published builds
            </span>
            <span aria-hidden="true" className="text-ink-600">
              ·
            </span>
            <span>3 categories</span>
            <span aria-hidden="true" className="text-ink-600">
              ·
            </span>
            <span>One scoring rule for both games</span>
            <span className="ml-auto text-zinc-500">
              Editorial ratings, not a performance gate.
            </span>
          </div>
        </header>

        <TierBoard
          builds={builds}
          categoryId={categoryId}
          onCategoryChange={selectCategory}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
