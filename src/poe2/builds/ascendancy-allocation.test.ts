import { describe, expect, it } from 'vitest';
import { createPoe2AscendancyAllocationContract } from './ascendancy-allocation.ts';

describe('shared ascendancy allocation contract', () => {
  it('joins authored order to exact checkpoint allocations without embedding topology', () => {
    const contract = createPoe2AscendancyAllocationContract({
      ascendancy: 'Chronomancer',
      orderedNodeIds: [11, 12, 21, 22],
      checkpoints: [
        {
          id: 'first-award',
          allocatedNodeIds: [1, 11, 12],
          pointAccounting: {
            counts: { ascendancy: 2 },
            ascendancyTrialAwards: 'unknown',
          },
        },
        {
          id: 'second-award',
          allocatedNodeIds: [1, '11', 12, 21, 22],
          pointAccounting: {
            counts: { ascendancy: 4 },
            ascendancyTrialAwards: 'established',
          },
        },
      ],
    });

    expect(contract).toEqual({
      version: 1,
      ascendancy: 'Chronomancer',
      orderedNodeIds: ['11', '12', '21', '22'],
      checkpoints: [
        {
          id: 'first-award',
          pointCount: 2,
          allocatedNodeIds: ['1', '11', '12'],
          awardAvailability: 'unknown',
        },
        {
          id: 'second-award',
          pointCount: 4,
          allocatedNodeIds: ['1', '11', '12', '21', '22'],
          awardAvailability: 'established',
        },
      ],
    });
    expect(contract).not.toHaveProperty('nodes');
    expect(contract).not.toHaveProperty('edges');
  });
});
