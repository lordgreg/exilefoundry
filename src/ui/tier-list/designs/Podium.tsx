import type { TierListBuild, TierListCategoryId, RankedTierBuild } from '../../../core/tier-list/tier-list.ts';
import {
  RATING_AXIS_LABELS,
  categoryFor,
  formatScore,
  rankTierList,
} from '../../../core/tier-list/tier-list.ts';
import {
  BuildTagRow,
  CategoryCriteria,
  CategoryTabs,
  RatingPips,
  ScoreValue,
  TierBadge,
} from '../TierListPrimitives.tsx';

function PodiumHero({
  entry,
  categoryId,
}: {
  entry: RankedTierBuild;
  categoryId: TierListCategoryId;
}) {
  const { build, score, tier } = entry;
  const ratings = build.ratings;
  return (
    <article className="relative overflow-hidden rounded-2xl border border-gold-400/30 bg-ink-900/60">
      {build.image && (
        <img
          src={build.image}
          alt=""
          aria-hidden="true"
          width={1400}
          height={788}
          loading="eager"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-25"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ink-950/95 via-ink-950/80 to-ink-950/55" />
      <div className="relative flex min-h-[22rem] flex-col p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-gold-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-200">
            <span aria-hidden="true">#1</span> Top pick
          </span>
          <span className="flex items-center gap-2">
            <TierBadge tier={tier} />
            <ScoreValue score={score} className="text-sm" />
          </span>
        </div>

        <div className="mt-auto pt-8">
          <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
            {build.className} / {build.ascendancy} · {build.mainSkill}
          </p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
            <a href={build.href} className="underline-offset-4 hover:underline">
              {build.name}
            </a>
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-300">
            {build.summary}
          </p>

          {ratings && (
            <dl className="mt-5 grid max-w-xl grid-cols-2 gap-x-5 gap-y-2 rounded-xl border border-ink-700/80 bg-ink-950/50 p-3 sm:grid-cols-4">
              {(['singleTarget', 'clear', 'tankiness', 'cost'] as const).map((axis) => (
                <div key={axis} className="flex items-center justify-between gap-2">
                  <dt className="text-[10px] uppercase tracking-wide text-zinc-400">
                    {RATING_AXIS_LABELS[axis]}
                  </dt>
                  <dd>
                    <RatingPips axis={axis} value={ratings[axis]} />
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={build.href}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-gold-400/50 bg-gold-400/10 px-3.5 text-sm font-medium text-gold-100 transition-colors hover:bg-gold-400/20"
            >
              Open guide <span aria-hidden="true">→</span>
            </a>
            <BuildTagRow
              build={build}
              currentCategory={categoryId}
              maxHints={3}
              showUnique
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function RunnerUp({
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
    <a
      href={build.href}
      className="group flex min-w-0 items-center gap-3 rounded-xl border border-ink-700 bg-ink-900/50 p-3 transition-colors hover:border-gold-400/35 hover:bg-ink-800/60"
    >
      <span className="w-5 shrink-0 text-center text-xs font-medium tabular-nums text-zinc-500">
        {rank}
      </span>
      <div className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-white group-hover:underline group-hover:underline-offset-4">
          {build.name}
        </span>
        <span className="block truncate text-[11px] text-zinc-400">
          {build.className} / {build.ascendancy}
        </span>
        <BuildTagRow
          build={build}
          currentCategory={categoryId}
          maxHints={2}
          showUnique={false}
          className="mt-1.5"
        />
      </div>
      <span className="shrink-0 text-right">
        <TierBadge tier={tier} size="sm" />
        <ScoreValue score={score} className="mt-1 flex justify-end text-xs" />
      </span>
    </a>
  );
}

export default function Podium({
  builds,
  categoryId,
  onCategoryChange,
}: {
  builds: readonly TierListBuild[];
  categoryId: TierListCategoryId;
  onCategoryChange: (category: TierListCategoryId) => void;
}) {
  const category = categoryFor(categoryId);
  const ranked = rankTierList(builds, categoryId);
  const top = ranked[0];
  const runnerUps = ranked.slice(1, 4);
  const rest = ranked.slice(4);

  return (
    <section aria-labelledby="podium-category-heading" className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="podium-category-heading" className="sr-only">
            {category.label} podium
          </h2>
          <CategoryTabs
            builds={builds}
            active={categoryId}
            onChange={onCategoryChange}
            variant="underline"
          />
        </div>
        <p className="text-xs text-zinc-400">
          {ranked.length} eligible · {category.kicker}
        </p>
      </div>

      {!top ? (
        <p className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-4 text-sm text-zinc-400">
          No eligible builds for this category.
        </p>
      ) : (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
            <PodiumHero entry={top} categoryId={categoryId} />

            <aside className="flex flex-col gap-4">
              {runnerUps.length > 0 && (
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                    Close behind
                  </h3>
                  <div className="mt-2 flex flex-col gap-2">
                    {runnerUps.map((entry, index) => (
                      <RunnerUp
                        key={entry.build.id}
                        entry={entry}
                        rank={index + 2}
                        categoryId={categoryId}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-ink-700 bg-ink-900/40 p-4">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
                  {category.kicker}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {category.description}
                </p>
                <dl className="mt-3 space-y-2">
                  {category.weights.map(({ axis, weight }) => (
                    <div key={axis} className="flex items-center gap-3">
                      <dt className="w-16 shrink-0 text-[11px] text-zinc-400">
                        {RATING_AXIS_LABELS[axis]}
                      </dt>
                      <dd className="flex flex-1 items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700">
                          <span
                            className="block h-full rounded-full bg-gold-400/75"
                            style={{ width: `${weight}%` }}
                          />
                        </span>
                        <span className="w-8 text-right text-[10px] tabular-nums text-zinc-400">
                          {weight}%
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 border-t border-ink-700/80 pt-3">
                  <CategoryCriteria category={category} tone="plain" />
                </div>
              </div>
            </aside>
          </div>

          {rest.length > 0 && (
            <div className="mt-8">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">The rest of the ladder</h3>
                <span className="text-[11px] text-zinc-500">
                  {formatScore(top.score)} down to{' '}
                  {formatScore(rest[rest.length - 1]!.score)}
                </span>
              </div>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {rest.map((entry, index) => (
                  <RunnerUp
                    key={entry.build.id}
                    entry={entry}
                    rank={index + 5}
                    categoryId={categoryId}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
