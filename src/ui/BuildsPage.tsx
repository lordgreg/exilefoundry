import { useEffect, useState } from 'react';
import type {
  BuildIndexEntry,
  BuildStepSummary,
} from '../core/builds/types.ts';
import { BUILDS, BUILD_VERSION } from '../meta/builds.ts';
import { APP_VERSION } from '../version.ts';
import SiteHeader from './SiteHeader.tsx';
import SiteFooter from './SiteFooter.tsx';
import MedalBadge from './MedalBadge.tsx';
import { CatalogueCard, CatalogueRow, type CatalogueCardModel } from './build/CatalogueCard.tsx';
import { DirectionIcon, ViewIcon } from './build/CatalogueIcons.tsx';
import { TOGGLE_OFF, TOGGLE_ON } from './build/catalogueStyles.ts';
import { PageHeading } from './PageHeading.tsx';
import { presentableMedal, RATING_METHODOLOGY_URL } from './ratingView.ts';
import {
  CATALOGUE_SORTS,
  DEFAULT_CATALOGUE_STATE,
  catalogueOptions,
  catalogueStep,
  directionLabel,
  filterBuilds,
  keepKnown,
  readCatalogueState,
  saveCatalogueState,
  sortBuilds,
  type CatalogueSort,
  type CatalogueState,
} from './buildsCatalogue.ts';
import Poe2GuidesPage from './poe2/Poe2GuidesPage.tsx';
import { pageGame } from './siteHeaderNavigation.ts';

const SORT_LABEL: Record<CatalogueSort, string> = {
  tier: 'Tier grade',
  dps: 'Red map DPS',
  newest: 'Newest',
};

const SORT_TITLE: Record<CatalogueSort, string> = {
  tier: 'Order by the editorial medal, S+ at the top.',
  dps: 'Order by the damage measured at the red-map checkpoint.',
  newest: 'Order by the last Path of Building verification, most recent first.',
};

function dps(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

function titleCase(slug: string): string {
  return slug
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function step(entry: BuildIndexEntry, id: string): BuildStepSummary | undefined {
  return catalogueStep(entry, id);
}

function cardModel(build: BuildIndexEntry): CatalogueCardModel {
  const red = step(build, 'maps-red');
  const pinnacle = step(build, 'pinnacle');
  const medal = presentableMedal(build, build.medal);
  return {
    classLine: `${build.class} / ${titleCase(build.ascendancyId)}`,
    name: build.name,
    href: `./build.html#build=${build.id}`,
    subtitle: build.mainSkill,
    summary: build.summary,
    chips: build.chips,
    image: `./builds/${build.id}.webp`,
    badge: medal ? <MedalBadge medal={medal} small /> : <span aria-hidden="true" className="block h-7 w-7" />,
    metrics: [
      {
        label: 'red maps',
        value: red ? `${dps(red.dps)} DPS` : 'not measured',
        compactValue: red ? dps(red.dps) : '—',
      },
      {
        label: 'pinnacle',
        value: pinnacle ? `${dps(pinnacle.dps)} DPS` : 'not measured',
        compactValue: pinnacle ? dps(pinnacle.dps) : '—',
      },
    ],
  };
}

export function BuildCard({ build }: { build: BuildIndexEntry }) {
  return <CatalogueCard model={cardModel(build)} />;
}

export function BuildRow({ build }: { build: BuildIndexEntry }) {
  return <CatalogueRow model={cardModel(build)} />;
}

function FilterRow({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline">
      <span className="w-12 shrink-0 text-[10px] uppercase tracking-[0.16em] text-zinc-600">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option)}
              className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${active ? TOGGLE_ON : TOGGLE_OFF}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Poe1BuildsPage() {
  // A build that has not passed every checkpoint is not in the catalogue (R10);
  // its own page still shows the named failures.
  const published = BUILDS.filter((build) => build.status === 'verified');
  const stale = BUILDS.filter((build) => build.status === 'stale');
  const hidden = BUILDS.length - published.length;

  const [controls, setControls] = useState<CatalogueState>(readCatalogueState);
  useEffect(() => {
    saveCatalogueState(controls);
  }, [controls]);

  const options = catalogueOptions(published);
  const classes = keepKnown(controls.classes, options.classes);
  const tags = keepKnown(controls.tags, options.tags);
  const effective: CatalogueState = { ...controls, classes, tags };
  const visible = sortBuilds(
    filterBuilds(published, effective),
    effective.sort,
    effective.direction,
  );
  const toggle = (facet: 'classes' | 'tags', value: string) => {
    setControls((current) => {
      const values = keepKnown(current[facet], options[facet === 'classes' ? 'classes' : 'tags']);
      return {
        ...current,
        [facet]: values.includes(value)
          ? values.filter((entry) => entry !== value)
          : [...values, value],
      };
    });
  };

  const reset = () => {
    setControls({ ...DEFAULT_CATALOGUE_STATE, classes: [], tags: [] });
  };

  const clearFilters = () => {
    setControls((current) => ({ ...current, classes: [], tags: [] }));
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader active="builds" />
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <PageHeading
              title="Builds"
              description="Browse verified builds by class, playstyle or tags. Each guide brings its progression, skills and gear together, with strengths and trade-offs up front."
            />
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
              The optional endgame medal summarizes editorial ratings; campaign leveling does
              not affect it.{' '}
              <a
                href={RATING_METHODOLOGY_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline"
              >
                Rating methodology
              </a>
              .
            </p>
          </div>
          <span className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-500">
            {published.length} builds
          </span>
        </div>
      </header>

      {hidden > 0 && (
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
          {stale.length > 0
            ? `${stale.length} build${stale.length === 1 ? '' : 's'} ${
                stale.length === 1 ? 'is' : 'are'
              } stale or waiting for a PoB patch and ${stale.length === 1 ? 'is' : 'are'} delisted.`
            : `${hidden} build${hidden === 1 ? '' : 's'} failed verification and ${
                hidden === 1 ? 'is' : 'are'
              } not listed.`}{' '}
          The build&apos;s own page still explains why.
        </p>
      )}

      {published.length > 0 && (
        <section
          aria-label="Catalogue controls"
          className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-3"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] uppercase tracking-[0.16em] text-zinc-600">
                Order
              </span>
              {CATALOGUE_SORTS.map((sort) => (
                <button
                  key={sort}
                  type="button"
                  title={SORT_TITLE[sort]}
                  aria-pressed={controls.sort === sort}
                  onClick={() => setControls((current) => ({ ...current, sort }))}
                  className={`rounded border px-2 py-1 text-[11px] transition-colors ${
                    controls.sort === sort ? TOGGLE_ON : TOGGLE_OFF
                  }`}
                >
                  {SORT_LABEL[sort]}
                </button>
              ))}
              <button
                type="button"
                title={directionLabel(controls.sort, controls.direction)}
                aria-label={`Change direction; now: ${directionLabel(controls.sort, controls.direction)}`}
                onClick={() =>
                  setControls((current) => ({
                    ...current,
                    direction: current.direction === 'desc' ? 'asc' : 'desc',
                  }))
                }
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors ${TOGGLE_OFF}`}
              >
                <DirectionIcon direction={controls.direction} />
                <span className="hidden sm:inline">
                  {directionLabel(controls.sort, controls.direction)}
                </span>
              </button>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="text-[10px] text-zinc-600">
                {visible.length}/{published.length} shown
              </span>
              <div className="flex overflow-hidden rounded border border-ink-600" role="group" aria-label="Layout">
                {(['cards', 'list'] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    title={view === 'cards' ? 'Card view' : 'List view'}
                    aria-label={view === 'cards' ? 'Card view' : 'List view'}
                    aria-pressed={controls.view === view}
                    onClick={() => setControls((current) => ({ ...current, view }))}
                    className={`inline-flex items-center p-1.5 transition-colors ${
                      controls.view === view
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
                onClick={reset}
                disabled={
                  controls.classes.length === 0 &&
                  controls.tags.length === 0 &&
                  controls.view === DEFAULT_CATALOGUE_STATE.view &&
                  controls.sort === DEFAULT_CATALOGUE_STATE.sort &&
                  controls.direction === DEFAULT_CATALOGUE_STATE.direction
                }
                className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:border-ink-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-ink-600 disabled:hover:text-zinc-400"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-2 border-t border-ink-700/80 pt-3">
            <FilterRow
              label="Class"
              options={options.classes}
              selected={classes}
              onToggle={(value) => toggle('classes', value)}
            />
            <FilterRow
              label="Tags"
              options={options.tags}
              selected={tags}
              onToggle={(value) => toggle('tags', value)}
            />
          </div>
        </section>
      )}

      {published.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-400">
          No build has passed verification yet. Run <code>npm run builds:verify</code>.
        </p>
      ) : visible.length === 0 ? (
        <div className="mt-8 rounded-xl border border-ink-700 bg-ink-900/30 px-4 py-6 text-center">
          <p className="text-sm text-zinc-400">
            No published build matches that class and tag combination.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 rounded border border-gold-400/60 bg-gold-400/10 px-3 py-1.5 text-xs text-gold-200 hover:border-gold-300"
          >
            Clear filters
          </button>
        </div>
      ) : controls.view === 'cards' ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((build) => (
            <BuildCard key={build.id} build={build} />
          ))}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2">
          {visible.map((build) => (
            <BuildRow key={build.id} build={build} />
          ))}
        </div>
      )}

      <p className="mt-10 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-600">
        builds {BUILD_VERSION} · app {APP_VERSION} · presets and build data are
        committed, so a link keeps meaning the same thing.
      </p>
      </div>
      <SiteFooter />
    </div>
  );
}

export default function BuildsPage() {
  return pageGame(window.location.search) === 'poe2'
    ? <Poe2GuidesPage />
    : <Poe1BuildsPage />;
}
