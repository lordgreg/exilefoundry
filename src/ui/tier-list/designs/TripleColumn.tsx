import { useState } from 'react';
import type { TierListBuild, TierListCategory } from '../../../core/tier-list/tier-list.ts';
import {
  RATING_AXIS_LABELS,
  TIER_LIST_CATEGORIES,
  rankTierList,
} from '../../../core/tier-list/tier-list.ts';
import {
  BuildTagRow,
  CategoryCriteria,
  ScoreBar,
  ScoreValue,
  TierBadge,
} from '../TierListPrimitives.tsx';

const PREVIEW_COUNT = 5;

function CategoryColumn({
  category,
  builds,
}: {
  category: TierListCategory;
  builds: readonly TierListBuild[];
}) {
  const [expanded, setExpanded] = useState(false);
  const ranked = rankTierList(builds, category.id);
  const visible = expanded ? ranked : ranked.slice(0, PREVIEW_COUNT);
  const hasMore = ranked.length > PREVIEW_COUNT;

  return (
    <section
      aria-labelledby={`column-${category.id}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/40"
    >
      <header className="border-b border-ink-700/80 bg-ink-950/30 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
          {category.kicker}
        </p>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <h2 id={`column-${category.id}`} className="text-lg font-semibold text-white">
            {category.label}
          </h2>
          <span className="text-[10px] uppercase tracking-wide text-zinc-500">
            {ranked.length} ranked
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">{category.description}</p>
        <div className="mt-3">
          <CategoryCriteria category={category} />
        </div>
      </header>

      <ol className="flex-1 divide-y divide-ink-700/70">
        {visible.map((entry, index) => {
          const { build, score, tier } = entry;
          const topAxis = category.weights[0]!.axis;
          return (
            <li key={build.id}>
              <a
                href={build.href}
                className="group flex min-w-0 gap-3 p-3.5 transition-colors hover:bg-ink-800/50"
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums ${
                    index === 0
                      ? 'border-gold-400/50 bg-gold-400/10 text-gold-200'
                      : 'border-ink-700 bg-ink-900/70 text-zinc-400'
                  }`}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white underline-offset-4 group-hover:underline">
                        {build.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                        {build.className} / {build.ascendancy}
                      </span>
                    </span>
                    <TierBadge tier={tier} size="sm" />
                  </span>

                  <span className="mt-1 block truncate text-[11px] text-zinc-500">
                    {build.mainSkill}
                  </span>

                  <span className="mt-2.5 flex items-center gap-2">
                    <ScoreBar score={score} />
                    <ScoreValue score={score} className="shrink-0 text-xs" />
                  </span>

                  <span className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                    <span>
                      Key axis: {RATING_AXIS_LABELS[topAxis]}{' '}
                      {build.ratings?.[topAxis] ?? '—'}
                    </span>
                    {build.ratings?.singleTarget !== undefined && category.id === 'ssf' && (
                      <span>Boss {build.ratings.singleTarget}</span>
                    )}
                  </span>

                  <BuildTagRow
                    build={build}
                    currentCategory={category.id}
                    maxHints={2}
                    showUnique
                    className="mt-2"
                  />
                </div>
              </a>
            </li>
          );
        })}
      </ol>

      {hasMore && (
        <footer className="border-t border-ink-700/80 p-3">
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            className="inline-flex min-h-9 w-full items-center justify-center rounded-lg border border-ink-600 px-3 text-xs text-zinc-300 transition-colors hover:border-gold-400/40 hover:bg-gold-400/5 hover:text-gold-100"
          >
            {expanded
              ? `Show top ${PREVIEW_COUNT}`
              : `Show all ${ranked.length} ${category.shortLabel} builds`}
          </button>
        </footer>
      )}
    </section>
  );
}

export default function TripleColumn({ builds }: { builds: readonly TierListBuild[] }) {
  return (
    <section aria-label="Tier list categories side by side" className="mt-6">
      <div className="grid gap-4 lg:grid-cols-3">
        {TIER_LIST_CATEGORIES.map((category) => (
          <CategoryColumn key={category.id} category={category} builds={builds} />
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        The same normalized inputs and scoring functions feed all three columns.
        Collapsed columns show the top {PREVIEW_COUNT}; expand one to see every
        eligible build.
      </p>
    </section>
  );
}
