import { SITE_NAME } from '../../core/site.ts';

const SITE_TITLE = `${SITE_NAME} build guide`;

/** Browser tab title for a build guide, so tabs and bookmarks name the build. */
export function buildGuideTitle(buildName?: string | null): string {
  return buildName ? `${buildName} · ${SITE_TITLE}` : SITE_TITLE;
}
