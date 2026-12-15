import { useState } from 'react';
import type { GameId } from '../../core/games/types.ts';
import type { TierListCategoryId } from '../../core/tier-list/tier-list.ts';
import { PageHeading } from '../PageHeading.tsx';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import { usePageMeta } from '../seo/meta.ts';
import { tierListBuilds } from './tier-list-data.ts';
import {
  TIER_LIST_DESIGNS,
  tierListHref,
  type TierListDesignId,
} from './tier-list-url.ts';
import CardExplorer from './designs/CardExplorer.tsx';
import Leaderboard from './designs/Leaderboard.tsx';
import Podium from './designs/Podium.tsx';
import TierBoard from './designs/TierBoard.tsx';
import TripleColumn from './designs/TripleColumn.tsx';

const GAME_NAME: Record<GameId, string> = {
  poe1: 'Path of Exile 1',
  poe2: 'Path of Exile 2',
};

function PrototypeBar({
  game,
  design,
}: {
  game: GameId;
  design: TierListDesignId;
}) {
  const active = TIER_LIST_DESIGNS.find((option) => option.id === design) ?? TIER_LIST_DESIGNS[0];
  return (
    <section
      aria-label="Tier list design prototypes"
      className="border-b border-ink-700/80 bg-ink-950/65"
    >
      <div className="mx-auto max-w-6xl px-5 py-3 sm:px-8">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="rounded border border-gold-400/40 bg-gold-400/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-300">
              Design draft
            </span>
            <span className="font-medium text-zinc-200">
              {active.number} · {active.label}
            </span>
            <span className="text-zinc-500">{active.hint}</span>
          </div>
          <nav aria-label="Tier list design options" className="flex flex-wrap gap-1.5">
            {TIER_LIST_DESIGNS.map((option) => {
              const selected = option.id === design;
              return (
                <a
                  key={option.id}
                  href={tierListHref(game, option.id)}
                  aria-current={selected ? 'page' : undefined}
                  title={option.hint}
                  className={`inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors ${
                    selected
                      ? 'border-gold-400/50 bg-gold-400/15 text-gold-100'
                      : 'border-ink-700 bg-ink-900/60 text-zinc-400 hover:border-ink-500 hover:text-zinc-200'
                  }`}
                >
                  <span className="text-[10px] tabular-nums opacity-70">{option.number}</span>
                  {option.label}
                </a>
              );
            })}
          </nav>
        </div>
      </div>
    </section>
  );
}

export default function TierListPage({
  game,
  design = 'board',
}: {
  game: GameId;
  design?: TierListDesignId;
}) {
  const [categoryId, setCategoryId] = useState<TierListCategoryId>('league-start');
  const builds = tierListBuilds(game);
  const gameName = GAME_NAME[game];
  const season = builds.find((build) => build.season)?.season;
  const designProps = {
    builds,
    categoryId,
    onCategoryChange: setCategoryId,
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
          window.location.assign(tierListHref(nextGame, design));
        }}
      />
      <PrototypeBar game={game} design={design} />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <header className="rounded-2xl border border-ink-700 bg-ink-900/30 p-5 sm:p-6">
          <PageHeading
            eyebrow={`${gameName}${season ? ` · ${season}` : ''}`}
            title="Build tier list"
            description="Compare every published build for a fresh league start, endgame bossing and SSF. Both games use the same category weights, eligibility rules and tier thresholds."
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

        {design === 'podium' ? (
          <Podium {...designProps} />
        ) : design === 'columns' ? (
          <TripleColumn builds={builds} />
        ) : design === 'leaderboard' ? (
          <Leaderboard {...designProps} />
        ) : design === 'explorer' ? (
          <CardExplorer {...designProps} />
        ) : (
          <TierBoard {...designProps} />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
