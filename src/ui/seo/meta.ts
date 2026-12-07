import { useEffect } from 'react';
import { SITE_NAME, SITE_ORIGIN } from '../../core/site.ts';

export interface PageMeta {
  /** Browser tab and `og:title`. */
  title: string;
  /** Kept near 150 characters; this is the snippet search engines show. */
  description: string;
  /** Document path without a fragment, e.g. `/builds.html?game=poe1`. */
  canonicalPath: string;
  /**
   * Path used for `og:url` when a share needs more than the document, e.g. the
   * `#build=<id>` that opens a specific guide. Defaults to `canonicalPath`.
   */
  sharePath?: string;
  ogType?: 'website' | 'article';
  /** Absolute image URL; defaults to the brand card. */
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
}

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

function metaTag(attribute: 'name' | 'property', key: string): HTMLMetaElement {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  return tag;
}

/**
 * Keeps the head in step with the page that React rendered.
 *
 * The per-page HTML files ship a static title and description so crawlers and
 * link unfurlers get something useful before hydration. Pages whose content
 * depends on the route (a guide, a game catalogue) update those same tags in
 * place instead of adding duplicates.
 */
export function usePageMeta({
  title,
  description,
  canonicalPath,
  sharePath = canonicalPath,
  ogType = 'website',
  ogImage = `${SITE_ORIGIN}/brand/og-image.png`,
  ogImageAlt = `${SITE_NAME} logo`,
  ogImageWidth = 1200,
  ogImageHeight = 630,
}: PageMeta): void {
  useEffect(() => {
    document.title = title;
    metaTag('name', 'description').content = description;
    metaTag('property', 'og:title').content = title;
    metaTag('property', 'og:description').content = description;
    metaTag('property', 'og:type').content = ogType;
    metaTag('property', 'og:url').content = `${SITE_ORIGIN}${sharePath}`;
    metaTag('property', 'og:image').content = ogImage;
    metaTag('property', 'og:image:alt').content = ogImageAlt;
    metaTag('property', 'og:image:width').content = String(ogImageWidth);
    metaTag('property', 'og:image:height').content = String(ogImageHeight);

    // Development and preview builds carry `noindex` and no canonical; a
    // canonical only exists in the production artifact.
    if (typeof __BUILD_ENV__ !== 'undefined' && __BUILD_ENV__ === 'production') {
      let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = `${SITE_ORIGIN}${canonicalPath}`;
    }
  }, [
    title,
    description,
    canonicalPath,
    sharePath,
    ogType,
    ogImage,
    ogImageAlt,
    ogImageWidth,
    ogImageHeight,
  ]);
}
