import type { ReactNode } from 'react';
import type { GameId } from '../../core/games/types.ts';
import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { CatalogueCard, CatalogueRow, type CatalogueCardModel } from '../build/CatalogueCard.tsx';

export interface CataloguePageProps {
  game: GameId;
  title: string;
  description: string;
  entries: CatalogueCardModel[];
  countLabel: string;
  note?: ReactNode;
  controls?: ReactNode;
  empty?: ReactNode;
  view?: 'cards' | 'list';
  footer?: ReactNode;
}

/** One catalogue shell for both games; only the entries and controls differ. */
export default function CataloguePage({
  game,
  title,
  description,
  entries,
  countLabel,
  note,
  controls,
  empty,
  view = 'cards',
  footer,
}: CataloguePageProps) {
  return (
    <div className="min-h-dvh">
      <SiteHeader active="builds" game={game} />
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <header>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <PageHeading title={title} description={description} />
            <span className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-500">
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

        {footer}
      </div>
      <SiteFooter />
    </div>
  );
}
