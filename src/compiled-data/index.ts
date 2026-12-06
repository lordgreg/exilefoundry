import { getGamePresets } from '../core/data/game-presets.ts';
import { ASCENDANCIES } from './ascendancies.ts';
import { BUILDS, getBuildEntry, isBuildId } from './builds.ts';
import { FAMILIES } from './families.ts';
import type { BuildSelection } from './types.ts';

export const PRESET_VERSION = getGamePresets('poe1').version;

export function defaultSelection(): BuildSelection {
  return { mode: 'family', familyId: 'minion' };
}

export function isValidSelection(selection: BuildSelection): boolean {
  switch (selection.mode) {
    case 'scratch':
      return true;
    case 'build':
      return isBuildId(selection.buildId);
    case 'family':
      return FAMILIES.some((entry) => entry.id === selection.familyId);
    case 'ascendancy':
      return ASCENDANCIES.some((entry) => entry.id === selection.ascendancyId);
    default:
      return false;
  }
}

export function coerceSelection(input: Partial<BuildSelection> = {}): BuildSelection {
  if (input.mode === 'family') {
    const family = FAMILIES.find((entry) => entry.id === input.familyId);
    return { mode: 'family', familyId: family?.id ?? 'minion' };
  }
  if (input.mode === 'build') {
    const build = getBuildEntry(input.buildId ?? '') ?? BUILDS[0];
    if (!build) throw new Error('No build seeds are compiled');
    return {
      mode: 'build',
      buildId: build.id,
      ascendancyId: build.ascendancyId,
      familyId: build.family,
    };
  }
  if (input.mode === 'scratch') {
    return { mode: 'scratch', scratchStart: input.scratchStart === 'show' ? 'show' : 'hide' };
  }
  if (input.mode === 'ascendancy') {
    const ascendancy = ASCENDANCIES.find((entry) => entry.id === input.ascendancyId)
      ?? ASCENDANCIES.find((entry) => entry.id === 'necromancer')!;
    return { mode: 'ascendancy', ascendancyId: ascendancy.id, familyId: ascendancy.defaultFamily };
  }
  return defaultSelection();
}
