import {
  BUILD_GUIDE_OG_HEIGHT,
  BUILD_GUIDE_OG_WIDTH,
  buildGuidePath,
  buildGuideSocialImageUrl,
  buildGuideUrl,
  type BuildGame,
} from './build-urls.ts';
import { buildGuideTitle, truncateDescription } from './seo.ts';
import { SITE_NAME, SITE_ORIGIN } from './site.ts';

export interface BuildGuidePreview {
  game: BuildGame;
  id: string;
  name: string;
  summary: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function upsertMetaTag(
  html: string,
  attribute: 'name' | 'property',
  key: string,
  content: string,
): string {
  const tag = `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(content)}" />`;
  const pattern = new RegExp(
    `<meta\\b[^>]*\\b${attribute}=["']${escapeRegExp(key)}["'][^>]*>`,
    'i',
  );
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

/**
 * Fill the shared guide shell with the build-specific head tags that link
 * unfurlers read without executing JavaScript. The canonical tag is replaced
 * only when the template already carries one, keeping development builds
 * canonical-free in the same way as every other page.
 */
export function renderBuildGuideHtml(
  template: string,
  guide: BuildGuidePreview,
  origin = SITE_ORIGIN,
): string {
  const title = buildGuideTitle(guide.name);
  const description = truncateDescription(guide.summary);
  const canonicalPath = buildGuidePath(guide.game, guide.id);
  const url = buildGuideUrl(guide.game, guide.id, origin);
  const image = buildGuideSocialImageUrl(guide.id, origin);
  const imageAlt = `${guide.name} key art`;

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = upsertMetaTag(html, 'name', 'description', description);
  html = upsertMetaTag(html, 'property', 'og:site_name', SITE_NAME);
  html = upsertMetaTag(html, 'property', 'og:type', 'article');
  html = upsertMetaTag(html, 'property', 'og:title', title);
  html = upsertMetaTag(html, 'property', 'og:description', description);
  html = upsertMetaTag(html, 'property', 'og:url', url);
  html = upsertMetaTag(html, 'property', 'og:image', image);
  html = upsertMetaTag(html, 'property', 'og:image:width', String(BUILD_GUIDE_OG_WIDTH));
  html = upsertMetaTag(html, 'property', 'og:image:height', String(BUILD_GUIDE_OG_HEIGHT));
  html = upsertMetaTag(html, 'property', 'og:image:alt', imageAlt);
  html = upsertMetaTag(html, 'name', 'twitter:card', 'summary_large_image');
  html = upsertMetaTag(html, 'name', 'twitter:title', title);
  html = upsertMetaTag(html, 'name', 'twitter:description', description);
  html = upsertMetaTag(html, 'name', 'twitter:image', image);

  const canonicalPattern = /<link\b[^>]*\brel=["']canonical["'][^>]*>/i;
  if (canonicalPattern.test(html)) {
    html = html.replace(
      canonicalPattern,
      `<link rel="canonical" href="${escapeHtml(`${origin}${canonicalPath}`)}" />`,
    );
  }
  return html;
}
