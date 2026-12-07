import { SITE_NAME } from '../../core/site.ts';

const SITE_TITLE = `${SITE_NAME} build guide`;

/**
 * Browser tab and search title for a build guide. The build name leads so tabs,
 * bookmarks and result snippets name the build before the brand.
 */
export function buildGuideTitle(buildName?: string | null): string {
  return buildName ? `${buildName} Build Guide | ${SITE_NAME}` : SITE_TITLE;
}
