import { useEffect, useState } from 'react';
import type { TierListBuild, TierGrade, TierListCategoryId } from '../../../core/tier-list/tier-list.ts';
import {
  RATING_AXIS_LABELS,
  TIER_GRADES,
  TIER_LIST_CATEGORIES,
  categoryFor,
  rankTierList,
} from '../../../core/tier-list/tier-list.ts';
import {
  BuildTagRow,
  CategoryCriteria,
  RatingPips,
  ScoreValue,
  TierBadge,
} from '../TierListPrimitives.tsx';

function GoalIcon({ category }: { category: TierListCategoryId }) {
  if (category === 'endgame') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
        <path
          d="M2 5.2 5.1 8 8 3l2.9 5L14 5.2V12H2V5.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (category === 'ssf') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
        <path
          d="M8 1.8 13 4v3.7c0 3-2 5.6-5 6.5-3-.9-5-3.5-5-6.5V4l5-2.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
      <path
        d="M8 1.5 12.5 8 8 14.5 3.5 8 8 1.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.7" fill="currentColor" />
    </svg>
  );
}

export default function CardExplorer({
  builds,
  categoryId,
  onCategoryChange,
}: {
  builds: readonly TierListBuild[];
  categoryId: TierListCategoryId;
  onCategoryChange: (category: TierListCategoryId) => void;
}) {
  const [tierFilter, setTierFilter] = useState<TierGrade | 'all'>('all');
  useEffect(() => {
    setTierFilter('all');
  }, [categoryId]);

  const category = categoryFor(categoryId);
  const ranked = rankTierList(builds, categoryId);
  const visible =
    tierFilter === 'all'
      ? ranked
      : ranked.filter((entry) => entry.tier === tierFilter);
  const tierCounts = Object.fromEntries(
    TIER_GRADES.map((tier) => [
      tier,
      ranked.filter((entry) => entry.tier === tier).length,
    ]),
  ) as Record<TierGrade, number>;

  return (
    <section aria-labelledby="explorer-heading" className="mt-6">
      <h2 id="explorer-heading" className="sr-only">
        Choose a tier list goal
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        {TIER_LIST_CATEGORIES.map((option) => {
          const selected = option.id === categoryId;
          const top = rankTierList(builds, option.id)[0];
          const count = rankTierList(builds, option.id).length;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onCategoryChange(option.id)}
              className={`group flex flex-col rounded-2xl border p-4 text-left transition-colors ${
                selected
                  ? 'border-gold-400/50 bg-gold-400/[0.07]'
                  : 'border-ink-700 bg-ink-900/40 hover:border-ink-500 hover:bg-ink-800/50'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span
                  className={`grid size-9 place-items-center rounded-xl border ${
                    selected
                      ? 'border-gold-400/40 bg-gold-400/15 text-gold-200'
                      : 'border-ink-700 bg-ink-950/50 text-zinc-400'
                  }`}
                >
                  <GoalIcon category={option.id} />
                </span>
                <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  {count} builds
                </span>
              </span>
              <span className="mt-3 text-sm font-semibold text-white">
                {option.label}
              </span>
              <span className="mt-1 text-[11px] uppercase tracking-[0.14em] text-gold-400">
                {option.kicker}
              </span>
              <span className="mt-2 text-xs leading-relaxed text-zinc-400">
                {option.description}
              </span>
              {top && (
                <span className="mt-3 border-t border-ink-700/70 pt-2.5 text-[11px] text-zinc-400">
                  Top pick:{' '}
                  <span className="font-medium text-zinc-200">{top.build.name}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-col gap-4 rounded-xl border border-ink-700 bg-ink-900/40 p-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
            {category.kicker}
          </p>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-300">
            {category.description}
          </p>
          <div className="mt-3">
            <CategoryCriteria category={category} />
          </div>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">Tier</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by tier">
            <button
              type="button"
              aria-pressed={tierFilter === 'all'}
              onClick={() => setTierFilter('all')}
              className={`inline-flex min-h-7 items-center gap-1 rounded-lg border px-2 text-[11px] transition-colors ${
                tierFilter === 'all'
                  ? 'border-gold-400/50 bg-gold-400/10 text-gold-100'
                  : 'border-ink-600 text-zinc-400 hover:border-ink-400 hover:text-zinc-200'
              }`}
            >
              All <span className="tabular-nums text-zinc-500">{ranked.length}</span>
            </button>
            {TIER_GRADES.map((tier) => (
              <button
                key={tier}
                type="button"
                aria-pressed={tierFilter === tier}
                disabled={tierCounts[tier] === 0}
                onClick={() => setTierFilter(tier)}
                className={`inline-flex min-h-7 items-center gap-1 rounded-lg border px-2 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                  tierFilter === tier
                    ? 'border-gold-400/50 bg-gold-400/10 text-gold-100'
                    : 'border-ink-600 text-zinc-400 hover:border-ink-400 hover:text-zinc-200'
                }`}
              >
                {tier} <span className="tabular-nums text-zinc-500">{tierCounts[tier]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-5 rounded-xl border border-ink-700 bg-ink-900/40 p-6 text-center text-sm text-zinc-400">
          No eligible builds in this tier for {category.label.toLowerCase()}.
        </p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(({ build, score, tier }, index) => (
            <article
              key={build.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/50 transition-colors hover:border-gold-400/30"
            >
              <div className="relative h-36 overflow-hidden border-b border-ink-700/80 bg-ink-950">
                {build.image && (
                  <img
                    src={build.image}
                    alt=""
                    aria-hidden="true"
                    width={1400}
                    height={788}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top opacity-65 transition-opacity group-hover:opacity-80"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/20 to-ink-950/30" />
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <TierBadge tier={tier} />
                  <span className="rounded-full border border-ink-700 bg-ink-950/80 px-2 py-1 text-[10px] font-medium tabular-nums text-zinc-300">
                    #{index + 1}
                  </span>
                </div>
                <span className="absolute right-3 top-3 rounded-full border border-gold-400/35 bg-ink-950/80 px-2.5 py-1 text-xs">
                  <ScoreValue score={score} />
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                  {build.className} / {build.ascendancy}
                </p>
                <h3 className="mt-1 text-lg font-semibold leading-tight text-white">
                  <a href={build.href} className="underline-offset-4 hover:underline">
                    {build.name}
                  </a>
                </h3>
                <p className="mt-0.5 text-xs font-medium text-gold-400">
                  {build.mainSkill}
                </p>
                <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-zinc-400">
                  {build.summary}
                </p>

                {build.ratings && (
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-ink-700/70 pt-3">
                    {(['singleTarget', 'clear', 'tankiness', 'cost'] as const).map((axis) => (
                      <div key={axis} className="flex items-center justify-between gap-2">
                        <dt className="text-[10px] uppercase tracking-wide text-zinc-500">
                          {RATING_AXIS_LABELS[axis]}
                        </dt>
                        <dd>
                          <RatingPips axis={axis} value={build.ratings?.[axis]} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="mt-auto pt-3">
                  <BuildTagRow
                    build={build}
                    currentCategory={categoryId}
                    maxHints={3}
                    showUnique
                  />
                  <a
                    href={build.href}
                    className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border border-gold-400/35 bg-gold-400/5 px-3 text-xs font-medium text-gold-100 transition-colors hover:bg-gold-400/15"
                  >
                    Open guide <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
