import { describe, expect, it } from 'vitest';
import arc from '../../generated/poe1/builds/arc-elementalist.json';
import boneshatter from '../../generated/poe1/builds/boneshatter-juggernaut.json';
import type { Build } from '../../core/builds/types.ts';
import { ascendancySelectionForStep } from './ascendancySelection.ts';

const arcBuild = arc as unknown as Pick<
  Build,
  'ascendancyId' | 'ascendancyOrder' | 'tree'
>;
const boneshatterBuild = boneshatter as unknown as Pick<
  Build,
  'ascendancyId' | 'ascendancyOrder' | 'tree'
>;

describe('ascendancySelectionForStep', () => {
  it('uses the exact selected Arc checkpoint allocation, including path nodes', () => {
    const selection = ascendancySelectionForStep(arcBuild, 'leveling-28-38');

    expect(selection.selectedNodeIds).toEqual([27038, 58998]);
    expect(selection.selected).toEqual([{ node: 'shaper-of-storms', lab: 1 }]);
  });

  it('keeps pre-lab allocations empty and does not leak later ascendancy points', () => {
    const before = ascendancySelectionForStep(arcBuild, 'leveling-12-28');
    const after = ascendancySelectionForStep(arcBuild, 'leveling-38-68');

    expect(before).toEqual({ selected: [], selectedNodeIds: [] });
    expect(after.selectedNodeIds).toEqual(
      arcBuild.tree!.ascendancyAllocations!['leveling-38-68'],
    );
    expect(after.selected).toHaveLength(3);
  });

  it('binds Boneshatter lab choices to its exact checkpoint IDs', () => {
    const selection = ascendancySelectionForStep(
      boneshatterBuild,
      'leveling-28-38',
    );

    expect(selection.selectedNodeIds).toEqual([1734, 49153]);
    expect(selection.selected).toEqual([{ node: 'unflinching', lab: 1 }]);
  });

  it('does not substitute final allocations when a step has no recorded allocation', () => {
    expect(ascendancySelectionForStep(arcBuild, 'unrecorded-step')).toEqual({
      selected: [],
      selectedNodeIds: [],
    });
  });
});
