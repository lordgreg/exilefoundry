import type { BuildSelection } from '../../compiled-data/types.ts';
import type { Phase, Strictness } from './presets.ts';
import { FILTER_PREFIX } from '../site.ts';

const NAME_LIMIT = 64;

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

/** Fallback name derived from the build selection when the user leaves it empty. */
export function autoBuildName(selection: BuildSelection): string {
  switch (selection.mode) {
    case 'family':
      return slugify(selection.familyId ?? 'minion');
    case 'ascendancy':
      return slugify(selection.ascendancyId ?? 'necromancer');
    case 'meta': {
      const skill = slugify(selection.skillId ?? 'meta');
      const ascendancy = slugify(selection.ascendancyId ?? '');
      return ascendancy ? `${skill}-${ascendancy}` : skill;
    }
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
 * `exilefoundry-<name>-<phase>-<strictness>.filter`. The version lives in the
 * header, so the filename stays stable across releases. From-scratch filters
 * have no phase or strictness, so both collapse into hide-all/show-all.
 */
export function buildFileName(input: {
  selection: BuildSelection;
  phase: Phase;
  strictness: Strictness;
  name?: string;
}): string {
  const name = resolveBuildName(input.selection, input.name);

  if (input.selection.mode === 'scratch') {
    const start =
      input.selection.scratchStart === 'show' ? 'show-all' : 'hide-all';
    return `${FILTER_PREFIX}${name}-${start}.filter`;
  }

  return `${FILTER_PREFIX}${name}-${input.phase}-${input.strictness}.filter`;
}
