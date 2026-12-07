export interface Poe2AscendancyAwardRef {
  readonly node: string;
  readonly award: number;
}

/**
 * The award list under the PoE 2 ascendancy graph only describes points the
 * selected step has actually allocated. Authored award slugs resolve to tree
 * node ids; ids that are not allocated yet stay hidden.
 */
export function allocatedAscendancyAwards<T extends Poe2AscendancyAwardRef>(
  order: readonly T[],
  slugIds: Readonly<Record<string, string>> | undefined,
  allocatedNodeIds: readonly number[],
): T[] {
  if (!slugIds) return [];
  const allocated = new Set(allocatedNodeIds.map(String));
  return order.filter((entry) => {
    const id = slugIds[entry.node];
    return id !== undefined && allocated.has(id);
  });
}
