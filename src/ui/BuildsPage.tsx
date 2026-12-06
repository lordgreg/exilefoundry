import { useEffect, useState } from 'react';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import { BUILDS, BUILD_VERSION } from '../compiled-data/builds.ts';
import { POE2_GUIDES, type Poe2Guide } from '../compiled-data/poe2Guides.ts';
import { medalFor } from '../core/builds/ratings.ts';
import type { GameId } from '../core/games/types.ts';
import { guideChips } from './poe2/guideChips.ts';
import { APP_VERSION } from '../version.ts';
import MedalBadge from './MedalBadge.tsx';
import { CatalogueCard, CatalogueRow, type CatalogueCardModel } from './build/CatalogueCard.tsx';
import CataloguePage from './catalogue/CataloguePage.tsx';
import { DirectionIcon, ViewIcon } from './build/CatalogueIcons.tsx';
import { TOGGLE_OFF, TOGGLE_ON } from './build/catalogueStyles.ts';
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
  type CatalogueEntry,
  type CatalogueSort,
  type CatalogueState,
} from './buildsCatalogue.ts';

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

/** One catalogue entry, normalized from either game's data source. */
interface CatalogueItem extends CatalogueEntry {
  /** Display form, e.g. Elementalist or Oracle. */
  ascendancy: string;
  mainSkill: string;
  summary: string;
  href: string;
  image?: string;
}

/** Everything `builds.html` needs; only the source and its copy differ. */
interface CatalogueSource {
  entries: CatalogueItem[];
  description: string;
  hidden: number;
  stale: number;
  unmeasured: boolean;
  empty: string;
  footer: string;
}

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

function cardModel(item: CatalogueItem): CatalogueCardModel {
  const red = catalogueStep(item, 'maps-red');
  const pinnacle = catalogueStep(item, 'pinnacle');
  return {
    classLine: `${item.class} / ${item.ascendancy}`,
    name: item.name,
    href: item.href,
    subtitle: item.mainSkill,
    summary: item.summary,
    chips: item.chips,
    image: item.image,
    badge: item.medal ? (
      <MedalBadge medal={item.medal} small />
    ) : (
      <span aria-hidden="true" className="block h-7 w-7" />
    ),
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
  return <CatalogueCard model={cardModel(poe1Item(build))} />;
}

export function BuildRow({ build }: { build: BuildIndexEntry }) {
  return <CatalogueRow model={cardModel(poe1Item(build))} />;
}

/** PoE 1's compiled, verified index. */
function poe1Item(build: BuildIndexEntry): CatalogueItem {
  return {
    id: build.id,
    name: build.name,
    class: build.class,
    ascendancy: titleCase(build.ascendancyId),
    mainSkill: build.mainSkill,
    summary: build.summary,
    href: `./build.html#build=${build.id}`,
    chips: build.chips,
    medal: presentableMedal(build, build.medal),
    measuredSteps: build.measuredSteps,
    verifiedAt: build.verifiedAt,
    image: `./builds/${build.id}.webp`,
  };
}

/** PoE 2's authored guides; no measurements or PoB verification yet. */
function poe2Item(guide: Poe2Guide): CatalogueItem {
  return {
    id: guide.id,
    name: guide.name,
    class: guide.className,
    ascendancy: guide.ascendancy,
    mainSkill: guide.mainSkill,
    summary: guide.summary,
    href: `./build.html?game=poe2#build=${encodeURIComponent(guide.id)}`,
    chips: guideChips(guide),
    medal: guide.ratings ? medalFor(guide.ratings) : undefined,
  };
}

function poe1Source(): CatalogueSource {
  // A build that has not passed every checkpoint is not in the catalogue (R10);
  // its own page still shows the named failures.
  const published = BUILDS.filter((build) => build.status === 'verified');
  const stale = BUILDS.filter((build) => build.status === 'stale');
  return {
    entries: published.map(poe1Item),
    description:
      'Browse verified builds by class, playstyle or tags. Each guide brings its progression, skills and gear together, with strengths and trade-offs up front.',
    hidden: BUILDS.length - published.length,
    stale: stale.length,
    unmeasured: false,
    empty: 'No build has passed verification yet. Run `npm run builds:verify`.',
    footer: `builds ${BUILD_VERSION} · app ${APP_VERSION} · presets and build data are committed, so a link keeps meaning the same thing.`,
  };
}

function poe2Source(): CatalogueSource {
  return {
    entries: POE2_GUIDES.map(poe2Item),
    description:
      'Path of Exile 2 build guides. The guide is unmeasured until the pinned PoE 2 verifier is restored.',
    hidden: 0,
    stale: 0,
    unmeasured: true,
    empty: 'No Path of Exile 2 guide is authored yet.',
    footer: `app ${APP_VERSION} · PoE 2 guides stay unmeasured until the pinned verifier is restored.`,
  };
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

export default function BuildsPage({ game = 'poe1' }: { game?: GameId }) {
  const source = game === 'poe2' ? poe2Source() : poe1Source();
  const entries = source.entries;

  const [controls, setControls] = useState<CatalogueState>(readCatalogueState);
  useEffect(() => {
    saveCatalogueState(controls);
  }, [controls]);

  const options = catalogueOptions(entries);
  const classes = keepKnown(controls.classes, options.classes);
  const tags = keepKnown(controls.tags, options.tags);
  const effective: CatalogueState = { ...controls, classes, tags };
  const visible = sortBuilds(
    filterBuilds(entries, effective),
    effective.sort,
    effective.direction,
  );
  const toggle = (facet: 'classes' | 'tags', value: string) => {
    setControls((current) => {
      const values = keepKnown(current[facet], options[facet]);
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

  const controlsNode = entries.length > 0 ? (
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
            {visible.length}/{entries.length} shown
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
  ) : undefined;

  const emptyNode =
    entries.length === 0 ? (
      <p className="mt-8 text-sm text-zinc-400">{source.empty}</p>
    ) : (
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
    );

  return (
    <CataloguePage
      game={game}
      title="Builds"
      description={source.description}
      countLabel={`${entries.length} builds`}
      note={
        <>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
            The optional medal summarizes the tankiness and cost ratings, not a performance
            gate.{' '}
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
          {source.hidden > 0 && (
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
              {source.stale > 0
                ? `${source.stale} build${source.stale === 1 ? '' : 's'} ${
                    source.stale === 1 ? 'is' : 'are'
                  } stale or waiting for a PoB patch and ${source.stale === 1 ? 'is' : 'are'} delisted.`
                : `${source.hidden} build${source.hidden === 1 ? '' : 's'} failed verification and ${
                    source.hidden === 1 ? 'is' : 'are'
                  } not listed.`}{' '}
              The build&apos;s own page still explains why.
            </p>
          )}
          {source.unmeasured && (
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
              These PoE 2 guides are unmeasured and are not verified builds yet.
            </p>
          )}
        </>
      }
      controls={controlsNode}
      entries={visible.map(cardModel)}
      empty={emptyNode}
      view={controls.view}
      footer={
        <p className="mt-10 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-600">
          {source.footer}
        </p>
      }
    />
  );
}
