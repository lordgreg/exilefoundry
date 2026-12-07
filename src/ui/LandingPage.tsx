import { SITE_NAME, SITE_TAGLINE } from '../core/site.ts';
import SiteFooter from './SiteFooter.tsx';
import SkipLink from './SkipLink.tsx';
import { buildsPageHref } from './siteHeaderNavigation.ts';

const GAMES = [
  {
    id: 'poe1',
    name: 'Path of Exile 1',
    href: buildsPageHref('poe1'),
    description: 'Authored builds with technical validation at every step.',
  },
  {
    id: 'poe2',
    name: 'Path of Exile 2',
    href: buildsPageHref('poe2'),
    description: 'Authored Path of Exile 2 guides in the shared catalogue.',
  },
] as const;

/**
 * The game chooser at `/`. It replaces the old PoE 1 catalogue landing page so
 * that neither game is presented as the default; the catalogue itself stays at
 * `builds.html?game=poe1` or `builds.html?game=poe2`.
 */
export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 sm:px-8"
      >
        <img
          src="/brand/exilefoundry-icon-512.webp"
          alt=""
          width={96}
          height={96}
          aria-hidden="true"
          className="size-24 shrink-0 rounded-xl"
        />
        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          {SITE_NAME}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">{SITE_TAGLINE}</p>
        <p className="mt-6 max-w-md text-center text-sm leading-relaxed text-zinc-400">
          Choose a game to browse its build guides.
        </p>

        <nav
          aria-label="Choose a game"
          className="mt-8 grid w-full gap-4 sm:grid-cols-2"
        >
          {GAMES.map((game) => (
            <a
              key={game.id}
              href={game.href}
              data-game={game.id}
              className="group rounded-xl border border-ink-700 bg-ink-900/50 p-5 transition-colors hover:border-gold-400/60 hover:bg-ink-800/60 focus-visible:ring-2 focus-visible:ring-gold-400/70 focus-visible:outline-none"
            >
              <span className="block text-2xl font-semibold tracking-tight text-white transition-colors group-hover:text-gold-200">
                {game.name}
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-zinc-400">
                {game.description}
              </span>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-gold-300">
                Browse builds
                <span aria-hidden="true">→</span>
              </span>
            </a>
          ))}
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
