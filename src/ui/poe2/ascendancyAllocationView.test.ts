import { describe, expect, it } from 'vitest';
import { ascendancyAllocationView } from './ascendancyAllocationView.ts';

const contract = {
  version: 1,
  ascendancy: 'Chronomancer',
  orderedNodeIds: ['54194', '10987'],
  checkpoints: [
    {
      id: 'early-step',
      pointCount: 0,
      allocatedNodeIds: [],
      awardAvailability: 'unknown',
    },
    {
      id: 'later-step',
      pointCount: 2,
      allocatedNodeIds: ['54194', '10987', '90001'],
      awardAvailability: 'unknown',
    },
  ],
};

describe('shared PoE 2 ascendancy allocation view', () => {
  it('binds the complete allocation to the selected checkpoint and keeps unknown awards unknown', () => {
    expect(ascendancyAllocationView({
      contract,
      ascendancy: 'Chronomancer',
      checkpointId: 'later-step',
      fallbackOrder: ['wrong'],
      fallbackNodeIds: ['wrong'],
    })).toEqual({
      order: ['54194', '10987'],
      allocatedNodeIds: ['54194', '10987', '90001'],
      awardAvailability: 'unknown',
      contractMatched: true,
    });
  });

  it('does not use a different checkpoint or silently fall back when a contract is present', () => {
    expect(ascendancyAllocationView({
      contract,
      ascendancy: 'Chronomancer',
      checkpointId: 'missing',
      fallbackOrder: ['fallback'],
      fallbackNodeIds: ['fallback'],
    })).toEqual({
      order: ['54194', '10987'],
      awardAvailability: 'unknown',
      contractMatched: false,
    });
  });

  it('uses the legacy adapter only when there is no shared contract', () => {
    expect(ascendancyAllocationView({
      contract: undefined,
      ascendancy: 'Chronomancer',
      checkpointId: 'later-step',
      fallbackOrder: ['54194'],
      fallbackNodeIds: [54194, 10987],
    })).toEqual({
      order: ['54194'],
      allocatedNodeIds: ['54194', '10987'],
      awardAvailability: 'unknown',
      contractMatched: false,
    });
  });
});
