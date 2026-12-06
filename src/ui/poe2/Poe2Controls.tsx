import {
  POE2_MODES,
  getPoe2Ascendancy,
  getPoe2Family,
  type Poe2BuildFilterOption,
  type Poe2Catalogue,
  type Poe2StatePatch,
} from './catalogue.ts';
import type { Poe2CandidateState } from './candidateState.ts';
import { ThemeSelector } from '../ThemeSelector.tsx';
import { LeagueSelector } from '../LeagueSelector.tsx';
import type { ThemeId } from '../../core/filter/themes.ts';

function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

function OptionButton({
  selected,
  onClick,
  title,
  subtitle,
  compact = false,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  compact?: boolean;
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
      <span className="block text-sm font-medium leading-tight">{title}</span>
      {subtitle && (
        <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-zinc-500">
          {subtitle}
        </span>
      )}
    </button>
  );
}

function classGroups(catalogue: Poe2Catalogue): Map<string, typeof catalogue.ascendancies> {
  const groups = new Map<string, typeof catalogue.ascendancies>();
  for (const ascendancy of catalogue.ascendancies) {
    const entries = groups.get(ascendancy.className) ?? [];
    groups.set(ascendancy.className, [...entries, ascendancy]);
  }
  return groups;
}

export function Poe2Controls({
  catalogue,
  state,
  onChange,
  builds = [],
  pendingMode = null,
  league = 'current',
  theme = state?.theme ?? 'rarity',
  leagueName = 'Current league',
}: {
  catalogue: Poe2Catalogue;
  state: Poe2CandidateState | null;
  onChange: (patch: Poe2StatePatch) => void;
  builds?: readonly Poe2BuildFilterOption[];
  pendingMode?: Poe2CandidateState['mode'] | null;
  league?: Poe2CandidateState['league'];
  theme?: ThemeId;
  leagueName?: string;
}) {
  const groups = classGroups(catalogue);
  const mode = state?.mode ?? pendingMode;
  return (
    <div className="space-y-7">
      <LeagueSelector
        id="poe2-league"
        value={league}
        options={[
          { id: 'current', name: leagueName },
          { id: 'standard', name: 'Standard' },
        ]}
        onChange={(nextLeague) =>
          onChange({ league: nextLeague as 'current' | 'standard' })
        }
        note="The current league is preselected; Standard is the fallback."
      />

      <section aria-label="Selection mode">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Selection
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3" role="tablist">
          {POE2_MODES.map((selectionMode) => (
            <button
              key={selectionMode.id}
              type="button"
              role="tab"
              aria-selected={state?.mode === selectionMode.id}
              onClick={() => onChange({ mode: selectionMode.id })}
              className={cx(
                'rounded-lg border px-3 py-2.5 text-left transition-colors',
                mode === selectionMode.id
                  ? 'border-gold-400 bg-gold-400/10'
                  : 'border-ink-700 bg-ink-800/40 hover:border-ink-500',
              )}
            >
              <span className="block text-sm font-medium text-white">{selectionMode.label}</span>
              <span className="mt-0.5 block text-[11px] leading-tight text-zinc-500">
                {selectionMode.hint}
              </span>
            </button>
          ))}
        </div>
      </section>

      {mode === 'family' && (
        <section aria-labelledby="poe2-family-heading">
          <h2
            id="poe2-family-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
          >
            1. Family
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {catalogue.families.map((family) => (
              <OptionButton
                key={family.id}
                selected={family.id === (state?.mode === 'family' ? state.familyId : undefined)}
                onClick={() => onChange({ familyId: family.id })}
                title={family.name}
                subtitle={family.summary}
              />
            ))}
          </div>
        </section>
      )}

      {mode === 'ascendancy' && (
        <section aria-labelledby="poe2-ascendancy-heading">
          <h2
            id="poe2-ascendancy-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
          >
            1. Ascendancy
          </h2>
          {[...groups.entries()].map(([className, entries]) => (
            <div key={className} className="mt-4">
              <h3 className="mb-2 text-[11px] uppercase tracking-[0.18em] text-zinc-600">
                {className}
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {entries.map((ascendancy) => (
                  <OptionButton
                    key={ascendancy.id}
                    compact
                    selected={ascendancy.id === (state?.mode === 'ascendancy' ? state.ascendancyId : undefined)}
                    onClick={() => onChange({ ascendancyId: ascendancy.id })}
                    title={ascendancy.name}
                    subtitle={
                      ascendancy.defaultFamilyId
                        ? getPoe2Family(catalogue, ascendancy.defaultFamilyId)?.name
                        : 'No default family'
                    }
                  />
                ))}
              </div>
            </div>
          ))}
          {state?.mode === 'ascendancy' && state.familyId && (
            <p className="mt-3 text-xs text-zinc-500">
              Gear focus:{' '}
              <span className="text-zinc-300">
                {getPoe2Family(catalogue, state.familyId)?.name ?? state.familyId}
              </span>
            </p>
          )}
        </section>
      )}

      {mode === 'build' && (
        <section aria-labelledby="poe2-build-heading">
          <h2
            id="poe2-build-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
          >
            Development build profile
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-amber-300">
            These profiles are local development fixtures. Draft guide data is
            not exposed through production catalogues.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {builds.map((build) => (
              <OptionButton
                key={build.id}
                selected={state?.mode === 'build' && state.buildId === build.id}
                onClick={() => onChange({ buildId: build.id })}
                title={build.name}
                subtitle={build.summary}
              />
            ))}
          </div>
          {builds.length === 0 && (
            <p className="mt-2 text-xs text-zinc-500">
              No local build-filter fixture is available.
            </p>
          )}
        </section>
      )}

      {mode === 'from-scratch' && (
        <section aria-labelledby="poe2-scratch-heading">
          <h2
            id="poe2-scratch-heading"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
          >
            From Scratch
          </h2>
          <p className="mt-2 rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs leading-relaxed text-zinc-500">
            The beta priority policy is always visible: unlisted and unknown
            items keep the generic Show fallback. My rules are the only changes
            on top of that policy.
          </p>
        </section>
      )}

      {state && <section aria-labelledby="poe2-phase-heading">
        <h2
          id="poe2-phase-heading"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
        >
          Phase
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {catalogue.phases.map((phase) => (
            <button
              key={phase.id}
              type="button"
              aria-pressed={state.phase === phase.id}
              onClick={() => onChange({ phase: phase.id })}
              className={cx(
                'rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                state.phase === phase.id
                  ? 'border-gold-400 bg-gold-400/10 text-white'
                  : 'border-ink-700 bg-ink-800/40 text-zinc-300 hover:border-ink-500',
              )}
            >
              {phase.name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          Phase and strictness change visual emphasis only. Gold and unlisted
          items remain visible; this candidate does not apply Gold thresholds.
        </p>
      </section>}

      {state && <section aria-labelledby="poe2-strictness-heading">
        <h2
          id="poe2-strictness-heading"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
        >
          Strictness
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {catalogue.strictness.map((strictness) => (
            <button
              key={strictness.id}
              type="button"
              aria-pressed={state.strictness === strictness.id}
              onClick={() => onChange({ strictness: strictness.id })}
              className={cx(
                'rounded-lg border px-3 py-2 text-sm transition-colors',
                state.strictness === strictness.id
                  ? 'border-gold-400 bg-gold-400/10 text-white'
                  : 'border-ink-700 bg-ink-800/40 text-zinc-300 hover:border-ink-500',
              )}
            >
              {strictness.name}
            </button>
          ))}
        </div>
      </section>}

      {state && (
        <ThemeSelector
          theme={theme ?? 'rarity'}
          onChange={(nextTheme) => onChange({ theme: nextTheme })}
          id="poe2-filter-theme"
        />
      )}

      {state?.mode === 'ascendancy' && getPoe2Ascendancy(catalogue, state.ascendancyId) && (
        <p className="text-[11px] text-zinc-600">
          Strictness changes presentation priority only. It does not add
          unverified thresholds or hide rules.
        </p>
      )}
    </div>
  );
}
