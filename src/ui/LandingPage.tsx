import type { CSSProperties } from 'react';
import { RELEASES } from '../content/changelog.ts';
import { DISCORD_URL, REPO_URL, SITE_NAME, SITE_TAGLINE } from '../core/site.ts';
import { DiscordIcon, GitHubIcon } from './BrandIcons.tsx';
import SkipLink from './SkipLink.tsx';
import { buildsPageHref } from './site-header-navigation.ts';

const GAMES = [
  {
    id: 'poe1',
    number: 'I',
    name: 'Path of Exile 1',
    tag: 'The original',
    description:
      'League-start to pinnacle bosses, from budget gear to endgame upgrades, with PoB codes and step-by-step tree routes.',
    chips: ['Campaign', 'Maps', 'Endgame'],
    image: '/builds/lightning-arrow-deadeye.webp',
  },
  {
    id: 'poe2',
    number: 'II',
    name: 'Path of Exile 2',
    tag: 'The sequel',
    description:
      'Guides built from PoE 2 data and its own patch facts. No PoE 1 numbers, no borrowed assumptions, no fallback rules.',
    chips: ['Act 1–6', 'Maps', 'Filters'],
    image: '/builds/grim-pillars-spell-totem-oracle.webp',
  },
] as const;

const EMBERS = [
  { x: '8%', size: '3px', duration: '14s', delay: '0s' },
  { x: '16%', size: '2px', duration: '18s', delay: '3s' },
  { x: '27%', size: '4px', duration: '16s', delay: '7s' },
  { x: '38%', size: '2px', duration: '20s', delay: '1.5s' },
  { x: '51%', size: '3px', duration: '15s', delay: '9s' },
  { x: '63%', size: '2px', duration: '19s', delay: '5s' },
  { x: '74%', size: '3px', duration: '17s', delay: '11s' },
  { x: '84%', size: '2px', duration: '21s', delay: '2.5s' },
  { x: '92%', size: '4px', duration: '16s', delay: '12s' },
  { x: '45%', size: '2px', duration: '22s', delay: '14s' },
  { x: '69%', size: '2px', duration: '18s', delay: '8s' },
  { x: '21%', size: '3px', duration: '20s', delay: '16s' },
] as const;

function ArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h9M8.5 3.5 13 8l-4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const RELEASE_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * A release older than a month is no longer "new". The header still links to
 * the changelog, so the card can disappear without losing that entry point.
 */
const RELEASE_CARD_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether the newest release still deserves the "What's new" label. */
export function showReleaseCard(
  date: string | undefined,
  now = Date.now(),
): boolean {
  if (!date) return false;
  const released = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(released) && now - released <= RELEASE_CARD_MAX_AGE_MS;
}

/**
 * The newest release, as one card under the two game gates. It reads the same
 * compiled data as `changelog.html`, so a release needs no second write-up.
 */
function ReleaseCard() {
  const latest = RELEASES[0];
  if (!latest || !showReleaseCard(latest.date)) return null;
  return (
    <section className="news-card" aria-labelledby="news-card-title">
      <div className="news-card-body">
        <p className="news-card-eyebrow">
          <span className="news-dot" aria-hidden="true" />
          <span className="news-card-label">What&apos;s new</span>
          <span aria-hidden="true">·</span>
          <span className="news-card-version">v{latest.version}</span>
          <time dateTime={latest.date}>
            {RELEASE_DATE.format(new Date(`${latest.date}T00:00:00Z`))}
          </time>
        </p>
        <h2 id="news-card-title" className="news-card-title">
          {latest.title}
        </h2>
      </div>
      <a className="news-card-all" href="./changelog.html">
        All releases
        <ArrowIcon />
      </a>
    </section>
  );
}

function StepsIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 13.5 13 3.5M13 3.5H6M13 3.5v7"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <path
        d="m3 8.5 3.2 3.2L13 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
      <path
        d="M8 1.8 13 4v3.7c0 3-2 5.6-5 6.5-3-.9-5-3.5-5-6.5V4l5-2.2Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The root entry page. It is deliberately a game chooser first: the two gates
 * are the only build entries, and the header carries no duplicated catalogue
 * links. The catalogue itself stays at `builds.html?game=poe1` or
 * `builds.html?game=poe2`.
 */
export default function LandingPage() {
  return (
    <div className="landing-page">
      <SkipLink />

      <div className="embers" aria-hidden="true">
        {EMBERS.map((ember) => (
          <span
            key={ember.x}
            style={
              {
                '--x': ember.x,
                '--s': ember.size,
                '--d': ember.duration,
                '--delay': ember.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <header className="topbar">
        <a className="brand" href="/" aria-label={`${SITE_NAME} home`}>
          <img
            src="/brand/exilefoundry-icon-512.webp"
            alt=""
            width={38}
            height={38}
            aria-hidden="true"
          />
          <span>{SITE_NAME}</span>
        </a>
        <nav className="topnav" aria-label="Primary">
          <a href="/docs/">Docs</a>
          <a href="/changelog.html">Changelog</a>
          <a
            className="icon-link github"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`${SITE_NAME} on GitHub (opens in a new tab)`}
            title="GitHub"
          >
            <GitHubIcon />
          </a>
          <a
            className="icon-link discord"
            href={DISCORD_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`${SITE_NAME} community on Discord (opens in a new tab)`}
            title="Community Discord"
          >
            <DiscordIcon />
          </a>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="hero">
        <img
          className="watermark"
          src="/brand/exilefoundry-icon-512.webp"
          alt=""
          width={430}
          height={430}
          aria-hidden="true"
        />

        <p className="eyebrow">Path of Exile 1 &amp; 2 · Build guides</p>
        <h1>
          Exile<em>Foundry</em>
        </h1>
        <p className="tagline">{SITE_TAGLINE}</p>
        <p className="lede">
          Pick the game you play. Every guide is authored, checked against its
          own patch data, and paired with a loot filter built for the character
          you actually level.
        </p>

        <div className="gates">
          {GAMES.map((game) => (
            <a
              key={game.id}
              className={`gate gate-${game.id}`}
              href={buildsPageHref(game.id)}
              data-game={game.id}
            >
              <img
                className="gate-art"
                src={game.image}
                alt=""
                loading="lazy"
                width={1400}
                height={788}
              />
              <span className="gate-num" aria-hidden="true">
                {game.number}
              </span>
              <div className="gate-body">
                <span className="gate-tag">{game.tag}</span>
                <h2>{game.name}</h2>
                <p>{game.description}</p>
                <span className="gate-footer">
                  <span className="gate-chips">
                    {game.chips.map((chip) => (
                      <span key={chip}>{chip}</span>
                    ))}
                  </span>
                  <span className="gate-cta">
                    Browse builds
                    <ArrowIcon />
                  </span>
                </span>
              </div>
            </a>
          ))}
        </div>

        <ReleaseCard />

        <ul className="proof">
          <li>
            <span className="mark" aria-hidden="true">
              <StepsIcon />
            </span>
            <span>
              <strong>Authored steps</strong>
              <small>
                Written by hand, triggered at the level they belong to.
              </small>
            </span>
          </li>
          <li>
            <span className="mark" aria-hidden="true">
              <CheckIcon />
            </span>
            <span>
              <strong>Data-checked</strong>
              <small>
                Base types, quest rewards and patch facts verified offline.
              </small>
            </span>
          </li>
          <li>
            <span className="mark" aria-hidden="true">
              <ShieldIcon />
            </span>
            <span>
              <strong>Matching filters</strong>
              <small>
                A loot filter generated for the build, not a generic preset.
              </small>
            </span>
          </li>
        </ul>
      </main>

      <footer className="site-footer">
        <span>
          {SITE_NAME} isn&apos;t affiliated with or endorsed by Grinding Gear
          Games.
        </span>
        <span>
          Base item data from RePoE; economy data, when shown, from{' '}
          <a
            href="https://poe.ninja/"
            target="_blank"
            rel="noreferrer noopener"
          >
            poe.ninja
          </a>
          .
        </span>
      </footer>
    </div>
  );
}
