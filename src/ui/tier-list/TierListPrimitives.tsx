import type { ReactNode } from 'react';
import type { TierListBuild, TierGrade, TierListCategory, TierListCategoryId, TierListTag } from '../../core/tier-list/tier-list.ts';
import {
  RATING_AXIS_LABELS,
  TIER_LIST_CATEGORIES,
  TAG_LABELS,
  formatScore,
  rankTierList,
  uniqueRequirementLabel,
  type RatingAxis,
} from '../../core/tier-list/tier-list.ts';

const TIER_STYLE: Record<TierGrade, string> = {
  'S+': 'border-fuchsia-400/60 bg-fuchsia-500/10 text-fuchsia-200',
  S: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200',
  A: 'border-gold-400/60 bg-gold-400/10 text-gold-200',
  B: 'border-sky-400/60 bg-sky-500/10 text-sky-200',
  C: 'border-zinc-500/60 bg-zinc-500/10 text-zinc-300',
};

const TIER_RAIL: Record<TierGrade, string> = {
  'S+': 'border-fuchsia-400/30 bg-fuchsia-500/[0.06]',
  S: 'border-emerald-400/25 bg-emerald-500/[0.05]',
  A: 'border-gold-400/25 bg-gold-400/[0.05]',
  B: 'border-sky-400/20 bg-sky-500/[0.04]',
  C: 'border-zinc-600/40 bg-zinc-500/[0.04]',
};

const TAG_STYLE: Record<TierListTag, string> = {
  'league-start': 'border-gold-400/35 bg-gold-400/10 text-gold-200',
  endgame: 'border-violet-400/35 bg-violet-500/10 text-violet-200',
  ssf: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
  bosskiller: 'border-rose-400/35 bg-rose-500/10 text-rose-200',
  hardcore: 'border-sky-400/35 bg-sky-500/10 text-sky-200',
};

const TAG_HINT_ORDER: TierListTag[] = ['bosskiller', 'hardcore', 'league-start', 'ssf'];

export function TierBadge({
  tier,
  size = 'md',
}: {
  tier: TierGrade;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-6 min-w-6 px-1.5 text-[10px]'
      : size === 'lg'
        ? 'h-12 min-w-12 px-2 text-lg'
        : 'h-8 min-w-8 px-2 text-xs';
  return (
    <span
      aria-label={`Tier ${tier}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border font-semibold tracking-wide ${sizeClass} ${TIER_STYLE[tier]}`}
    >
      {tier}
    </span>
  );
}

export function tierRailClass(tier: TierGrade): string {
  return TIER_RAIL[tier];
}

export function ScoreValue({
  score,
  className = '',
}: {
  score: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-baseline gap-0.5 tabular-nums ${className}`}>
      <strong className="font-semibold text-white">{formatScore(score)}</strong>
      <span className="text-[10px] font-normal text-zinc-500">/10</span>
    </span>
  );
}

export function ScoreBar({ score }: { score: number }) {
  const percent = Math.max(0, Math.min(100, (score / 10) * 100));
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
      <span
        className="block h-full rounded-full bg-gold-400/80"
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

/** Five pips for a 1-10 editorial axis. */
export function RatingPips({
  axis,
  value,
}: {
  axis: RatingAxis;
  value: number | null | undefined;
}) {
  if (value === null || value === undefined) {
    return <span className="text-[11px] text-zinc-500">—</span>;
  }
  const filled = Math.max(0, Math.min(5, Math.round(value / 2)));
  return (
    <span
      className="inline-flex items-center gap-1.5"
      aria-label={`${RATING_AXIS_LABELS[axis]} ${value} out of 10`}
      title={`${RATING_AXIS_LABELS[axis]} ${value}/10`}
    >
      <span className="flex gap-0.5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <span
            key={index}
            className={`size-1.5 rounded-full ${index < filled ? 'bg-gold-400' : 'bg-ink-600'}`}
          />
        ))}
      </span>
      <span className="w-4 text-[10px] tabular-nums text-zinc-400">{value}</span>
    </span>
  );
}

export function roleHints(
  build: Pick<TierListBuild, 'tags'>,
  currentCategory?: TierListCategoryId,
  max = 3,
): TierListTag[] {
  return TAG_HINT_ORDER.filter(
    (tag) => tag !== currentCategory && build.tags.includes(tag),
  ).slice(0, max);
}

export function TagPill({ tag }: { tag: TierListTag }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${TAG_STYLE[tag]}`}
    >
      {TAG_LABELS[tag]}
    </span>
  );
}

export function BuildTagRow({
  build,
  currentCategory,
  maxHints = 2,
  showUnique = true,
  className = '',
}: {
  build: TierListBuild;
  currentCategory?: TierListCategoryId;
  maxHints?: number;
  showUnique?: boolean;
  className?: string;
}) {
  const hints = roleHints(build, currentCategory, maxHints);
  const unique =
    showUnique && build.uniqueRequirement !== 'none'
      ? uniqueRequirementLabel(build)
      : undefined;
  if (hints.length === 0 && !unique) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {hints.map((tag) => (
        <TagPill key={tag} tag={tag} />
      ))}
      {unique && (
        <span
          title={unique}
          className="inline-flex max-w-full items-center truncate rounded border border-ink-600 bg-ink-900/70 px-1.5 py-0.5 text-[10px] text-zinc-400"
        >
          {unique}
        </span>
      )}
    </div>
  );
}

export function CategoryTabs({
  builds,
  active,
  onChange,
  variant = 'pills',
}: {
  builds: readonly TierListBuild[];
  active: TierListCategoryId;
  onChange: (category: TierListCategoryId) => void;
  variant?: 'pills' | 'underline';
}) {
  if (variant === 'underline') {
    return (
      <div role="group" aria-label="Tier list category" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-ink-700">
        {TIER_LIST_CATEGORIES.map((category) => {
          const selected = category.id === active;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(category.id)}
              className={`inline-flex min-h-10 items-center gap-2 border-b-2 px-0.5 text-sm transition-colors ${
                selected
                  ? 'border-gold-400 text-white'
                  : 'border-transparent text-zinc-400 hover:border-ink-500 hover:text-zinc-200'
              }`}
            >
              <span className="font-medium">{category.label}</span>
              <span className={`text-[10px] tabular-nums ${selected ? 'text-gold-300' : 'text-zinc-500'}`}>
                {rankTierList(builds, category.id).length}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Tier list category"
      className="inline-flex flex-wrap gap-1 rounded-xl border border-ink-700 bg-ink-900/60 p-1"
    >
      {TIER_LIST_CATEGORIES.map((category) => {
        const selected = category.id === active;
        return (
          <button
            key={category.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(category.id)}
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm transition-colors ${
              selected
                ? 'bg-gold-400/15 text-gold-100 shadow-sm ring-1 ring-gold-400/30'
                : 'text-zinc-400 hover:bg-ink-800/70 hover:text-zinc-200'
            }`}
          >
            <span>{category.label}</span>
            <span className={`text-[10px] tabular-nums ${selected ? 'text-gold-300' : 'text-zinc-500'}`}>
              {rankTierList(builds, category.id).length}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function CategoryCriteria({
  category,
  tone = 'pills',
}: {
  category: TierListCategory;
  tone?: 'pills' | 'plain';
}) {
  if (tone === 'plain') {
    return (
      <p className="text-[11px] leading-relaxed text-zinc-400">
        {category.criteria.join(' · ')}
      </p>
    );
  }
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={`${category.label} criteria`}>
      {category.criteria.map((criterion) => (
        <li
          key={criterion}
          className="rounded-full border border-ink-600/80 bg-ink-900/60 px-2 py-0.5 text-[10px] text-zinc-400"
        >
          {criterion}
        </li>
      ))}
    </ul>
  );
}

export function CategorySummary({
  category,
  children,
}: {
  category: TierListCategory;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/40 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
            {category.kicker}
          </p>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-zinc-300">
            {category.description}
          </p>
        </div>
        {children}
      </div>
      <div className="mt-3">
        <CategoryCriteria category={category} />
      </div>
    </div>
  );
}
