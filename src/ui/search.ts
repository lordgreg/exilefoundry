import type { BuildIndexEntry } from '../core/builds/types.ts';
import type { GameId } from '../core/games/types.ts';
import type { Poe2Guide } from '../compiled-data/poe2-guides.ts';
import { getAscendancy } from '../compiled-data/ascendancies.ts';
import { guideChips, titleCase } from './poe2/guide-chips.ts';
import { buildGuidePath } from '../core/build-urls.ts';
import { buildsPageHref, filterToolHref, pobPageHref, tierListPageHref } from './site-header-navigation.ts';

export interface SearchPage {
  id: string;
  title: string;
  description: string;
  href: string;
  keywords: string[];
}

interface SearchPageDefinition {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  href: (game: GameId) => string;
}

/**
 * One page list for both games. Hrefs come from the shared navigation helpers
 * so the search cannot point at a route the header does not use.
 */
const SEARCH_PAGE_DEFINITIONS: SearchPageDefinition[] = [
  {
    id: 'builds',
    title: 'Build catalogue',
    description: 'Every published build',
    keywords: ['builds', 'catalogue', 'home', 'guides'],
    href: buildsPageHref,
  },
  {
    id: 'tier-list',
    title: 'Build tier list',
    description: 'League start, endgame and SSF rankings',
    keywords: ['tier list', 'tierlist', 'ranking', 'league start', 'endgame', 'ssf', 'bosskiller'],
    href: tierListPageHref,
  },
  {
    id: 'pob',
    title: 'PoB character sheet',
    description: 'Import a Path of Building code',
    keywords: ['pob', 'path of building', 'character sheet', 'import', 'loadout', 'steps'],
    href: pobPageHref,
  },
  {
    id: 'filter',
    title: 'Filter builder',
    description: 'Generate a loot filter',
    keywords: ['filter', 'loot', 'builder'],
    href: (game) => filterToolHref('filter', game),
  },
  {
    id: 'changelog',
    title: 'Changelog',
    description: 'Release notes and commits',
    keywords: ['changelog', 'releases', 'notes', 'commits'],
    href: () => '/changelog.html',
  },
  {
    id: 'demo',
    title: 'Loot simulator',
    description: 'Test a filter on sample drops',
    keywords: ['demo', 'loot', 'simulator', 'test'],
    href: (game) => filterToolHref('demo', game),
  },
  {
    id: 'tests',
    title: 'Behaviour audit',
    description: 'Every build against the drop catalogue',
    keywords: ['audit', 'tests', 'behaviour', 'report'],
    href: (game) => filterToolHref('tests', game),
  },
];

export function searchPages(game: GameId): SearchPage[] {
  return SEARCH_PAGE_DEFINITIONS.map(({ id, title, description, keywords, href }) => ({
    id,
    title,
    description,
    href: href(game),
    keywords,
  }));
}

/**
 * One searchable build, normalized from either game's data source. Ranked
 * fields are optional so the ranking stays a plain max over what exists.
 */
export interface SearchEntry {
  id: string;
  name: string;
  subtitle: string;
  href: string;
  mainSkill?: string;
  ascendancy?: string;
  className?: string;
  family?: string;
  season?: string;
  chips?: string[];
  summary?: string;
}

function ascendancyName(build: BuildIndexEntry): string {
  try {
    return getAscendancy(build.ascendancyId).name;
  } catch {
    return build.ascendancyId.replaceAll('-', ' ');
  }
}

export function poe1SearchEntry(build: BuildIndexEntry): SearchEntry {
  const ascendancy = ascendancyName(build);
  return {
    id: build.id,
    name: build.name,
    subtitle: `${build.class} / ${ascendancy} · ${build.mainSkill}`,
    href: buildGuidePath('poe1', build.id),
    mainSkill: build.mainSkill,
    ascendancy,
    className: build.class,
    family: build.family,
    season: build.season?.name,
    chips: (build.chips ?? [])
      .filter((chip) => chip.kind !== 'season')
      .map((chip) => chip.label),
    summary: build.summary,
  };
}

export function poe2SearchEntry(guide: Poe2Guide): SearchEntry {
  return {
    id: guide.id,
    name: guide.name,
    subtitle: `${guide.className} / ${guide.ascendancy} · ${guide.mainSkill}`,
    href: buildGuidePath('poe2', guide.id),
    mainSkill: guide.mainSkill,
    ascendancy: guide.ascendancy,
    className: guide.className,
    family: guide.family ? titleCase(guide.family) : undefined,
    season: guide.season ? titleCase(guide.season) : undefined,
    chips: guideChips(guide)
      .filter((chip) => chip.kind !== 'season')
      .map((chip) => chip.label),
    summary: guide.summary,
  };
}

export interface SearchResult {
  kind: 'build' | 'page';
  id: string;
  title: string;
  subtitle: string;
  href: string;
  score: number;
  chips?: string[];
}

function scoreText(query: string, text: string | undefined): number {
  if (!text) return 0;
  const value = text.toLowerCase();
  if (value === query) return 1000;
  if (value.startsWith(query)) return 800;
  if (value.includes(query)) return 500;
  return 0;
}

function scoreEntry(query: string, entry: SearchEntry): number {
  const chips = entry.chips ?? [];
  return Math.max(
    scoreText(query, entry.name),
    scoreText(query, entry.mainSkill) * 0.95,
    scoreText(query, entry.ascendancy) * 0.9,
    scoreText(query, entry.className) * 0.85,
    scoreText(query, entry.family) * 0.7,
    scoreText(query, entry.season) * 0.65,
    ...chips.map((chip) => scoreText(query, chip) * 0.8),
    scoreText(query, entry.summary) * 0.35,
  );
}

function scorePage(query: string, page: SearchPage): number {
  return Math.max(
    scoreText(query, page.title),
    ...page.keywords.map((keyword) => scoreText(query, keyword) * 0.9),
    scoreText(query, page.description) * 0.5,
  );
}

/**
 * Ranked, offline search over the selected game's catalogue and the site's
 * pages. Exact titles win, then skills/ascendancies, then tags and summary text.
 */
export function searchSite(
  rawQuery: string,
  entries: SearchEntry[],
  pages: SearchPage[] = searchPages('poe1'),
): SearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return pages.map((page) => ({
      kind: 'page' as const,
      id: page.id,
      title: page.title,
      subtitle: page.description,
      href: page.href,
      score: 0,
    }));
  }

  const entryResults: SearchResult[] = entries
    .map((entry) => ({
      kind: 'build' as const,
      id: entry.id,
      title: entry.name,
      subtitle: entry.subtitle,
      href: entry.href,
      score: scoreEntry(query, entry),
      chips: entry.chips,
    }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, 8);

  const pageResults: SearchResult[] = pages
    .map((page) => ({
      kind: 'page' as const,
      id: page.id,
      title: page.title,
      subtitle: page.description,
      href: page.href,
      score: scorePage(query, page),
    }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, 5);

  return [...entryResults, ...pageResults];
}
