import type { TierListBuild, TierListCategoryId } from '../../core/tier-list/tier-list.ts';
import {
  categoryFor,
  formatScore,
  groupTierList,
  isEligibleForCategory,
  rankTierList,
} from '../../core/tier-list/tier-list.ts';
import {
  BuildTagRow,
  CategorySummary,
  CategoryTabs,
  ScoreBar,
  ScoreValue,
  TierBadge,
  tierRailClass,
} from './TierListPrimitives.tsx';

function BoardCard({
  build,
  score,
  category,
}: {
  build: TierListBuild;
  score: number;
  category: TierListCategoryId;
}) {
  return (
    <a
      href={build.href}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-ink-700 bg-ink-900/60 p-3 transition-colors hover:border-gold-400/40 hover:bg-ink-800/60"
    >
      {build.thumbnail && (
        <>
          <img
            src={build.thumbnail}
            alt=""
            aria-hidden="true"
            width={480}
            height={270}
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-[0.12] transition-opacity group-hover:opacity-[0.18]"
          />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ink-950/90 via-ink-950/70 to-ink-950/50" />
        </>
      )}
      <span className="relative flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate text-[9px] uppercase tracking-[0.16em] text-zinc-400">
            {build.className} / {build.ascendancy}
          </span>
          <span className="mt-0.5 block text-sm font-semibold leading-tight text-white underline-offset-4 group-hover:underline">
            {build.name}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-zinc-400">
            {build.mainSkill}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <ScoreValue score={score} className="text-sm" />
        </span>
      </span>
      <span className="relative mt-2 block">
        <ScoreBar score={score} />
      </span>
      <BuildTagRow
        build={build}
        currentCategory={category}
        maxHints={2}
        className="relative mt-2.5"
      />
    </a>
  );
}

export default function TierBoard({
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
  const excluded = builds.filter((build) => !isEligibleForCategory(build, categoryId)).length;
  const groups = groupTierList(ranked);
  const top = ranked[0];

  return (
    <section aria-labelledby="board-category-heading" className="mt-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 id="board-category-heading" className="sr-only">
            {category.label} tier board
          </h2>
          <CategoryTabs
            builds={builds}
            active={categoryId}
            onChange={onCategoryChange}
          />
        </div>
        <p className="text-xs text-zinc-400">
          <span className="font-medium text-zinc-200">{ranked.length}</span>{' '}
          ranked {ranked.length === 1 ? 'build' : 'builds'}
          {excluded > 0 && (
            <>
              {' '}
              · {excluded} not eligible for this board
            </>
          )}
          {top && (
            <>
              {' '}
              · top score{' '}
              <span className="font-medium text-white">{formatScore(top.score)}</span>
            </>
          )}
        </p>
      </div>

      <div className="mt-4">
        <CategorySummary category={category} />
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/30">
        {groups.map((group) => (
          <section
            key={group.tier}
            aria-label={`${group.tier} tier`}
            className="grid border-t border-ink-700/80 first:border-t-0 md:grid-cols-[104px_minmax(0,1fr)]"
          >
            <div
              className={`flex items-center gap-3 border-b border-ink-700/70 px-4 py-3 md:flex-col md:justify-center md:border-b-0 md:border-r md:px-3 md:py-4 ${tierRailClass(group.tier)}`}
            >
              <TierBadge tier={group.tier} size="lg" />
              <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">
                {group.builds.length} {group.builds.length === 1 ? 'build' : 'builds'}
              </span>
            </div>
            <div className="p-3 md:p-4">
              {group.builds.length === 0 ? (
                <p className="flex h-full min-h-14 items-center text-xs text-zinc-500">
                  No build lands in this tier.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {group.builds.map(({ build, score }) => (
                    <BoardCard
                      key={build.id}
                      build={build}
                      score={score}
                      category={categoryId}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        Scores are weighted editorial ratings, not a performance gate. Tiers use
        one shared threshold table (S+ 8.0+, S 7.5+, A 7.0+, B 6.5+) for both
        games.
      </p>
    </section>
  );
}
