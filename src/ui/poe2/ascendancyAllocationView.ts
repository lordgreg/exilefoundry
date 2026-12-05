export interface AscendancyAllocationView {
  order: readonly string[];
  allocatedNodeIds?: readonly string[];
  awardAvailability: 'established' | 'unknown';
  contractMatched: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringList(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
    ? value
    : undefined;
}

/** Reads the shared contract without copying its source type into the UI layer. */
export function ascendancyAllocationView({
  contract,
  ascendancy,
  checkpointId,
  fallbackOrder,
  fallbackNodeIds,
}: {
  contract: unknown;
  ascendancy: string | null | undefined;
  checkpointId: string | undefined;
  fallbackOrder: readonly string[] | undefined;
  /** Exact checkpoint allocation only; never pass the full planned route here. */
  fallbackNodeIds?: readonly (string | number)[];
}): AscendancyAllocationView {
  if (contract === undefined) {
    return {
      order: fallbackOrder ?? [],
      allocatedNodeIds: fallbackNodeIds?.map(String),
      awardAvailability: 'unknown',
      contractMatched: false,
    };
  }
  if (!isRecord(contract) || contract.version !== 1 || contract.ascendancy !== ascendancy ||
      !Array.isArray(contract.checkpoints)) {
    return { order: [], awardAvailability: 'unknown', contractMatched: false };
  }
  const order = stringList(contract.orderedNodeIds);
  if (!order) return { order: [], awardAvailability: 'unknown', contractMatched: false };
  const checkpoint = checkpointId === undefined
    ? undefined
    : contract.checkpoints.find((candidate) =>
      isRecord(candidate) && candidate.id === checkpointId);
  if (!isRecord(checkpoint)) {
    return {
      order,
      awardAvailability: 'unknown',
      contractMatched: false,
    };
  }
  const allocatedNodeIds = stringList(checkpoint.allocatedNodeIds);
  if (!allocatedNodeIds) {
    return {
      order,
      awardAvailability: 'unknown',
      contractMatched: false,
    };
  }
  return {
    order,
    allocatedNodeIds,
    awardAvailability: checkpoint.awardAvailability === 'established'
      ? 'established'
      : 'unknown',
    contractMatched: true,
  };
}
