import { useEffect, useState } from 'react';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import { BUILDS, publishedBuilds } from '../compiled-data/builds.ts';
import { POE2_GUIDES, type Poe2Guide } from '../compiled-data/poe2-guides.ts';
import { POE2_CURRENT_LEAGUE } from '../compiled-data/poe2-league.ts';
import { isPoe1Deprecated } from '../core/builds/deprecation.ts';
import { medalFor } from '../core/builds/ratings.ts';
import type { GameId } from '../core/games/types.ts';
import { findMyBuildHref } from './site-header-navigation.ts';
import { guideChips, titleCase } from './poe2/guide-chips.ts';
import MedalBadge from './MedalBadge.tsx';
import { CatalogueCard, CatalogueRow, type CatalogueCardModel } from './build/CatalogueCard.tsx';
import CataloguePage from './catalogue/CataloguePage.tsx';
import { DirectionIcon, ViewIcon } from './build/CatalogueIcons.tsx';
import { TOGGLE_OFF, TOGGLE_ON } from './build/catalogue-styles.ts';
import { presentableMedal, RATING_METHODOLOGY_URL } from './rating-view.ts';
import {
  CATALOGUE_SORTS,
  DEFAULT_CATALOGUE_STATE,
  catalogueOptions,
  directionLabel,
  filterBuilds,
  isOutdatedGuide,
  keepKnown,
  latestCatalogueSeason,
  readCatalogueState,
  saveCatalogueState,
  sortBuilds,
  type CatalogueEntry,
  type CatalogueLeague,
  type CatalogueSort,
  type CatalogueState,
} from './builds-catalogue.ts';

const SORT_LABEL: Record<CatalogueSort, string> = {
  tier: 'Tier grade',
  created: 'Created',
  newest: 'Last updated',
};

const SORT_TITLE: Record<CatalogueSort, string> = {
  tier: 'Order by the editorial medal, S+ at the top.',
  created: 'Order by when each guide was first published.',
  newest: 'Order by when each guide was last updated.',
};

/** One catalogue entry, normalized from either game's data source. */
interface CatalogueItem extends CatalogueEntry {
  /** Display form, e.g. Elementalist or Oracle. */
  ascendancy: string;
  mainSkill: string;
  summary: string;
  href: string;
  image?: string;
  thumbnail?: string;
  outdated?: boolean;
  deprecated?: boolean;
}

/** Shared catalogue copy; only the entries differ between games. */
const CATALOGUE_DESCRIPTION =
  'Browse builds by class, playstyle or tags. Each guide brings its progression, skills and gear together, with strengths and trade-offs up front.';
const EMPTY_CATALOGUE = 'No published builds yet.';

function cardModel(item: CatalogueItem): CatalogueCardModel {
  return {
    classLine: `${item.class} / ${item.ascendancy}`,
    name: item.name,
    href: item.href,
    subtitle: item.mainSkill,
    summary: item.summary,
    // The current league is the baseline, not a card detail. Only a guide that
    // did not reach it is called out.
    chips: item.chips?.filter((chip) => chip.kind !== 'season'),
    outdated: item.outdated && !item.deprecated,
    deprecated: item.deprecated,
    image: item.image,
    thumbnail: item.thumbnail,
    badge: item.deprecated ? undefined : item.medal ? (
      <MedalBadge medal={item.medal} small />
    ) : (
      <span aria-hidden="true" className="block h-7 w-7" />
    ),
  };
}

function itemLeague(item: CatalogueItem, current?: CatalogueLeague): CatalogueItem {
  return { ...item, outdated: isOutdatedGuide(item, current) };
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
    medal: isPoe1Deprecated(build.id) ? undefined : presentableMedal(build, build.medal),
    deprecated: isPoe1Deprecated(build.id),
    verifiedAt: build.verifiedAt,
    createdAt: build.createdAt,
    updatedAt: build.updatedAt,
    seasonId: build.season?.id,
    seasonName: build.season?.name,
    image: `./builds/${build.id}.webp`,
    thumbnail: `./builds/thumbs/${build.id}.webp`,
  };
}

/** PoE 2's authored guides. */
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
    createdAt: guide.changelog?.[0]?.date,
    updatedAt: guide.updatedAt,
    seasonId: guide.season,
    seasonName: guide.season ? titleCase(guide.season) : undefined,
    image: `./builds/${guide.id}.webp`,
    thumbnail: `./builds/thumbs/${guide.id}.webp`,
  };
}

function poe1Source(): CatalogueItem[] {
  // A build that has not passed every checkpoint is not in the catalogue (R10);
  // its own page still shows the named failures.
  return publishedBuilds().map(poe1Item);
}

function poe2Source(): CatalogueItem[] {
  return POE2_GUIDES.map(poe2Item);
}

function currentLeague(
  game: GameId,
  entries: readonly CatalogueItem[],
): CatalogueLeague | undefined {
  if (game === 'poe2') return POE2_CURRENT_LEAGUE ?? latestCatalogueSeason(entries);
  return latestCatalogueSeason(entries);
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
      <span className="w-12 shrink-0 text-[10px] uppercase tracking-[0.16em] text-zinc-400">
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
              className={`inline-flex min-h-6 items-center rounded-full border px-2.5 text-[11px] transition-colors ${active ? TOGGLE_ON : TOGGLE_OFF}`}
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
  const [showDeprecated, setShowDeprecated] = useState(false);
  const active = game === 'poe2' ? poe2Source() : poe1Source();
  const archived = game === 'poe1' ? BUILDS.filter((entry) => isPoe1Deprecated(entry.id)).map(poe1Item) : [];
  const entries = showDeprecated ? [...active, ...archived] : active;
  const league = currentLeague(game, active);
  const catalogue = entries.map((entry) => itemLeague(entry, league));

  const [controls, setControls] = useState<CatalogueState>(readCatalogueState);
  useEffect(() => {
    saveCatalogueState(controls);
  }, [controls]);

  const options = catalogueOptions(catalogue);
  const classes = keepKnown(controls.classes, options.classes);
  const tags = keepKnown(controls.tags, options.tags);
  const effective: CatalogueState = { ...controls, classes, tags };
  const visible = sortBuilds(
    filterBuilds(catalogue, effective),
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
    setShowDeprecated(false);
  };

  const clearFilters = () => {
    setControls((current) => ({ ...current, classes: [], tags: [] }));
  };

  const controlsNode = entries.length > 0 || archived.length > 0 ? (
    <section
      aria-label="Catalogue controls"
      className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-3"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] uppercase tracking-[0.16em] text-zinc-400">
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
          <span className="text-[10px] text-zinc-400">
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
                    : 'text-zinc-400 hover:bg-ink-800/70 hover:text-zinc-200'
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
              !showDeprecated &&
              controls.classes.length === 0 &&
              controls.tags.length === 0 &&
              controls.view === DEFAULT_CATALOGUE_STATE.view &&
              controls.sort === DEFAULT_CATALOGUE_STATE.sort &&
              controls.direction === DEFAULT_CATALOGUE_STATE.direction
            }
            className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:border-ink-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-ink-600"
          >
            Reset
          </button>
        </div>
      </div>

      {archived.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-700/80 pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={showDeprecated}
              onChange={(event) => setShowDeprecated(event.target.checked)}
              className="accent-amber-400"
            />
            Show deprecated builds ({archived.length})
          </label>
          {showDeprecated && (
            <span className="text-[11px] text-amber-300">Archived guides are not current recommendations.</span>
          )}
        </div>
      )}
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
      <p className="mt-8 text-sm text-zinc-400">{EMPTY_CATALOGUE}</p>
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
      description={CATALOGUE_DESCRIPTION}
      countLabel={`${entries.length} ${entries.length === 1 ? 'build' : 'builds'}`}
      note={
        <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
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
      }
      controls={
        <>
          {active.length > 0 && (
            <section
              aria-labelledby="find-my-build-title"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-400/25 bg-gold-400/5 px-4 py-3"
            >
              <div>
                <h2 id="find-my-build-title" className="text-sm font-semibold text-white">
                  Not sure what to play?
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Answer two quick questions and get one build to start with.
                </p>
              </div>
              <a
                href={findMyBuildHref(game)}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-gold-400/40 px-3 text-sm font-medium text-gold-200 hover:bg-gold-400/10"
              >
                Find my build <span aria-hidden="true">→</span>
              </a>
            </section>
          )}
          {controlsNode}
        </>
      }
      allEntries={active.map((entry) => cardModel(itemLeague(entry, league)))}
      entries={visible.map(cardModel)}
      empty={emptyNode}
      view={controls.view}
    />
  );
}
