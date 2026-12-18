import { describe, expect, it } from 'vitest';
import penanceRaw from '../../builds-poe1/penance-brand-elementalist.json';
import absolutionRaw from '../../builds-poe1/absolution-guardian.json';
import flickerRaw from '../../builds-poe1/flicker-strike-slayer.json';
import { enrichPoe1 } from '../../compiled-data/poe1-guide.ts';
import type { Build } from '../../core/builds/types.ts';
import { ascendancySelectionForStep } from './ascendancy-selection.ts';

type SelectionBuild = Pick<Build, 'ascendancyId' | 'ascendancyOrder' | 'tree' | 'steps'>;

const penanceBuild = enrichPoe1(penanceRaw) as unknown as SelectionBuild;
const absolutionBuild = enrichPoe1(absolutionRaw) as unknown as SelectionBuild;
const flickerBuild = enrichPoe1(flickerRaw) as unknown as SelectionBuild;

describe('ascendancySelectionForStep', () => {
  it('uses the exact selected Penance Brand checkpoint allocation, including path nodes', () => {
    const selection = ascendancySelectionForStep(penanceBuild, 'leveling-38-68');

    expect(selection.selectedNodeIds).toEqual([12738, 19595, 37114, 53123, 57197, 61259]);
    expect(selection.selected).toEqual(penanceBuild.ascendancyOrder.slice(0, 6));
  });

  it('keeps pre-lab allocations empty and does not leak later ascendancy points', () => {
    const before = ascendancySelectionForStep(penanceBuild, 'leveling-12-28');
    const after = ascendancySelectionForStep(penanceBuild, 'leveling-38-68');

    expect(before).toEqual({ selected: [], selectedNodeIds: [] });
    expect(after.selectedNodeIds).toEqual(
      penanceBuild.tree!.ascendancyAllocations!['leveling-38-68'],
    );
    expect(after.selected).toHaveLength(6);
  });

  it('binds Flicker Strike lab choices to its exact checkpoint IDs', () => {
    const selection = ascendancySelectionForStep(
      flickerBuild,
      'leveling-38-68',
    );

    expect(selection.selectedNodeIds).toEqual([10143, 34215, 34484, 42293, 45696, 62817]);
    expect(selection.selected).toEqual(flickerBuild.ascendancyOrder.slice(0, 6));
  });

  it('does not substitute final allocations when a step has no recorded allocation', () => {
    expect(ascendancySelectionForStep(penanceBuild, 'unrecorded-step')).toEqual({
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
