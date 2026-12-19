import type { BuildSelection } from '../../compiled-data/types.ts';
import type { Phase, Strictness } from './presets.ts';
import { FILTER_PREFIX } from '../site.ts';

const NAME_LIMIT = 64;
const SAVED_LABEL_LIMIT = 20;

export interface SavedFilterVariant {
  id: string;
  name: string;
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, NAME_LIMIT)
    .replace(/-+$/g, '');
}

function savedVariantToken(id: string): string {
  let hash = 2166136261;
  for (const char of id) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0').slice(-7);
}

/** Fallback name derived from the build selection when the user leaves it empty. */
export function autoBuildName(selection: BuildSelection): string {
  switch (selection.mode) {
    case 'family':
      return slugify(selection.familyId ?? 'minion');
    case 'ascendancy':
      return slugify(selection.ascendancyId ?? 'necromancer');
    case 'build':
      return slugify(selection.buildId ?? 'build');
    case 'scratch':
      return 'custom';
  }
}

export function resolveBuildName(
  selection: BuildSelection,
  name?: string,
): string {
  return slugify(name ?? '') || autoBuildName(selection);
}

/**
 * Gives a filter with My rules its own filename: `<stem>-custom.filter` for the
 * live rules, and `<stem>-custom-<saved-label>-<token>.filter` for each saved
 * build. The stable token keeps two saved builds with the same label apart.
 */
export function customFilterFileName(
  officialFileName: string,
  savedBuild?: SavedFilterVariant,
): string {
  if (!officialFileName.endsWith('.filter')) return officialFileName;
  const stem = officialFileName.slice(0, -'.filter'.length);
  if (!savedBuild) return `${stem}-custom.filter`;
  const label = slugify(savedBuild.name).slice(0, SAVED_LABEL_LIMIT).replace(/-+$/g, '') || 'saved';
  return `${stem}-custom-${label}-${savedVariantToken(savedBuild.id)}.filter`;
}

/**
 * `exilefoundry-<name>-<phase>-<strictness>.filter`. The version lives in the
 * header, so the filename stays stable across releases. From-scratch filters
 * have no phase or strictness, so both collapse into hide-all/show-all.
 * Custom filter variants append `-custom` and a saved-build token so they can
 * never overwrite the official preset file.
 */
export function buildFileName(input: {
  selection: BuildSelection;
  phase: Phase;
  strictness: Strictness;
  name?: string;
  custom?: boolean;
  savedBuild?: SavedFilterVariant;
}): string {
  const name = resolveBuildName(input.selection, input.name);

  const official = input.selection.mode === 'scratch'
    ? `${FILTER_PREFIX}${name}-${input.selection.scratchStart === 'show' ? 'show-all' : 'hide-all'}.filter`
    : `${FILTER_PREFIX}${name}-${input.phase}-${input.strictness}.filter`;
  return input.custom ? customFilterFileName(official, input.savedBuild) : official;
}
