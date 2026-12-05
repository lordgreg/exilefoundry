/**
 * Stable, topology-agnostic boundary between authored ascendancy progression
 * (Window 2) and tree assets/rendering (Window 1).
 *
 * Window 2 owns the order and checkpoint evidence. Window 1 resolves these
 * node IDs against authentic pinned topology and renders them; topology,
 * coordinates, and asset fallback policy do not cross this interface.
 */
export interface Poe2AscendancyAllocationCheckpoint {
  id: string;
  /** Count reported by the pinned PoB2 allocation oracle. */
  pointCount: number;
  /** Exact complete measured allocation, as returned by checkpoint evidence. */
  allocatedNodeIds: readonly string[];
  /** Game-side trial award availability; not inferred from character level. */
  awardAvailability: 'established' | 'unknown';
}

export interface Poe2AscendancyAllocationContract {
  version: 1;
  ascendancy: string | null;
  /** Canonical Window 2 authored spending order; grouped in two-point awards. */
  orderedNodeIds: readonly string[];
  checkpoints: readonly Poe2AscendancyAllocationCheckpoint[];
}

export interface Poe2AscendancyAllocationSourceCheckpoint {
  id: string;
  allocatedNodeIds?: readonly (string | number)[];
  pointAccounting?: {
    counts?: { ascendancy?: number };
    ascendancyTrialAwards?: string;
  };
}

export function createPoe2AscendancyAllocationContract({
  ascendancy,
  orderedNodeIds,
  checkpoints,
}: {
  ascendancy: string | null;
  orderedNodeIds: readonly (string | number)[];
  checkpoints: readonly Poe2AscendancyAllocationSourceCheckpoint[];
}): Poe2AscendancyAllocationContract {
  const order = orderedNodeIds.map(String);
  return {
    version: 1,
    ascendancy,
    orderedNodeIds: order,
    checkpoints: checkpoints.map((checkpoint) => {
      const pointCount = checkpoint.pointAccounting?.counts?.ascendancy ?? 0;
      return {
        id: checkpoint.id,
        pointCount,
        allocatedNodeIds: (checkpoint.allocatedNodeIds ?? []).map(String),
        awardAvailability: checkpoint.pointAccounting?.ascendancyTrialAwards === 'established'
          ? 'established'
          : 'unknown',
      };
    }),
  };
}
