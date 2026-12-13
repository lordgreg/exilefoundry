import { describe, expect, it } from 'vitest';
import arc from '../../generated/poe1/builds/arc-elementalist.json';
import absolution from '../../generated/poe1/builds/absolution-guardian.json';
import boneshatter from '../../generated/poe1/builds/boneshatter-juggernaut.json';
import type { Build } from '../../core/builds/types.ts';
import { ascendancySelectionForStep } from './ascendancy-selection.ts';

type SelectionBuild = Pick<Build, 'ascendancyId' | 'ascendancyOrder' | 'tree' | 'steps'>;

const arcBuild = arc as unknown as SelectionBuild;
const absolutionBuild = absolution as unknown as SelectionBuild;
const boneshatterBuild = boneshatter as unknown as SelectionBuild;

describe('ascendancySelectionForStep', () => {
  it('uses the exact selected Arc checkpoint allocation, including path nodes', () => {
    const selection = ascendancySelectionForStep(arcBuild, 'leveling-28-38');

    expect(selection.selectedNodeIds).toEqual([27038, 58998]);
    expect(selection.selected).toEqual([
      { node: 'shaper-of-storms', lab: 1 },
      { node: 'elemental-damage-lightning-ailment-effect', lab: 1 },
    ]);
  });

  it('keeps pre-lab allocations empty and does not leak later ascendancy points', () => {
    const before = ascendancySelectionForStep(arcBuild, 'leveling-12-28');
    const after = ascendancySelectionForStep(arcBuild, 'leveling-38-68');

    expect(before).toEqual({ selected: [], selectedNodeIds: [] });
    expect(after.selectedNodeIds).toEqual(
      arcBuild.tree!.ascendancyAllocations!['leveling-38-68'],
    );
    expect(after.selected).toHaveLength(6);
  });

  it('binds Boneshatter lab choices to its exact checkpoint IDs', () => {
    const selection = ascendancySelectionForStep(
      boneshatterBuild,
      'leveling-28-38',
    );

    expect(selection.selectedNodeIds).toEqual([1734, 49153]);
    expect(selection.selected).toEqual([
      { node: 'unflinching', lab: 1 },
      { node: 'armour-endurance-charge-duration-b', lab: 1 },
    ]);
  });

  it('does not substitute final allocations when a step has no recorded allocation', () => {
    expect(ascendancySelectionForStep(arcBuild, 'unrecorded-step')).toEqual({
      selected: [],
      selectedNodeIds: [],
    });
  });

  it('uses the migrated canonical path alongside authored lab choices', () => {
    const selection = ascendancySelectionForStep(absolutionBuild, 'endgame-pinnacle');

    expect(selection.selectedNodeIds).toEqual(absolutionBuild.tree!.ascendancyAllocations!['endgame-pinnacle']);
    expect(selection.selectedNodeIds).toHaveLength(8);
    expect(selection.selected).toEqual(absolutionBuild.ascendancyOrder);
  });

  it('stops at the authored lab count before all eight points are taken', () => {
    const selection = ascendancySelectionForStep(absolutionBuild, 'leveling-38-68');

    expect(selection.selected).toEqual(absolutionBuild.ascendancyOrder.slice(0, 6));
  });
});
