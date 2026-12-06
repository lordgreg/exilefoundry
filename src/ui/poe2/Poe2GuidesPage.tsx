import { useEffect, useRef, useState } from 'react';
import buildIndex from '../../generated/poe2/builds/index.json';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { buildGuideTitle } from '../buildTitle.ts';
import StepPicker from '../build/StepPicker.tsx';
import BuildChips from '../build/BuildChips.tsx';
import BuildChangelog from '../build/BuildChangelog.tsx';
import { CatalogueCard, CatalogueRow } from '../build/CatalogueCard.tsx';
import { DirectionIcon, ViewIcon } from '../build/CatalogueIcons.tsx';
import { TOGGLE_OFF, TOGGLE_ON } from '../build/catalogueStyles.ts';
import { tradeoffClass } from '../build/tradeoff.ts';
import type { BuildChangelogEntry, BuildChip } from '../../core/builds/types.ts';
import {
  POE2_SUPPORTED_CLASSES,
  POE2_PRODUCTION_VERSION,
  selectVerifiedPoe2Builds,
  type Poe2BuildArtifact,
  type Poe2BuildIndex,
  type Poe2CatalogueResult,
  type Poe2Presentation,
} from '../../poe2/builds/catalogue.ts';
import { Poe2PobCodeDiagnostics, Poe2StagePanel } from './Poe2GuideStage.tsx';
import { validateDraftGuideEvidence } from '../../poe2/builds/draft-evidence.ts';
import { poe2GuideRoots, poe2PhaseMetrics } from './stageMetrics.ts';
import {
  DEFAULT_POE2_CATALOGUE_STATE,
  filterPoe2Builds,
  isDefaultPoe2CatalogueState,
  poe2CatalogueClasses,
  poe2CatalogueDirectionLabel,
  poe2CatalogueTags,
  sortPoe2Builds,
  type Poe2CatalogueState,
  type Poe2CatalogueView,
} from './catalogueControls.ts';

const generatedArtifacts = import.meta.glob('../../generated/poe2/builds/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const files = Object.fromEntries(
  Object.entries(generatedArtifacts)
    .filter(([path]) => !path.endsWith('/index.json'))
    .map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1), value]),
);

const localDraftBuildId = (import.meta.env.DEV || __BUILD_ENV__ === 'development') ? 'spark-sorceress-chronomancer-guide-draft' : '';
const emptyCatalogue: Poe2CatalogueResult = { builds: [], rejected: [] };

export function parsePoe2GuideHash(hash: string): { buildId: string | null; anchorId: string | null; stepId: string | null } {
  const parts = hash.replace(/^#/, '').split('&').filter(Boolean);
  const buildPart = parts.find((part) => part.startsWith('build='));
  const stepPart = parts.find((part) => part.startsWith('step='));
  const anchorPart = parts.find((part) => !part.startsWith('build=') && !part.startsWith('step='));
  const decode = (value: string | undefined) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  };
  return {
    buildId: decode(buildPart?.slice('build='.length)),
    anchorId: decode(anchorPart),
    stepId: decode(stepPart?.slice('step='.length)),
  };
}

export function guideAnchorHash(buildId: string, anchorId: string, stepId?: string): string {
  const anchor = anchorId ? `${encodeURIComponent(anchorId)}&` : '';
  const step = stepId ? `&step=${encodeURIComponent(stepId)}` : '';
  return `#${anchor}build=${encodeURIComponent(buildId)}${step}`;
}

function scrollToSection(event: { preventDefault: () => void }, sectionId: string) {
  event.preventDefault();
  (document.getElementById(sectionId) ?? document.getElementById('guide'))
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function formatDps(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

const RATING_AXES: readonly { axis: string; label: string }[] = [
  { axis: 'tankiness', label: 'Tankiness' },
  { axis: 'singleTarget', label: 'Single target' },
  { axis: 'mapClear', label: 'Map clear' },
  { axis: 'cost', label: 'Cost' },
  { axis: 'campaignLeveling', label: 'Campaign leveling' },
];

/**
 * The measured Hit DPS line under the build title, matching the PoE 1 header.
 * Two phase metrics only: campaign and endgame. A stage is used only when its
 * authored code is the code the report measured.
 */
export function Poe2StageDamageSummary({ build }: { build: Poe2BuildArtifact }) {
  const metrics = poe2PhaseMetrics(build);
  if (metrics.length === 0) return null;
  return (
    <p
      className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px] text-zinc-500"
      data-testid="poe2-stage-dps"
    >
      {metrics.map((metric, index) => (
        <span key={metric.id} data-stage-id={metric.id}>
          {index > 0 && <span aria-hidden="true" className="mr-2 text-zinc-700">·</span>}
          {metric.label.toLowerCase()}{' '}
          <span className="text-zinc-200">{formatDps(metric.dps)} Hit DPS</span>
        </span>
      ))}
    </p>
  );
}

/**
 * Verified editorial ratings and the human review that signed them. Drafts
 * never reach this component, and no medal or aggregate score is derived: the
 * authored 1–5 values are shown as recorded. There is no PoE 2 rating
 * methodology page, so the PoE 1 1–10 methodology is deliberately not linked.
 */
export function Poe2Ratings({ build }: { build: Poe2BuildArtifact }) {
  if (build.evidence.status !== 'verified') return null;
  const ratings = build.evidence.ratings ?? [];
  const review = build.evidence.review;
  if (ratings.length === 0 && !review) return null;
  return (
    <section aria-labelledby="ratings" className="rounded-lg border border-ink-700 bg-ink-900/30 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="ratings" className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
          Editorial ratings
        </h3>
        <span className="text-[10px] uppercase tracking-wide text-zinc-600">
          Authored 1–5 · not a gate result
        </span>
      </div>
      {ratings.length > 0 ? (
        <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {RATING_AXES.map(({ axis, label }) => {
            const rating = ratings.find((entry) => entry.axis === axis);
            if (!rating) return null;
            return (
              <div key={axis} className="rounded border border-ink-700 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</dt>
                <dd className="text-sm text-zinc-200">{rating.score} / 5</dd>
              </div>
            );
          })}
        </dl>
      ) : (
        <p className="mt-1.5 text-xs text-zinc-500">
          No editorial ratings are recorded for this guide yet.
        </p>
      )}
      {review && (
        <p className="mt-2 text-[11px] text-zinc-500">
          Reviewed by {review.reviewer} ·{' '}
          <a
            href={review.evidence}
            target="_blank"
            rel="noreferrer noopener"
            className="text-zinc-300 underline-offset-2 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            review evidence <span className="sr-only">(opens in a new tab)</span>
          </a>
        </p>
      )}
    </section>
  );
}

const CHIP_KINDS = new Set<BuildChip['kind']>(['ssf', 'defence', 'playstyle', 'note', 'season', 'meta']);

/** Authored playstyle chips; class/ascendancy notes are only a fallback. */
export function presentationChips(build: Poe2BuildArtifact): BuildChip[] {
  const authored = (build.presentation?.tags ?? [])
    .filter((tag) => CHIP_KINDS.has(tag.kind as BuildChip['kind']))
    .map((tag) => ({ kind: tag.kind as BuildChip['kind'], label: tag.label, title: tag.title }));
  if (authored.length > 0) return authored;
  return [
    { kind: 'note', label: build.class },
    ...(build.ascendancy ? [{ kind: 'note' as const, label: build.ascendancy }] : []),
  ];
}

function Poe2BuildChips({ build }: { build: Poe2BuildArtifact }) {
  return <BuildChips ariaLabel="Build tags" chips={presentationChips(build)} />;
}

function TradeoffList({
  kind,
  entries,
}: {
  kind: 'pro' | 'con';
  entries: NonNullable<Poe2Presentation['pros']>;
}) {
  return (
    <ul className="mt-1.5 space-y-1 text-xs leading-snug">
      {entries.map((entry) => (
        <li key={entry.text} className={tradeoffClass(kind, entry.weight)}>
          <span aria-hidden="true" className="mr-1.5">{kind === 'pro' ? '+' : '−'}</span>
          {entry.text}
        </li>
      ))}
    </ul>
  );
}

/**
 * The guide introduction. Authored presentation data supplies the pros, cons,
 * overview and play notes. A guide without that copy states the gap instead of
 * borrowing PoE 1 prose.
 */
export function Poe2Introduction({ build, stepId }: { build: Poe2BuildArtifact; stepId?: string }) {
  const verified = build.evidence.status === 'verified';
  const presentation = build.presentation ?? {};
  const pros = presentation.pros ?? [];
  const cons = presentation.cons ?? [];
  const notes = presentation.playNotes;
  const hasNotes = Boolean(notes?.leveling?.trim() || notes?.maps?.trim() || notes?.bossing?.trim());
  return (
    <section
      id="introduction"
      aria-labelledby="introduction-title"
      className="flex flex-col gap-4 scroll-mt-[15rem] lg:scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="introduction-title" className="text-lg font-semibold tracking-tight text-white">
          Introduction
        </h2>
        <a
          href={guideAnchorHash(build.id, 'guide', stepId)}
          onClick={(event) => scrollToSection(event, 'guide')}
          className="inline-flex min-h-10 items-center rounded-lg border border-gold-400/40 bg-gold-400/[0.05] px-3 py-2 text-xs font-medium text-gold-200 transition-colors hover:border-gold-400/70 hover:bg-gold-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          Jump to progression guide <span aria-hidden="true" className="ml-1">↓</span>
        </a>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <section aria-labelledby="pros" className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] p-3">
          <h3 id="pros" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            Pros
          </h3>
          {pros.length > 0 ? (
            <TradeoffList kind="pro" entries={pros} />
          ) : (
            <p className="mt-1.5 text-xs leading-snug text-zinc-500">
              No authored pros are recorded for this PoE 2 guide yet.
            </p>
          )}
        </section>
        <section aria-labelledby="cons" className="rounded-lg border border-rose-500/25 bg-rose-500/[0.04] p-3">
          <h3 id="cons" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-300">
            Cons
          </h3>
          {cons.length > 0 ? (
            <TradeoffList kind="con" entries={cons} />
          ) : (
            <p className="mt-1.5 text-xs leading-snug text-zinc-500">
              No authored cons are recorded for this PoE 2 guide yet.
            </p>
          )}
        </section>
      </div>
      {(pros.length > 0 || cons.length > 0) && (
        <p className="-mt-2 text-[10px] text-zinc-600">
          Stronger colour means a bigger factor in the guide’s trade-offs.
        </p>
      )}

      <section aria-labelledby="overview" className="rounded-lg border border-ink-700 bg-ink-900/30 p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="overview" className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Overview
          </h3>
          <span className="text-[10px] uppercase tracking-wide text-zinc-600">
            {verified ? 'Verified scope' : 'Draft scope'}
          </span>
        </div>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-zinc-300">
          {build.class}{build.ascendancy ? ` / ${build.ascendancy}` : ''} · PoE 2 {build.gameVersion} · PoB2 {build.evidence.pobVersion}.
          {' '}Each step below shows the gems, gear, tree and measured values recorded for its saved checkpoint.
        </p>
        {presentation.overview ? (
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-zinc-400">
            {presentation.overview}
          </p>
        ) : (
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-zinc-500">
            {verified
              ? 'No authored overview text is recorded for this guide yet. The verified checkpoint measurements are the guide; every number is traceable to the selected checkpoint.'
              : 'No authored overview text is recorded for this guide yet. This draft is available for local review and is not in the verified catalogue.'}
          </p>
        )}
      </section>

      <Poe2Ratings build={build} />

      <details id="play-notes" className="group rounded-lg border border-ink-700 bg-ink-900/30">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-zinc-300 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-gold-400">
          More play notes
          <span className="ml-2 text-[10px] text-zinc-600 group-open:hidden">
            {hasNotes ? 'show leveling, mapping and bossing tips' : 'not recorded yet'}
          </span>
        </summary>
        <div className="grid gap-2 border-t border-ink-700 p-3 md:grid-cols-3">
          {hasNotes ? (
            ([
              ['leveling', 'Leveling'],
              ['maps', 'Maps'],
              ['bossing', 'Bossing'],
            ] as const).flatMap(([key, label]) => {
              const text = notes?.[key]?.trim();
              if (!text) return [];
              return [(
                <section key={key} aria-labelledby={`play-note-${key}`}>
                  <h4 id={`play-note-${key}`} className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    {label}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{text}</p>
                </section>
              )];
            })
          ) : (
            <p className="text-xs leading-relaxed text-zinc-500">
              No authored leveling, mapping or bossing notes are recorded for this PoE 2 guide
              yet. Authored prose is limited to the per-step instructions and gear priorities shown
              in the guide below.
            </p>
          )}
        </div>
      </details>
    </section>
  );
}

/**
 * Visitor feedback is only collected for PoE 1 builds. PoE 2 builds have no
 * baked counts and the page makes no network call, so this is an honest
 * unavailable state instead of an empty vote panel.
 */
export function Poe2Feedback() {
  return (
    <section aria-labelledby="feedback" className="rounded-lg border border-ink-700 bg-ink-900/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="feedback" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Player feedback
          </h3>
          <p className="mt-1 text-sm text-zinc-400">Not available for PoE 2 guides yet.</p>
        </div>
        <span className="rounded border border-ink-600 px-2 py-1 text-[10px] uppercase tracking-wide text-zinc-500">
          Not collected
        </span>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
        Vote counts are not collected for PoE 2 guides, so none are shown. If feedback is added
        later it stays feedback, not a ranking, and never changes catalogue order or ratings.
      </p>
    </section>
  );
}

/** Build-specific PoE 2 filters are not published; the general beta builder is separate. */
export function Poe2Filter() {
  const options = [
    'Campaign · Soft · TBD',
    'Early mapping · Strict · TBD',
    'Endgame · Strict · TBD',
    'Bossing · Uber · TBD',
  ];
  return (
    <section id="filter" aria-labelledby="filter-title" className="scroll-mt-[15rem] lg:scroll-mt-24">
      <h2 id="filter-title" className="text-lg font-semibold tracking-tight text-white">
        Filter
      </h2>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
        Build-specific PoE 2 filters are not available yet. These options are placeholders and
        do not generate or download a filter.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {options.map((label) => (
          <div key={label} className="rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs text-zinc-400">
            {label}
            <span className="mt-0.5 block text-[10px] text-zinc-600">Unavailable · placeholder</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The changelog is expandable even when empty, matching the PoE 1 control. */
export function Poe2Changelog({
  changelog = [],
}: {
  changelog?: NonNullable<Poe2Presentation['changelog']>;
}) {
  return (
    <div className="scroll-mt-[15rem] lg:scroll-mt-24">
      <BuildChangelog changelog={changelog as unknown as BuildChangelogEntry[]} />
      {changelog.length === 0 && (
        <p className="mt-1 text-[10px] text-zinc-600">
          No changelog entries are recorded for this PoE 2 guide yet.
        </p>
      )}
    </div>
  );
}

function cardModel(build: Poe2BuildArtifact, draft = false) {
  const skills = build.skills.map((skill) => skill.name).join(' · ');
  return {
    classLine: `${build.class}${build.ascendancy ? ` / ${build.ascendancy}` : ''}`,
    name: build.name,
    href: `./build.html?game=poe2#build=${encodeURIComponent(build.id)}`,
    subtitle: skills,
    summary: build.presentation?.summary ?? skills,
    chips: presentationChips(build),
    chipsLabel: 'Build tags',
    metrics: poe2PhaseMetrics(build).map((metric) => ({
      label: metric.label.toLowerCase(),
      value: `${formatDps(metric.dps)} Hit DPS`,
      compactValue: `${formatDps(metric.dps)} DPS`,
    })),
    badge: draft ? (
      <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-amber-200">
        Draft
      </span>
    ) : undefined,
    draft,
    testId: 'poe2-guide-card',
  };
}

export function Poe2GuideCard({ build, draft = false }: { build: Poe2BuildArtifact; draft?: boolean }) {
  return <CatalogueCard model={cardModel(build, draft)} />;
}

/** The list layout, mirroring the PoE 1 catalogue row. */
export function Poe2GuideRow({ build, draft = false }: { build: Poe2BuildArtifact; draft?: boolean }) {
  return (
    <CatalogueRow
      model={{ ...cardModel(build, draft), testId: 'poe2-guide-row' }}
    />
  );
}

/**
 * Verified catalogue body. A verification rejection is an explicit error, not
 * the successful "no guides" empty state; validated builds still render.
 */
export function Poe2Catalogue({
  builds,
  loading,
  error,
  draftBuild,
  view = 'cards',
}: {
  builds: readonly Poe2BuildArtifact[];
  loading: boolean;
  error: readonly string[];
  draftBuild?: Poe2BuildArtifact;
  view?: Poe2CatalogueView;
}) {
  if (loading) {
    return (
      <p role="status" className="mt-8 text-sm text-zinc-400">
        Loading verified guides…
      </p>
    );
  }
  return (
    <>
      {error.length > 0 && (
        <section role="alert" className="mt-8 rounded-xl border border-rose-700/50 bg-rose-900/10 p-4">
          <h2 className="text-sm font-semibold text-rose-200">
            The verified PoE 2 catalogue could not be fully validated.
          </h2>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-rose-200/90">
            {error.map((reason, index) => (
              <li key={`${index}-${reason}`}>{reason}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-rose-200/70">
            No guide is shown until its evidence validates. Drafts and rejected entries are not
            published here.
          </p>
        </section>
      )}
      {builds.length > 0 && view === 'cards' && (
        <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {builds.map((build) => (
            <li key={build.id}>
              <Poe2GuideCard build={build} />
            </li>
          ))}
        </ul>
      )}
      {builds.length > 0 && view === 'list' && (
        <ul className="mt-8 flex flex-col gap-2">
          {builds.map((build) => (
            <li key={build.id}>
              <Poe2GuideRow build={build} />
            </li>
          ))}
        </ul>
      )}
      {(import.meta.env.DEV || __BUILD_ENV__ === 'development') && draftBuild && (
        <section aria-label="Additional build" className="mt-8">
          <ul className={`mt-3 ${view === 'list' ? 'flex flex-col gap-2' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}`}>
            <li>
              {view === 'list'
                ? <Poe2GuideRow build={draftBuild} draft />
                : <Poe2GuideCard build={draftBuild} draft />}
            </li>
          </ul>
        </section>
      )}
    </>
  );
}

/**
 * Catalogue controls for the data a verified PoE 2 guide actually records.
 * Ordering, layout, class and authored playstyle tags mirror PoE 1; tier and
 * newest ordering stay unavailable because no medal or verification date is
 * recorded for PoE 2.
 */
export function Poe2CatalogueControls({
  builds,
  draftBuild,
  state,
  onChange,
  visibleCount,
}: {
  builds: readonly Poe2BuildArtifact[];
  draftBuild?: Poe2BuildArtifact;
  state: Poe2CatalogueState;
  onChange: (next: Poe2CatalogueState) => void;
  visibleCount: number;
}) {
  const filterableBuilds = draftBuild ? [...builds, draftBuild] : builds;
  const classes = filterableBuilds.length > 0
    ? poe2CatalogueClasses(filterableBuilds)
    : [...POE2_SUPPORTED_CLASSES];
  const tags = poe2CatalogueTags(filterableBuilds);
  const toggle = (facet: 'classes' | 'tags', value: string) => {
    const values = state[facet];
    onChange({
      ...state,
      [facet]: values.includes(value)
        ? values.filter((entry) => entry !== value)
        : [...values, value],
    });
  };
  return (
    <section aria-label="Catalogue controls" className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] uppercase tracking-[0.16em] text-zinc-600">Order</span>
          {/* Hit DPS is the only recorded ordering, so it is a fixed label rather
              than a button that would only re-select the current sort. */}
          <span
            title="Order by the highest measured Hit DPS across this guide's validated checkpoints."
            className="rounded border border-ink-600 bg-ink-900/60 px-2 py-1 text-[11px] text-zinc-300"
          >
            Hit DPS
          </span>
          <button
            type="button"
            aria-label={`Change direction; now: ${poe2CatalogueDirectionLabel(state.direction)}`}
            title={poe2CatalogueDirectionLabel(state.direction)}
            onClick={() => onChange({
              ...state,
              direction: state.direction === 'desc' ? 'asc' : 'desc',
            })}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors ${TOGGLE_OFF}`}
          >
            <DirectionIcon direction={state.direction} />
            <span className="hidden sm:inline">
              {poe2CatalogueDirectionLabel(state.direction)}
            </span>
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-zinc-600" data-testid="poe2-catalogue-count">
            {visibleCount}/{filterableBuilds.length} shown
          </span>
          <div className="flex overflow-hidden rounded border border-ink-600" role="group" aria-label="Layout">
            {(['cards', 'list'] as const).map((view) => (
              <button
                key={view}
                type="button"
                title={view === 'cards' ? 'Card view' : 'List view'}
                aria-label={view === 'cards' ? 'Card view' : 'List view'}
                aria-pressed={state.view === view}
                onClick={() => onChange({ ...state, view })}
                className={`inline-flex items-center p-1.5 transition-colors ${
                  state.view === view
                    ? 'bg-gold-400/15 text-gold-200'
                    : 'text-zinc-500 hover:bg-ink-800/70 hover:text-zinc-200'
                }`}
              >
                <ViewIcon view={view} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_POE2_CATALOGUE_STATE, classes: [], tags: [] })}
            disabled={isDefaultPoe2CatalogueState(state)}
            className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:border-ink-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-ink-600 disabled:hover:text-zinc-400"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-2 border-t border-ink-700/80 pt-3">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline">
          <span className="w-12 shrink-0 text-[10px] uppercase tracking-[0.16em] text-zinc-600">Class</span>
          <div className="flex flex-wrap gap-1.5">
            {classes.map((name) => (
              <button
                key={name}
                type="button"
                disabled={filterableBuilds.length === 0}
                aria-pressed={state.classes.includes(name)}
                onClick={() => toggle('classes', name)}
                className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                  state.classes.includes(name) ? TOGGLE_ON : TOGGLE_OFF
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline">
          <span className="w-12 shrink-0 text-[10px] uppercase tracking-[0.16em] text-zinc-600">Tags</span>
          {tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={state.tags.includes(name)}
                  onClick={() => toggle('tags', name)}
                  className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                    state.tags.includes(name) ? TOGGLE_ON : TOGGLE_OFF
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-zinc-600">
              Unavailable — no authored playstyle tags are recorded for PoE 2 guides.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

const SECTION_IDS = [
  'introduction',
  'guide',
  'tree',
  'gear',
  'gems',
  'ascendancy',
  'pob',
  'filter',
  'changelog',
] as const;

const CONTENTS: { anchor: (typeof SECTION_IDS)[number]; label: string; nested?: boolean }[] = [
  { anchor: 'introduction', label: 'Introduction' },
  { anchor: 'guide', label: 'Guide' },
  { anchor: 'tree', label: 'Passive Tree', nested: true },
  { anchor: 'gear', label: 'Gear', nested: true },
  { anchor: 'gems', label: 'Gems', nested: true },
  { anchor: 'ascendancy', label: 'Ascendancy', nested: true },
  { anchor: 'pob', label: 'Path of Building' },
  { anchor: 'filter', label: 'Filter' },
  { anchor: 'changelog', label: 'Changelog' },
];

export function BuildGuide({
  build,
  anchorId,
  requestedStepId,
  onSelectStep,
}: {
  build: Poe2BuildArtifact;
  anchorId?: string | null;
  requestedStepId?: string | null;
  onSelectStep?: (id: string) => void;
}) {
  const steps = [...build.progression].sort((a, b) => a.order - b.order);
  const checkpointsById = new Map(
    build.evidence.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]),
  );
  const [localStepId, setLocalStepId] = useState<string>();
  const selectedStep = steps.find((step) => step.id === (localStepId ?? requestedStepId)) ??
    steps[0];
  const selectedStageId = selectedStep?.id ?? '';
  const selectedCheckpoint = selectedStep ? checkpointsById.get(selectedStep.id) : undefined;
  const roots = poe2GuideRoots(build);
  const shortLabels = new Map(roots.flatMap((root) =>
    root.steps.map((step) => [step.id, step.label] as const)));
  const selectedIndex = steps.findIndex((step) => step.id === selectedStep?.id);
  const previousCheckpoint = selectedIndex > 0
    ? checkpointsById.get(steps[selectedIndex - 1]!.id)
    : undefined;
  const incomingTransition = selectedStep
    ? build.transitions?.find((transition) => transition.to === selectedStep.id)
    : undefined;
  const selectStep = onSelectStep ?? setLocalStepId;
  const comparableCheckpoints = build.evidence.checkpoints.filter(
    (checkpoint) => checkpoint.allocatedNodeIds?.length,
  );
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState(() => ({
    first: comparableCheckpoints[0]?.id ?? '',
    second: comparableCheckpoints[1]?.id ?? comparableCheckpoints[0]?.id ?? '',
  }));
  const [activeSection, setActiveSection] = useState<string>(SECTION_IDS[0]);
  const guideContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      let current: string = SECTION_IDS[0];
      for (const id of SECTION_IDS) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 120) current = id;
      }
      setActiveSection((previous) => (previous === current ? previous : current));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const target = guideContentRef.current;
    let observer: ResizeObserver | undefined;
    if (target && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onScroll);
      observer.observe(target);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      observer?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [build.id, selectedStageId]);

  const mainSkill = build.skills[0]?.name;

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-col lg:grid lg:grid-cols-[1fr_13rem] lg:gap-8">
          <div ref={guideContentRef} className="order-last flex min-w-0 flex-col gap-10 lg:order-none">
            <header>
              <figure
                className="relative mb-4 overflow-hidden rounded-xl border border-gold-400/40 bg-ink-900/50"
                aria-label="Cover art placeholder"
              >
                <div className="flex h-48 w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(212,168,79,0.12),transparent_65%)] sm:h-64">
                  <div className="text-center">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Cover art placeholder
                    </p>
                    <p className="mt-1 text-sm text-zinc-400">
                      {build.class}{build.ascendancy ? ` / ${build.ascendancy}` : ''}
                    </p>
                  </div>
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink-950/80 via-ink-950/20 to-transparent" />
                <figcaption className="absolute bottom-3 left-4 text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                  {mainSkill ? `${mainSkill} · ` : ''}artwork not available for PoE 2
                </figcaption>
              </figure>
              <PageHeading
                eyebrow={`${build.class}${build.ascendancy ? ` / ${build.ascendancy}` : ''}`}
                title={build.name}
              />
              <Poe2BuildChips build={build} />
              <Poe2StageDamageSummary build={build} />
              {build.evidence.status === 'draft' ? (
                <p role="status" className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
                  Draft · local review only · not in the verified catalogue
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-zinc-500">
                  Measurements describe the shown configurations; they are not performance targets or gameplay ratings.
                </p>
              )}
            </header>

            <Poe2Introduction build={build} stepId={selectedStageId} />
            <Poe2Feedback />

            <section id="guide" aria-labelledby="guide-title" className="flex scroll-mt-[15rem] lg:scroll-mt-24 flex-col gap-6">
              <div>
                <h2 id="guide-title" className="text-lg font-semibold tracking-tight text-white">Guide</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                  Pick a phase, then a step. The tree, gear, gems and measurements below follow that choice.
                </p>
              </div>
              <nav aria-label="Guide steps">
                <StepPicker roots={roots} step={selectedStageId} onSelect={selectStep} />
              </nav>
              {selectedStep ? (
                <Poe2StagePanel
                  step={selectedStep}
                  presentationStep={build.presentation?.steps?.[selectedStep.id]}
                  transition={incomingTransition}
                  progression={steps}
                  checkpoint={selectedCheckpoint}
                  previousNodes={previousCheckpoint?.allocatedNodeIds}
                  ascendancy={build.ascendancy}
                  ascendancyOrder={build.presentation?.ascendancyOrder}
                  ascendancyAllocation={(build as unknown as Record<string, unknown>)
                    .ascendancyAllocation}
                  requirements={build.requirements}
                  comparing={comparing}
                  anchorId={anchorId}
                  stageLabels={shortLabels}
                  onToggleComparison={comparableCheckpoints.length > 1 ? () => setComparing((active) => !active) : undefined}
                  comparison={{
                    checkpoints: comparableCheckpoints,
                    firstId: comparison.first,
                    secondId: comparison.second,
                    onChange: setComparison,
                  }}
                />
              ) : (
                <p className="text-sm text-zinc-500">This guide has no authored progression steps yet.</p>
              )}
            </section>

            <Poe2Filter />
            <Poe2Changelog changelog={build.presentation?.changelog} />
            {import.meta.env.DEV && import.meta.env.VITE_POE2_DIAGNOSTICS === '1' && selectedStep && (
              <Poe2PobCodeDiagnostics step={selectedStep} checkpoint={selectedCheckpoint} build={build} />
            )}

          </div>

          <aside className="sticky top-52 z-20 order-first mb-6 max-h-60 overflow-y-auto bg-ink-950/95 lg:top-36 lg:order-none lg:mb-0 lg:max-h-[calc(100dvh-26rem)]">
            <nav
              aria-label="Contents"
              className="mt-2 text-xs text-zinc-500"
            >
              <div className="mb-5">
                <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                  Your step
                </p>
                <StepPicker roots={roots} step={selectedStageId} onSelect={selectStep} variant="menu" />
              </div>
              <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                Contents
              </p>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 lg:flex-col lg:gap-y-2">
                {CONTENTS.map(({ anchor, label, nested }) => {
                  const active = activeSection === anchor;
                  return (
                    <li key={anchor} className={nested ? 'lg:pl-3' : ''}>
                      <a
                        href={guideAnchorHash(build.id, anchor, selectedStageId)}
                        aria-current={active ? 'location' : undefined}
                        onClick={(event) => scrollToSection(event, anchor)}
                        className={
                          active
                            ? 'text-white underline-offset-2'
                            : 'underline-offset-2 hover:text-zinc-300 hover:underline'
                        }
                      >
                        {label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        </div>
    </main>
  );
}

export default function Poe2GuidesPage() {
  const [route, setRoute] = useState(() => parsePoe2GuideHash(window.location.hash));
  const [catalogue, setCatalogue] = useState(emptyCatalogue);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState<string[]>([]);
  const [localDraftBuild, setLocalDraftBuild] = useState<Poe2BuildArtifact>();
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [catalogueControls, setCatalogueControls] = useState<Poe2CatalogueState>(() => ({
    ...DEFAULT_POE2_CATALOGUE_STATE,
    classes: [],
    tags: [],
  }));
  const builds = catalogue.builds;
  const selected = builds.find((build) => build.id === route.buildId) ??
    (route.buildId === localDraftBuildId ? localDraftBuild : undefined);
  const isLocalDraftRoute = Boolean(localDraftBuildId) && route.buildId === localDraftBuildId;
  const filterableBuilds = localDraftBuild ? [...builds, localDraftBuild] : builds;
  const availableClasses = poe2CatalogueClasses(filterableBuilds);
  const availableTags = poe2CatalogueTags(filterableBuilds);
  const effectiveControls: Poe2CatalogueState = {
    ...catalogueControls,
    classes: catalogueControls.classes.filter((name) => availableClasses.includes(name)),
    tags: catalogueControls.tags.filter((name) => availableTags.includes(name)),
  };
  const visibleBuilds = sortPoe2Builds(
    filterPoe2Builds(builds, effectiveControls),
    effectiveControls.direction,
  );
  const visibleDraftBuild = localDraftBuild &&
    filterPoe2Builds([localDraftBuild], effectiveControls).length > 0
    ? localDraftBuild
    : undefined;
  useEffect(() => {
    document.title = selected ? buildGuideTitle(selected.name) : 'Builds · ExileFoundry';
  }, [selected]);
  useEffect(() => {
    if (!import.meta.env.DEV && __BUILD_ENV__ !== 'development') {
      setLocalDraftBuild(undefined);
      setDraftLoading(false);
      return;
    }
    let active = true;
    setDraftError('');
    setDraftLoading(true);
    void Promise.all([
      import('../../poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json'),
      import('../../poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json'),
      import('../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json'),
      import('../../poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json?raw'),
      import('../../poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json?raw'),
      import('../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json?raw'),
    ]).then(async ([seed, report, input, rawSeed, rawReport, rawInput]) => {
      const result = await validateDraftGuideEvidence(
        seed.default, report.default, input.default,
        rawSeed.default, rawReport.default, rawInput.default, buildIndex.patchHash,
      );
      if (!active) return;
      setDraftLoading(false);
      if (result.ok) setLocalDraftBuild(result.build);
      else setDraftError(result.reason);
    }).catch(() => {
      if (!active) return;
      setDraftLoading(false);
      setDraftError('Draft evidence could not be loaded. The draft guide is hidden.');
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    void selectVerifiedPoe2Builds(buildIndex as unknown as Poe2BuildIndex, files)
      .then((result) => {
        if (!active) return;
        setCatalogue(result);
        setCatalogueError(result.rejected);
        setCatalogueLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCatalogue(emptyCatalogue);
        setCatalogueError(['The verified PoE 2 catalogue could not be loaded.']);
        setCatalogueLoading(false);
      });
    const update = () => setRoute(parsePoe2GuideHash(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => {
      active = false;
      window.removeEventListener('hashchange', update);
    };
  }, []);
  useEffect(() => {
    if (selected && route.anchorId) {
      const target = document.getElementById(route.anchorId) ??
        (/^(step|checkpoint)-/.test(route.anchorId) ? document.getElementById('guide') : null);
      if (!selected.progression.length || !['tree', 'gear', 'gems', 'pob'].includes(route.anchorId)) {
        (target ?? document.getElementById('guide'))?.scrollIntoView?.({ behavior: 'smooth' });
      }
    }
  }, [selected, route.anchorId]);

  return (
    <>
      <SiteHeader active="poe2builds" game="poe2" />
      {selected ? (
        <BuildGuide
          key={selected.id}
          build={selected}
          anchorId={route.anchorId}
          requestedStepId={route.stepId ?? route.anchorId?.match(/^(?:step|checkpoint)-(.+)$/)?.[1]}
          onSelectStep={(stepId) => {
            window.history.replaceState(null, '', guideAnchorHash(selected.id, '', stepId));
            setRoute({ buildId: selected.id, anchorId: null, stepId });
          }}
        />
      ) : (
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <header>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Builds</h1>
                <p className="mt-2 max-w-xl text-sm text-zinc-400">
                  Verified builds measured with PoB2 {buildIndex.pobVersion} for PoE 2 {POE2_PRODUCTION_VERSION}.
                  {' '}Each guide brings its progression, skills and gear together, with measurements tied to each saved PoB2 configuration.
                </p>
              </div>
              {!catalogueLoading && (
                <span className="shrink-0 rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-500">
                  {builds.length} {builds.length === 1 ? 'verified build' : 'verified builds'}
                </span>
              )}
            </div>
          </header>

          {!catalogueLoading && route.buildId && !selected && !isLocalDraftRoute && (
            <p role="alert" className="mt-5 rounded border border-rose-700/50 p-3 text-sm text-rose-200">
              “{route.buildId}” is not in the verified PoE 2 catalogue. Drafts and failed builds
              are not published here.
            </p>
          )}
          {isLocalDraftRoute && draftLoading && (
            <p role="status" className="mt-5 rounded border border-ink-700 p-3 text-sm text-zinc-400">
              Loading draft evidence…
            </p>
          )}
          {draftError && isLocalDraftRoute && (
            <p role="alert" className="mt-5 rounded border border-rose-700/50 p-3 text-sm text-rose-200">
              {draftError}
            </p>
          )}
          <Poe2CatalogueControls
            builds={builds}
            draftBuild={localDraftBuild}
            state={effectiveControls}
            onChange={setCatalogueControls}
            visibleCount={visibleBuilds.length + (visibleDraftBuild ? 1 : 0)}
          />
          <Poe2Catalogue
            builds={visibleBuilds}
            view={effectiveControls.view}
            loading={catalogueLoading}
            error={catalogueError}
            draftBuild={visibleDraftBuild}
          />
        </main>
      )}
      <SiteFooter />
    </>
  );
}
