import type { ReactNode } from 'react';
import type { GameId } from '../../core/games/types.ts';
import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';
import SkipLink from '../SkipLink.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { CatalogueCard, CatalogueRow, type CatalogueCardModel } from '../build/CatalogueCard.tsx';
import { JsonLd } from '../seo/JsonLd.tsx';
import { usePageMeta } from '../seo/meta.ts';
import { catalogueCollectionNode } from '../../core/seo.ts';

export interface CataloguePageProps {
  game: GameId;
  title: string;
  description: string;
  entries: CatalogueCardModel[];
  /**
   * Every published entry, for structured data. The visible `entries` follow
   * the class/tag filters, and the ItemList should not change with a control.
   */
  allEntries?: CatalogueCardModel[];
  countLabel: string;
  note?: ReactNode;
  controls?: ReactNode;
  empty?: ReactNode;
  view?: 'cards' | 'list';
}

const GAME_NAME: Record<GameId, string> = {
  poe1: 'Path of Exile 1',
  poe2: 'Path of Exile 2',
};

/** One catalogue shell for both games; only the entries and controls differ. */
export default function CataloguePage({
  game,
  title,
  description,
  entries,
  allEntries,
  countLabel,
  note,
  controls,
  empty,
  view = 'cards',
}: CataloguePageProps) {
  const gameName = GAME_NAME[game];
  const seoTitle = `${gameName} Build Guides | ExileFoundry`;
  const seoDescription = `Browse ${gameName} build guides by class, ascendancy and playstyle, each with gear, gems, passive trees and a matching loot filter.`;

  usePageMeta({
    title: seoTitle,
    description: seoDescription,
    canonicalPath: `/builds.html?game=${game}`,
    ogImageAlt: `${gameName} build guides on ExileFoundry`,
  });

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader active="builds" game={game} />
      <JsonLd
        data={catalogueCollectionNode({
          game,
          title: seoTitle,
          description: seoDescription,
          items: (allEntries ?? entries).map((entry) => ({ name: entry.name, href: entry.href })),
        })}
      />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-5 py-10 sm:px-8"
      >
        <header>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <PageHeading title={title} description={description} />
            <span className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-400">
              {countLabel}
            </span>
          </div>
          {note}
        </header>

        {controls}

        {entries.length === 0 ? (
          empty ?? <p className="mt-8 text-sm text-zinc-400">No entries yet.</p>
        ) : view === 'cards' ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => (
              <CatalogueCard key={entry.href} model={entry} />
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2">
            {entries.map((entry) => (
              <CatalogueRow key={entry.name} model={entry} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
