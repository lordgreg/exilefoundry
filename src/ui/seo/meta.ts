import { useEffect } from 'react';
import { truncateDescription } from '../../core/seo.ts';
import { SITE_NAME, SITE_ORIGIN } from '../../core/site.ts';

export { truncateDescription };

/** Origin serving this artifact, so preview/DEV metadata never points at unavailable production assets. */
export function deployedSiteOrigin(): string {
  return typeof __SITE_ORIGIN__ === 'string' ? __SITE_ORIGIN__ : SITE_ORIGIN;
}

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
  ogImage = `${deployedSiteOrigin()}/brand/og-image.png`,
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
    metaTag('property', 'og:url').content = `${deployedSiteOrigin()}${sharePath}`;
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
