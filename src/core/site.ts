/**
 * Site identity constants for ExileFoundry (formerly BuildPath/FilterPath).
 *
 * This module is framework-free and has no dependencies so it can be imported
 * from anywhere in src/core without creating import cycles.
 */

export const SITE_NAME = 'ExileFoundry';
export const SITE_TAGLINE = 'Forged by AI. Validated by data.';
export const SITE_ORIGIN = 'https://exilefoundry.app';

export const REPO_SLUG = 'lordgreg/exilefoundry';
export const REPO_URL = 'https://github.com/lordgreg/exilefoundry';

/**
 * The community Discord invite.
 *
 * It is duplicated in exactly one other place, the authored
 * `docs/community.md` page, because that page has to print it for a reader who
 * is not using the site's header. Rotating the invite means editing both, and
 * nothing else: no component hardcodes it.
 */
export const DISCORD_URL = 'https://discord.gg/rFhC2f65T9';

/**
 * Legacy brand names that must still be recognised when reading filters,
 * storage keys, or headers written by older versions.
 */
export const LEGACY_NAMES = ['BuildPath', 'FilterPath'] as const;

/**
 * Legacy filter filename prefixes that must be accepted when reading files.
 * New writes always use the current prefixes.
 */
export const LEGACY_FILTER_PREFIXES = ['buildpath-', 'filterpath-'] as const;
export const LEGACY_POE2_FILTER_PREFIXES = ['buildpath2-', 'filterpath2-'] as const;

/**
 * Current filter filename prefixes for new writes.
 */
export const FILTER_PREFIX = 'exilefoundry-';
export const POE2_FILTER_PREFIX = 'exilefoundry2-';

/**
 * All acceptable filter prefixes for reading/validation (legacy + current).
 */
export const ALL_FILTER_PREFIXES = [
  ...LEGACY_FILTER_PREFIXES,
  FILTER_PREFIX,
] as const;
export const ALL_POE2_FILTER_PREFIXES = [
  ...LEGACY_POE2_FILTER_PREFIXES,
  POE2_FILTER_PREFIX,
] as const;

/**
 * Header brand patterns for parsing. New writes use SITE_NAME; reads accept all.
 */
export const HEADER_BRANDS = [SITE_NAME, ...LEGACY_NAMES] as const;
export const HEADER_BRAND_PATTERN = new RegExp(
  `^(?:${HEADER_BRANDS.join('|')})`,
  'i',
);

/**
 * Generated-at URL patterns. New writes use SITE_ORIGIN; reads accept legacy URLs.
 */
export const GENERATED_AT_URLS = [
  'https://exilefoundry.app/',
  'https://lordgreg.github.io/buildpath/',
] as const;

/**
 * LocalStorage key prefix migrations.
 */
export const LEGACY_STORAGE_PREFIX = 'filterpath.';
export const STORAGE_PREFIX = 'exilefoundry.';

/**
 * Session storage key prefix migrations.
 */
export const LEGACY_SESSION_PREFIX = 'filterpath:';
export const SESSION_PREFIX = 'exilefoundry:';

/**
 * File system lock key prefix migrations.
 */
export const LEGACY_LOCK_PREFIX = 'buildpath-filter-file:';
export const LOCK_PREFIX = 'exilefoundry-filter-file:';
