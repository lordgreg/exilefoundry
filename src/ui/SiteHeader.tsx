import { useState } from 'react';
import type { GameId } from '../core/games/types.ts';
import { DISCORD_URL, REPO_URL, SITE_NAME, STORAGE_PREFIX } from '../core/site.ts';
import { APP_VERSION } from '../version.ts';
import { DiscordIcon, GitHubIcon } from './BrandIcons.tsx';
import {
  filterToolHref,
  gameSelectionDestination,
  sharedNavHref,
  type FilterTool,
  type SitePage,
} from './site-header-navigation.ts';
import SiteSearch from './SiteSearch.tsx';

export type { SitePage } from './site-header-navigation.ts';

// The loot simulator and the behaviour audit are tools for the filter, not
// sibling destinations, so they live one level below it instead of in the top
// nav. They stay visible from the builder itself, which is where a reader
// needs them.
const FILTER_TOOLS: { id: FilterTool; label: string }[] = [
  { id: 'filter', label: 'Builder' },
  { id: 'demo', label: 'Loot simulator' },
  { id: 'tests', label: 'Behaviour audit' },
];

// Temporary, non-production design review. Removing this block and the layout
// picker after the owner chooses a design leaves the existing routing intact.
const SELECTOR_LAYOUTS = [
  { id: 'segmented', label: '1 · Segmented' },
  { id: 'roman', label: '2 · Roman I/II' },
  { id: 'logos', label: '3 · Game logos' },
  { id: 'dropdown', label: '4 · Dropdown' },
  { id: 'navigation', label: '5 · Navigation tabs' },
] as const;
type SelectorLayout = (typeof SELECTOR_LAYOUTS)[number]['id'];

const LAYOUT_KEY = `${STORAGE_PREFIX}ui.game-selector-layout`;
const REVIEW_ENABLED = import.meta.env.DEV ||
  (typeof __BUILD_ENV__ === 'string' && (
    __BUILD_ENV__ === 'development' || __BUILD_ENV__ === 'preview'
  ));

function readSelectorLayout(): SelectorLayout {
  if (REVIEW_ENABLED) {
    try {
      const stored = localStorage.getItem(LAYOUT_KEY);
      return SELECTOR_LAYOUTS.find(({ id }) => id === stored)?.id ?? 'segmented';
    } catch {
      // Storage may be disabled (or unavailable during server rendering).
    }
  }
  return 'segmented';
}

const GAMES = [
  { id: 'poe1', name: 'Path of Exile 1', short: 'PoE 1', roman: 'I' },
  { id: 'poe2', name: 'Path of Exile 2', short: 'PoE 2', roman: 'II' },
] as const;

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400';

function GameLogo({ id, short, selected }: {
  id: GameId;
  short: string;
  selected: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false);
  return unavailable ? <span className="font-medium">{short}</span> : (
    <img
      src={`/assets/game-logos/${id}.png`}
      alt=""
      width={96}
      height={44}
      className={`h-11 w-24 object-contain transition-opacity ${selected ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'}`}
      onError={() => setUnavailable(true)}
    />
  );
}

function GameSelector({
  layout,
  game,
  selectGame,
}: {
  layout: SelectorLayout;
  game: GameId;
  selectGame: (game: GameId) => void;
}) {
  if (layout === 'dropdown') {
    return (
      <label className="relative inline-flex max-w-full items-center">
        <select
          aria-label="Game selection"
          value={game}
          onChange={(event) => selectGame(event.currentTarget.value as GameId)}
          className={`min-h-10 appearance-none rounded-md border border-gold-400/40 bg-ink-900 py-2 pr-9 pl-3 text-xs font-medium text-gold-300 ${FOCUS}`}
        >
          {GAMES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-3 size-3.5 text-gold-300" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m3 6 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </label>
    );
  }

  const integrated = layout === 'navigation';
  const container = layout === 'segmented'
    ? 'gap-1 rounded-lg border border-ink-700 bg-ink-900/70 p-1'
    : layout === 'roman'
      ? 'gap-1'
      : layout === 'logos'
        ? 'gap-1.5'
        : 'mr-1 gap-1 border-r border-ink-700 pr-2 sm:mr-2 sm:pr-3';
  const Group = integrated ? 'div' : 'nav';
  return (
    <Group
      role={integrated ? 'group' : undefined}
      aria-label="Game selection"
      className={`flex shrink-0 items-center text-xs ${container}`}
    >
      {layout === 'roman' && (
        <span className="mr-1 text-[10px] uppercase tracking-wider text-zinc-400">PoE</span>
      )}
      {GAMES.map(({ id, name, short, roman }) => {
        const selected = game === id;
        const muted = 'text-zinc-400 hover:bg-ink-800 hover:text-zinc-100';
        const className = layout === 'segmented'
          ? selected
            ? 'rounded-md bg-gold-400/15 px-3 py-2 font-medium text-gold-200'
            : `rounded-md px-3 py-2 ${muted}`
          : layout === 'roman'
            ? `min-h-10 min-w-10 rounded border font-serif text-lg font-bold ${selected ? 'border-gold-400 bg-gold-400/15 text-gold-300' : `border-ink-600 bg-ink-900 ${muted}`}`
            : layout === 'logos'
              ? `group flex min-h-11 items-center justify-center rounded-md border px-1.5 ${selected ? 'border-gold-400/70 bg-gold-400/10 text-gold-300' : `border-ink-700 bg-ink-900 ${muted}`}`
              : `min-h-9 whitespace-nowrap border-b-2 px-2 py-1.5 font-medium ${selected ? 'border-gold-400 text-gold-300' : `border-transparent ${muted}`}`;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={selected}
            data-game={id}
            aria-label={name}
            title={name}
            onClick={() => selectGame(id)}
            className={`cursor-pointer transition-colors ${FOCUS} ${className}`}
          >
            {layout === 'roman' ? roman : layout === 'logos' ? (
              <GameLogo id={id} short={short} selected={selected} />
            ) : integrated ? (
              <>
                <span className="hidden sm:inline">{name}</span>
                <span className="sm:hidden">{short}</span>
              </>
            ) : name}
          </button>
        );
      })}
    </Group>
  );
}

/**
 * One header for every page. It carries the product name, the page nav and the
 * shared search, so the filter builder and the build guide read as one site
 * instead of two applications that happen to share a palette.
 */
export default function SiteHeader({
  active,
  game = 'poe1',
  onGameChange,
}: {
  active: SitePage;
  game?: GameId;
  onGameChange?: (game: GameId) => void;
}) {
  const [layout, setLayout] = useState(readSelectorLayout);
  const changeLayout = (value: string) => {
    const next = SELECTOR_LAYOUTS.find(({ id }) => id === value)?.id;
    if (!next) return;
    setLayout(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      // Still allow the current page to preview a design.
    }
  };
  const showTools = active === 'filter' || active === 'demo' || active === 'tests';
  const selectGame = (nextGame: GameId) => {
    if (nextGame === game) return;
    if (onGameChange) {
      onGameChange(nextGame);
      return;
    }
    window.location.assign(
      gameSelectionDestination(nextGame, active),
    );
  };
  const buildsHref = sharedNavHref('builds', game);
  return (
    <header className="sticky top-0 z-40 border-b border-ink-700/80 bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 py-3 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <a
            href="./"
            className="group flex items-center gap-3"
            aria-label={`${SITE_NAME} home`}
          >
            <img
              src="/brand/exilefoundry-icon-512.webp"
              alt=""
              width={48}
              height={48}
              aria-hidden="true"
              className="size-12 shrink-0 rounded-md"
            />
            <span className="text-xl font-semibold tracking-tight text-white transition-colors group-hover:text-gold-200">
              {SITE_NAME}
            </span>
          </a>

          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {REVIEW_ENABLED && (
              <label className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                <span>Selector design</span>
                <select
                  aria-label="Game selector design"
                  value={layout}
                  onChange={(event) => changeLayout(event.currentTarget.value)}
                  className={`min-h-9 max-w-36 rounded-md border border-ink-600 bg-ink-900 px-2 text-xs text-zinc-200 ${FOCUS}`}
                >
                  {SELECTOR_LAYOUTS.map(({ id, label }) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </label>
            )}
            {layout !== 'navigation' && (
              <GameSelector layout={layout} game={game} selectGame={selectGame} />
            )}
          </div>
        </div>

        <nav
          aria-label="Site"
          className="mt-3 flex w-full flex-wrap items-center gap-1 border-t border-ink-800/80 pt-2 text-xs"
        >
          {layout === 'navigation' && (
            <GameSelector layout={layout} game={game} selectGame={selectGame} />
          )}
          <a
            href={buildsHref}
            aria-current={
              active === 'builds' || active === 'build' ? 'page' : undefined
            }
            className={
              active === 'builds' || active === 'build'
                ? 'rounded-md border border-gold-400/40 bg-gold-400/10 px-2.5 py-1.5 font-medium text-gold-200'
                : 'rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200'
            }
          >
            Builds
          </a>
          <a
            href={sharedNavHref('filter', game)}
            aria-current={
              active === 'filter' || active === 'demo' || active === 'tests'
                ? 'page'
                : undefined
            }
            className={
              active === 'filter' || active === 'demo' || active === 'tests'
                ? 'rounded-md border border-gold-400/40 bg-gold-400/10 px-2.5 py-1.5 font-medium text-gold-200'
                : 'rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200'
            }
          >
            Filter
          </a>
          <a
            href="/docs/"
            className="rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200"
          >
            Docs
          </a>
          <span className="flex-1" aria-hidden="true" />
          <SiteSearch game={game} />
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`${SITE_NAME} on GitHub`}
            title={`${SITE_NAME} on GitHub`}
            className="rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200"
          >
            <GitHubIcon className="size-4" />
          </a>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`${SITE_NAME} community on Discord`}
            title={`${SITE_NAME} community on Discord`}
            className="rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200"
          >
            <DiscordIcon className="size-4" />
          </a>
          <a
            href="./changelog.html"
            aria-current={active === 'changelog' ? 'page' : undefined}
            aria-label="Changelog"
            className={
              active === 'changelog'
                ? 'flex items-center rounded-md border border-gold-400/40 bg-gold-400/10 px-2.5 py-1.5 font-medium text-gold-200'
                : 'flex items-center rounded-md px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200'
            }
          >
            <kbd className="rounded border border-ink-700 bg-ink-900 px-1 py-0.5 text-[9px] text-zinc-400">
              v{APP_VERSION}
            </kbd>
          </a>
        </nav>
      </div>

      {showTools && (
        <div className="border-t border-ink-800/80">
          <nav
            aria-label="Filter tools"
            className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-1 px-5 py-1.5 text-[11px] sm:px-8"
          >
            <span className="mr-2 text-[9px] uppercase tracking-[0.18em] text-zinc-400">
              Filter tools
            </span>
            {FILTER_TOOLS.map((tool) => {
              const href = filterToolHref(tool.id, game);
              if (!href) return null;
              const current = tool.id === active;
              return (
                <a
                  key={tool.id}
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={
                    current
                      ? 'inline-flex min-h-6 items-center rounded px-2 font-medium text-gold-200'
                      : 'inline-flex min-h-6 items-center rounded px-2 text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200'
                  }
                >
                  {tool.label}
                </a>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
