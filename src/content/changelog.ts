import { REPO_URL } from '../core/site.ts';
import data from '../generated/changelog.json' with { type: 'json' };

export interface Release {
  version: string;
  date: string;
  title: string;
  notes: string[];
}

/**
 * Authored in `CHANGELOG.md`, compiled by `npm run changelog:build` and checked
 * by `npm test` through `npm run changelog:check`.
 */
export const RELEASES: Release[] = data.releases;

export function releaseUrl(version: string): string {
  return `${REPO_URL}/releases/tag/v${version}`;
}
