import { SITE_ORIGIN } from './site.ts';

export type BuildGame = 'poe1' | 'poe2';

/** Open Graph dimensions for the JPEG crop of each guide cover. */
export const BUILD_GUIDE_OG_WIDTH = 1200;
export const BUILD_GUIDE_OG_HEIGHT = 675;

/**
 * Static, shareable guide route. Link unfurlers do not receive URL fragments
 * and do not run JavaScript, so each guide needs its own HTML document for its
 * title, description and cover to be visible outside the browser.
 */
export function buildGuidePath(game: BuildGame, id: string): string {
  return `/build/${game}/${encodeURIComponent(id)}.html`;
}

export function buildGuideUrl(game: BuildGame, id: string, origin = SITE_ORIGIN): string {
  return `${origin}${buildGuidePath(game, id)}`;
}

/** JPEG social card derived from the guide's WebP cover. */
export function buildGuideSocialImagePath(id: string): string {
  return `/builds/og/${encodeURIComponent(id)}.jpg`;
}

export function buildGuideSocialImageUrl(id: string, origin = SITE_ORIGIN): string {
  return `${origin}${buildGuideSocialImagePath(id)}`;
}

export function parseBuildGuidePath(pathname: string): { game: BuildGame; id: string } | null {
  // Cloudflare Pages redirects "*.html" URLs to their extensionless form
  // (pretty URLs), while GitHub Pages serves the literal ".html" files.
  const match = /^\/build\/(poe1|poe2)\/([a-z0-9-]+)(?:\.html)?$/.exec(pathname);
  if (!match) return null;
  return { game: match[1] as BuildGame, id: decodeURIComponent(match[2]!) };
}
