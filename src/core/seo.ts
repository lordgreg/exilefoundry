import { buildGuidePath, buildGuideSocialImageUrl } from './build-urls.ts';
import { REPO_URL, SITE_NAME, SITE_ORIGIN } from './site.ts';

const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

/** A schema.org node. Kept loose: every builder returns a plain JSON object. */
export type SchemaNode = Record<string, unknown>;

/**
 * Search snippets are cut around 155-160 characters; truncate on a word
 * boundary so a build summary becomes a usable description.
 */
export function truncateDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const boundary = cut.lastIndexOf(' ');
  return `${cut.slice(0, boundary > 80 ? boundary : cut.length).trimEnd()}…`;
}

const SITE_TITLE = `${SITE_NAME} build guide`;

/** Browser tab and search title for a build guide, with the build name first. */
export function buildGuideTitle(buildName?: string | null): string {
  return buildName ? `${buildName} Build Guide | ${SITE_NAME}` : SITE_TITLE;
}

export function organizationNode(): SchemaNode {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    logo: `${SITE_ORIGIN}/brand/exilefoundry-icon-512.png`,
    sameAs: [REPO_URL],
  };
}

export function websiteNode(): SchemaNode {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    inLanguage: 'en',
    publisher: { '@id': ORGANIZATION_ID },
  };
}

/** Site-wide graph emitted into every page at build time. */
export function siteGraph(): SchemaNode {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationNode(), websiteNode()],
  };
}

export interface ArticleInput {
  id: string;
  name: string;
  summary: string;
  game: 'poe1' | 'poe2';
  className?: string;
  ascendancy?: string;
  mainSkill?: string;
  verifiedAt?: string;
}

/** The guide document as an Article, plus the trail that leads to it. */
export function buildArticleNode({
  id,
  name,
  summary,
  game,
  className,
  ascendancy,
  mainSkill,
  verifiedAt,
}: ArticleInput): SchemaNode {
  const gameName = game === 'poe2' ? 'Path of Exile 2' : 'Path of Exile 1';
  const path = buildGuidePath(game, id);
  const keywords = [mainSkill, className, ascendancy, `${gameName} build guide`].filter(
    (value): value is string => Boolean(value),
  );

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: `${name} ${gameName} build guide`,
    description: summary,
    image: [buildGuideSocialImageUrl(id)],
    url: `${SITE_ORIGIN}${path}`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_ORIGIN}${path}` },
    isPartOf: { '@id': WEBSITE_ID },
    inLanguage: 'en',
    ...(keywords.length > 0 ? { keywords } : {}),
    ...(verifiedAt ? { dateModified: verifiedAt } : {}),
    author: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
  };
}

export interface BreadcrumbItem {
  name: string;
  /** Root-relative path, e.g. `/builds.html?game=poe1`. */
  path: string;
}

export function breadcrumbNode(items: BreadcrumbItem[]): SchemaNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

export interface CatalogueItemInput {
  name: string;
  /** Root-relative href as rendered, e.g. `/build/poe1/penance-brand-elementalist.html`. */
  href: string;
}

export function catalogueCollectionNode({
  game,
  title,
  description,
  items,
}: {
  game: 'poe1' | 'poe2';
  title: string;
  description: string;
  items: CatalogueItemInput[];
}): SchemaNode {
  const url = `${SITE_ORIGIN}/builds.html?game=${game}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url,
    isPartOf: { '@id': WEBSITE_ID },
    inLanguage: 'en',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        url: `${SITE_ORIGIN}${item.href.startsWith('/') ? item.href : `/${item.href.replace(/^\.\//, '')}`}`,
      })),
    },
  };
}
