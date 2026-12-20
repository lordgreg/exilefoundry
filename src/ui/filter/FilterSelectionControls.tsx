import { buildGuidePath } from '../../core/build-urls.ts';
import type { ReactNode } from 'react';
import type { ThemeId } from '../../core/filter/themes.ts';
import type { GameId } from '../../core/games/types.ts';
import type { FilterFileInfo } from '../../sync/file-system.ts';
import { LeagueSelector } from '../LeagueSelector.tsx';
import { ThemeSelector } from '../ThemeSelector.tsx';
import ResumePanel from '../save/ResumePanel.tsx';
import type { FiltersFolder } from '../save/useFiltersFolder.ts';
import type { SavedBuild } from '../presets/storage.ts';
import {
  describeStoredCounts,
  storedFilterStatus,
  type StoredFilterCounts,
  type StoredFilterStatus,
  type StoredFilterSummary,
} from './stored-filters.ts';

export type FilterMode = 'start' | 'family' | 'ascendancy' | 'build' | 'scratch';

/** The selection surface both game adapters render. */
export interface FilterSelection {
  mode: FilterMode;
  familyId: string;
  ascendancyId: string;
  buildId: string;
  scratchStart: 'hide' | 'show';
  phase: string;
  strictness: string;
  theme: ThemeId;
  league?: 'current' | 'standard';
}

export interface FilterModeOption {
  id: FilterMode;
  label: string;
  hint: string;
}

export interface FilterFamilyOption {
  id: string;
  name: string;
  summary: string;
}

export interface FilterAscendancyOption {
  id: string;
  name: string;
  className: string;
  defaultFamilyId?: string;
}

export interface FilterBuildOption {
  id: string;
  name: string;
  class: string;
  mainSkill: string;
  medal?: string;
  status?: string;
}

export interface FilterPhaseOption {
  id: string;
  label: string;
  hint: string;
}

export interface FilterStrictnessOption {
  id: string;
  label: string;
}

export interface FilterSortOption {
  id: string;
  label: string;
  hint: string;
}

function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

const STORED_BADGE_STYLE: Record<StoredFilterStatus, string> = {
  current: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200',
  outdated: 'border-amber-400/50 bg-amber-400/10 text-amber-200',
  problem: 'border-red-400/50 bg-red-400/10 text-red-200',
};

const STORED_BADGE_GLYPH: Record<StoredFilterStatus, string> = {
  current: '✓',
  outdated: '↻',
  problem: '!',
};

/** Shared saved-file status vocabulary for filter cards and guide files. */
export function StoredFileBadge({ status, children, title }: {
  status: StoredFilterStatus;
  children?: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      aria-label={title}
      className={cx(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none',
        STORED_BADGE_STYLE[status],
      )}
    >
      <span aria-hidden="true">{STORED_BADGE_GLYPH[status]}</span>
      {children}
    </span>
  );
}

/** A saved-filter count on a selection card; the colour is the worst status. */
function StoredFilterBadge({ counts }: { counts?: StoredFilterCounts }) {
  const status = storedFilterStatus(counts);
  if (!counts || !status) return null;
  return <StoredFileBadge status={status} title={describeStoredCounts(counts)}>{counts.total}</StoredFileBadge>;
}

function StoredFilterLegend({ summary }: { summary: StoredFilterSummary }) {
  if (summary.total.total === 0) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
      <span>Saved filters:</span>
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="text-emerald-300">✓</span>
        current
      </span>
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="text-amber-300">↻</span>
        older presets
      </span>
      <span className="inline-flex items-center gap-1">
        <span aria-hidden="true" className="text-red-300">!</span>
        needs attention
      </span>
    </p>
  );
}

export function OptionButton({
  selected,
  onClick,
  title,
  subtitle,
  compact = false,
  stored,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  compact?: boolean;
  stored?: StoredFilterCounts;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'min-w-0 rounded-lg border px-3 text-left transition-colors',
        compact ? 'py-2' : 'py-2.5',
        selected
          ? 'border-gold-400 bg-gold-400/10 text-white'
          : 'border-ink-700 bg-ink-800/40 text-zinc-300 hover:border-ink-500',
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="block min-w-0 text-sm font-medium leading-tight">
          {title}
        </span>
        <StoredFilterBadge counts={stored} />
      </span>
      {subtitle && (
        <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-zinc-400">
          {subtitle}
        </span>
      )}
    </button>
  );
}

export default function FilterSelectionControls({
  game,
  state,
  modes,
  families,
  ascendancies,
  builds,
  phases,
  strictness,
  buildSorts,
  buildSort,
  onBuildSort,
  onUpdate,
  getFamily,
  folder,
  onLoadBuild,
  onLoadFile,
  listBuilds,
  notice,
  showResume = true,
  showScratchStart = true,
  showLeague = false,
  leagueName = 'Current league',
  themeId,
  guideHref = (id) => buildGuidePath(game, id),
  classOrder,
  scratchNote,
  phaseAppliesToScratch = false,
  strictnessAppliesToScratch = false,
  storedFilters,
}: {
  game: GameId;
  state: FilterSelection;
  modes: readonly FilterModeOption[];
  families: readonly FilterFamilyOption[];
  ascendancies: readonly FilterAscendancyOption[];
  builds: readonly FilterBuildOption[];
  phases: readonly FilterPhaseOption[];
  strictness: readonly FilterStrictnessOption[];
  buildSorts: readonly FilterSortOption[];
  buildSort: string;
  onBuildSort: (sort: string) => void;
  onUpdate: (patch: Partial<FilterSelection>) => void;
  getFamily: (id: string) => FilterFamilyOption | undefined;
  folder?: FiltersFolder;
  onLoadBuild?: (build: SavedBuild) => void;
  onLoadFile?: (file: FilterFileInfo) => void;
  listBuilds?: () => SavedBuild[];
  notice?: string | null;
  showResume?: boolean;
  showScratchStart?: boolean;
  showLeague?: boolean;
  leagueName?: string;
  themeId: string;
  guideHref?: (id: string) => string;
  classOrder?: readonly string[];
  scratchNote?: string;
  phaseAppliesToScratch?: boolean;
  strictnessAppliesToScratch?: boolean;
  /** Saved builds and connected-folder files, grouped by the card that reopens them. */
  storedFilters?: StoredFilterSummary;
}) {
  const isStart = state.mode === 'start';
  const groups = new Map<string, FilterAscendancyOption[]>();
  for (const ascendancy of ascendancies) {
    const entries = groups.get(ascendancy.className) ?? [];
    groups.set(ascendancy.className, [...entries, ascendancy]);
  }
  const groupedEntries = classOrder?.length
    ? classOrder.flatMap((className) => {
        const entries = groups.get(className);
        return entries ? [[className, entries] as const] : [];
      })
    : [...groups.entries()];
  return (
    <div className="min-w-0 space-y-7">
      {showLeague && (
        <LeagueSelector
          id={`${themeId}-league`}
          value={state.league ?? 'current'}
          options={[
            { id: 'current', name: leagueName },
            { id: 'standard', name: 'Standard' },
          ]}
          onChange={(league) => onUpdate({ league: league as 'current' | 'standard' })}
          note="The current league is preselected; Standard is the fallback."
        />
      )}

      <section aria-label="Selection mode">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist">
          {modes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={state.mode === mode.id}
              onClick={() => onUpdate({ mode: mode.id })}
              className={cx(
                'rounded-lg border px-2 py-2.5 text-left transition-colors',
                state.mode === mode.id
                  ? 'border-gold-400 bg-gold-400/10'
                  : 'border-ink-700 bg-ink-800/40 hover:border-ink-500',
              )}
            >
              <span className="flex items-start justify-between gap-1">
                <span className="block text-sm font-medium text-white">
                  {mode.label}
                </span>
                <StoredFilterBadge counts={storedFilters?.modes[mode.id]} />
              </span>
              <span className="mt-0.5 block text-[11px] leading-tight text-zinc-400">
                {mode.hint}
              </span>
            </button>
          ))}
        </div>
        {storedFilters && <StoredFilterLegend summary={storedFilters} />}
      </section>

      {isStart && (
        <>
          <p className="rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs leading-relaxed text-zinc-400">
            Nothing is selected yet. Choose a way to build to generate a
            filter. The import box appears once a mode is picked.
          </p>
          {showResume && folder && onLoadBuild && onLoadFile && (
            <ResumePanel
              folder={folder}
              onLoadBuild={onLoadBuild}
              onLoadFile={onLoadFile}
              {...(listBuilds ? { listBuilds } : {})}
            />
          )}
          {notice && <p className="text-[11px] text-amber-300">{notice}</p>}
        </>
      )}

          {state.mode === 'scratch' && showScratchStart && (
        <section aria-labelledby="scratch-heading">
          <h2
            id="scratch-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            1. Starting point
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(['hide', 'show'] as const).map((start) => (
              <button
                key={start}
                type="button"
                aria-pressed={state.scratchStart === start}
                onClick={() => onUpdate({ scratchStart: start })}
                className={cx(
                  'rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                  state.scratchStart === start
                    ? 'border-gold-400 bg-gold-400/10 text-white'
                    : 'border-ink-700 bg-ink-800/40 text-zinc-300 hover:border-ink-500',
                )}
              >
                {start === 'hide' ? 'Hide everything' : 'Show everything'}
              </button>
            ))}
          </div>
          {scratchNote && (
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {scratchNote}
            </p>
          )}
        </section>
      )}

      {state.mode === 'family' && (
        <section aria-labelledby="family-heading">
          <h2
            id="family-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            1. Family
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {families.map((family) => (
              <OptionButton
                key={family.id}
                selected={state.familyId === family.id}
                onClick={() => onUpdate({ familyId: family.id })}
                title={family.name}
                subtitle={family.summary}
                stored={storedFilters?.families[family.id]}
              />
            ))}
          </div>
        </section>
      )}

      {state.mode === 'ascendancy' && (
        <section aria-labelledby="ascendancy-heading">
          <h2
            id="ascendancy-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            1. Ascendancy
          </h2>
          {groupedEntries.map(([className, entries]) => (
            <div key={className} className="mt-4">
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                {className}
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {entries.map((entry) => (
                  <OptionButton
                    key={entry.id}
                    compact
                    selected={entry.id === state.ascendancyId}
                    onClick={() => onUpdate({ ascendancyId: entry.id })}
                    title={entry.name}
                    stored={storedFilters?.ascendancies[entry.id]}
                    subtitle={
                      entry.defaultFamilyId
                        ? getFamily(entry.defaultFamilyId)?.name
                        : 'No default family'
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {state.mode === 'build' && (
        <section aria-labelledby="build-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="build-heading"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              Our builds
            </h2>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Order builds by">
              {buildSorts.map((sort) => (
                <button
                  key={sort.id}
                  type="button"
                  title={sort.hint}
                  aria-pressed={buildSort === sort.id}
                  onClick={() => onBuildSort(sort.id)}
                  className={cx(
                    'rounded border px-2 py-0.5 text-[10px]',
                    buildSort === sort.id
                      ? 'border-gold-400/60 bg-gold-400/10 text-gold-300'
                      : 'border-ink-600 text-zinc-400 hover:text-zinc-300',
                  )}
                >
                  {sort.label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Each seed is compiled from the authored guide. The filter
            highlights the bases that build wants, including its leveling
            steps.
          </p>
          {state.buildId && (
            <p className="mt-2 text-xs text-zinc-400">
              <a
                href={guideHref(state.buildId)}
                className="text-gold-300 underline underline-offset-2"
              >
                Read the guide
              </a>{' '}
              — tree, gear, gems, leveling, ascendancy order and pantheon.
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {builds.map((entry) => (
              <OptionButton
                key={entry.id}
                compact
                selected={entry.id === state.buildId}
                onClick={() => onUpdate({ buildId: entry.id })}
                title={entry.name}
                stored={storedFilters?.builds[entry.id]}
                subtitle={`${entry.class} / ${entry.mainSkill}${entry.medal ? ` · ${entry.medal}` : ''}`}
              />
            ))}
          </div>
        </section>
      )}

      {!isStart && (state.mode !== 'scratch' || phaseAppliesToScratch) && (
        <section aria-labelledby="phase-heading">
          <h2
            id="phase-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            Phase
          </h2>
          <div className={`mt-3 grid gap-2 ${phases.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {phases.map((phase) => (
              <button
                key={phase.id}
                type="button"
                aria-pressed={phase.id === state.phase}
                onClick={() => onUpdate({ phase: phase.id })}
                className={cx(
                  'rounded-lg border px-3 py-2.5 text-left transition-colors',
                  phase.id === state.phase
                    ? 'border-gold-400 bg-gold-400/10'
                    : 'border-ink-700 bg-ink-800/40 hover:border-ink-500',
                )}
              >
                <span className="block text-sm font-medium text-white">
                  {phase.label}
                </span>
                <span className="text-xs text-zinc-400">{phase.hint}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!isStart && (state.mode !== 'scratch' || strictnessAppliesToScratch) && (
        <section aria-labelledby="strictness-heading">
          <h2
            id="strictness-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            Strictness
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {strictness.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={entry.id === state.strictness}
                onClick={() => onUpdate({ strictness: entry.id })}
                className={cx(
                  'rounded-lg border px-3 py-2 text-sm transition-colors',
                  entry.id === state.strictness
                    ? 'border-gold-400 bg-gold-400/10 text-white'
                    : 'border-ink-700 bg-ink-800/40 text-zinc-300 hover:border-ink-500',
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {!isStart && (
        <ThemeSelector
          theme={state.theme}
          onChange={(theme) => onUpdate({ theme })}
          id={themeId}
        />
      )}
    </div>
  );
}
