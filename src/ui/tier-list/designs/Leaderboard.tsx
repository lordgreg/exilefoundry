import { useState } from 'react';
import type { TierListBuild } from '../../../core/tier-list/tier-list.ts';
import {
  RATING_AXIS_LABELS,
  categoryFor,
  formatScore,
  rankTierList,
  type RankedTierBuild,
  type RatingAxis,
  type TierListCategoryId,
} from '../../../core/tier-list/tier-list.ts';
import {
  BuildTagRow,
  CategorySummary,
  CategoryTabs,
  ScoreValue,
  TierBadge,
} from '../TierListPrimitives.tsx';

const AXES: RatingAxis[] = ['singleTarget', 'clear', 'tankiness', 'cost'];

function AxisCell({ axis, value }: { axis: RatingAxis; value: number | null | undefined }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="text-[10px] uppercase tracking-wide text-zinc-500 md:hidden">
        {RATING_AXIS_LABELS[axis]}
      </span>
      <span className="text-xs tabular-nums text-zinc-300">{value ?? '—'}</span>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
        <span
          className="block h-full rounded-full bg-gold-400/70"
          style={{ width: `${((value ?? 0) / 10) * 100}%` }}
        />
      </span>
    </div>
  );
}

function LeaderboardRow({
  entry,
  rank,
  categoryId,
}: {
  entry: RankedTierBuild;
  rank: number;
  categoryId: TierListCategoryId;
}) {
  const { build, score, tier } = entry;
  return (
    <div className="grid grid-cols-[2.25rem_2.5rem_minmax(0,1fr)_auto] items-center gap-3 border-t border-ink-700/70 px-3 py-3 transition-colors first:border-t-0 hover:bg-ink-800/35 md:grid-cols-[2.5rem_3rem_minmax(0,1.8fr)_5rem_repeat(4,3.25rem)] md:px-4">
      <span
        className={`text-center text-xs font-semibold tabular-nums ${
          rank <= 3 ? 'text-gold-200' : 'text-zinc-500'
        }`}
      >
        {rank}
      </span>
      <TierBadge tier={tier} size="sm" />
      <div className="flex min-w-0 items-center gap-3">
        {build.thumbnail && (
          <img
            src={build.thumbnail}
            alt=""
            aria-hidden="true"
            width={480}
            height={270}
            loading="lazy"
            decoding="async"
            className="hidden size-11 shrink-0 rounded-lg border border-ink-700 object-cover object-top sm:block"
          />
        )}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold leading-tight text-white">
            <a href={build.href} className="underline-offset-4 hover:underline">
              {build.name}
            </a>
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-zinc-400">
            {build.className} / {build.ascendancy} · {build.mainSkill}
          </p>
          <BuildTagRow
            build={build}
            currentCategory={categoryId}
            maxHints={2}
            className="mt-1.5"
          />
          <p className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] tabular-nums text-zinc-500 md:hidden">
            {AXES.map((axis) => (
              <span key={axis}>
                {RATING_AXIS_LABELS[axis]} {build.ratings?.[axis] ?? '—'}
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="text-right">
        <ScoreValue score={score} className="text-sm" />
      </div>
      {AXES.map((axis) => (
        <div key={axis} className="hidden md:block">
          <AxisCell axis={axis} value={build.ratings?.[axis]} />
        </div>
      ))}
    </div>
  );
}

export default function Leaderboard({
  builds,
  categoryId,
  onCategoryChange,
}: {
  builds: readonly TierListBuild[];
  categoryId: TierListCategoryId;
  onCategoryChange: (category: TierListCategoryId) => void;
}) {
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const category = categoryFor(categoryId);
  const ranked = rankTierList(builds, categoryId);
  const classes = [...new Set(builds.map((build) => build.className))].sort((a, b) =>
    a.localeCompare(b),
  );
  const needle = query.trim().toLowerCase();
  const visible = ranked.filter(({ build }) => {
    if (classFilter !== 'all' && build.className !== classFilter) return false;
    if (!needle) return true;
    return `${build.name} ${build.className} ${build.ascendancy} ${build.mainSkill}`
      .toLowerCase()
      .includes(needle);
  });
  const filtered = needle.length > 0 || classFilter !== 'all';

  return (
    <section aria-labelledby="leaderboard-heading" className="mt-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="leaderboard-heading" className="sr-only">
            {category.label} leaderboard
          </h2>
          <CategoryTabs
            builds={builds}
            active={categoryId}
            onChange={onCategoryChange}
          />
        </div>
        <p className="text-xs text-zinc-400">
          <span className="font-medium text-zinc-200">{visible.length}</span> of{' '}
          {ranked.length} shown
          {ranked[0] && (
            <>
              {' '}
              · top {formatScore(ranked[0].score)}
            </>
          )}
        </p>
      </div>

      <div className="mt-4">
        <CategorySummary category={category} />
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-900/40 p-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search ranked builds</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search build, class, ascendancy or skill"
            className="min-h-10 w-full rounded-lg border border-ink-600 bg-ink-950/70 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-gold-400/60 focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="shrink-0">Class</span>
          <select
            value={classFilter}
            onChange={(event) => setClassFilter(event.target.value)}
            className="min-h-10 rounded-lg border border-ink-600 bg-ink-950/70 px-2 text-sm text-zinc-200 focus:border-gold-400/60 focus:outline-none"
          >
            <option value="all">All classes</option>
            {classes.map((className) => (
              <option key={className} value={className}>
                {className}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/30">
        <div className="hidden grid-cols-[2.5rem_3rem_minmax(0,1.8fr)_5rem_repeat(4,3.25rem)] gap-3 bg-ink-950/40 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 md:grid">
          <span className="text-center">#</span>
          <span>Tier</span>
          <span>Build</span>
          <span className="text-right">Score</span>
          {AXES.map((axis) => (
            <span key={axis} className="text-right">
              {RATING_AXIS_LABELS[axis]}
            </span>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="border-t border-ink-700/70 px-4 py-8 text-center text-sm text-zinc-400">
            {filtered
              ? 'No ranked build matches those filters.'
              : 'No eligible builds for this category.'}
          </p>
        ) : (
          visible.map((entry, index) => (
            <LeaderboardRow
              key={entry.build.id}
              entry={entry}
              rank={index + 1}
              categoryId={categoryId}
            />
          ))
        )}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        Ranked by the selected category&apos;s weighted score. Boss, clear, tank
        and cost are the raw 1–10 editorial ratings; cost is inverted so 10 is
        cheapest to self-fund.
      </p>
    </section>
  );
}
