import { REPO_URL, SITE_NAME, SITE_TAGLINE } from '../core/site.ts';
import { BUILD_VERSION } from '../compiled-data/builds.ts';
import { APP_VERSION } from '../version.ts';

/**
 * Footer links use root-relative paths because the site is served from its own
 * origin (SITE_ORIGIN), the same way the header links to `/docs/`.
 */
const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/filter.html', label: 'Filter' },
  { href: '/docs/', label: 'Docs' },
  { href: '/changelog.html', label: 'Changelog' },
  { href: '/docs/validation.html', label: 'Validation' },
  { href: '/docs/community.html', label: 'Community' },
] as const;

const LINK_CLASS =
  'inline-flex min-h-6 items-center rounded text-zinc-400 underline decoration-zinc-600 underline-offset-2 transition-colors hover:text-zinc-200 hover:decoration-zinc-300 focus-visible:ring-2 focus-visible:ring-gold-400/70 focus-visible:outline-none';

/**
 * One footer for every page: identity, the links a reader needs once they have
 * scrolled past the content, and the legal and data attribution that has to
 * stay visible. Mount it once per page, outside the page's content column.
 */
export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-ink-700 bg-ink-950/40 text-xs leading-relaxed">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <a
              href="/"
              className="rounded font-semibold tracking-tight text-white underline-offset-4 hover:text-gold-300 hover:underline focus-visible:ring-2 focus-visible:ring-gold-400/70 focus-visible:outline-none"
            >
              {SITE_NAME}
            </a>
            <p className="mt-1 text-zinc-400">{SITE_TAGLINE}</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
            {LINKS.map(({ href, label }) => (
              <a key={href} href={href} className={LINK_CLASS}>
                {label}
              </a>
            ))}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={`${SITE_NAME} on GitHub (opens in a new tab)`}
              className={LINK_CLASS}
            >
              GitHub
            </a>
          </nav>
        </div>
        <div className="space-y-1 text-zinc-400">
          <p>
            {SITE_NAME} isn&apos;t affiliated with or endorsed by Grinding Gear
            Games.
          </p>
          <p>
            Base item data from RePoE; economy data, when shown, from{' '}
            <a
              href="https://poe.ninja/"
              target="_blank"
              rel="noreferrer noopener"
              className={LINK_CLASS}
            >
              poe.ninja
            </a>
            .
          </p>
          <p>
            <a
              href="/docs/licence.html"
              className="rounded text-zinc-400 underline underline-offset-2 hover:text-zinc-200 focus-visible:ring-2 focus-visible:ring-gold-400/70 focus-visible:outline-none"
            >
              MIT licence
            </a>
          </p>
          <p className="pt-1 text-zinc-400">
            builds {BUILD_VERSION} · app {APP_VERSION}
          </p>
        </div>
      </div>
    </footer>
  );
}
