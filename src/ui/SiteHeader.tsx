import type { GameId } from '../core/games/types.ts';
import { DISCORD_URL, REPO_URL, SITE_NAME } from '../core/site.ts';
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

          <nav
            aria-label="Game selection"
            className="ml-auto flex flex-wrap items-center gap-1 rounded-lg border border-ink-700 bg-ink-900/70 p-1 text-xs"
          >
            {(['poe1', 'poe2'] as const).map((id) => {
              const selected = game === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  data-game={id}
                  onClick={() => selectGame(id)}
                  className={
                    selected
                      ? 'rounded-md bg-gold-400/15 px-3 py-2 font-medium text-gold-200'
                      : 'rounded-md px-3 py-2 text-zinc-400 transition-colors hover:bg-ink-800 hover:text-white'
                  }
                >
                  {id === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2'}
                </button>
              );
            })}
          </nav>
        </div>

        <nav
          aria-label="Site"
          className="mt-3 flex w-full flex-wrap items-center gap-1 border-t border-ink-800/80 pt-2 text-xs"
        >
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
