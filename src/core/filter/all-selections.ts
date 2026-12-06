import { ASCENDANCIES } from '../../compiled-data/ascendancies.ts';
import { FAMILIES } from '../../compiled-data/families.ts';
import type { BuildSelection } from '../../compiled-data/types.ts';

export interface LabelledSelection {
  label: string;
  selection: BuildSelection;
}

/**
 * The grouped presets and both scratch starts. Guide-based filters have their
 * own coverage driven by the guide catalogue.
 */
export function allSelections(): LabelledSelection[] {
  const selections: LabelledSelection[] = [];

  for (const family of FAMILIES) {
    selections.push({
      label: `family:${family.id}`,
      selection: { mode: 'family', familyId: family.id },
    });
  }

  for (const ascendancy of ASCENDANCIES) {
    selections.push({
      label: `ascendancy:${ascendancy.id}`,
      selection: { mode: 'ascendancy', ascendancyId: ascendancy.id },
    });
  }

  for (const scratchStart of ['hide', 'show'] as const) {
    selections.push({
      label: `scratch:${scratchStart}`,
      selection: { mode: 'scratch', scratchStart },
    });
  }

  return selections;
}
