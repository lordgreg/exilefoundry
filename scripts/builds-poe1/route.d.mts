export interface RouteMeasurement {
  tree?: {
    nodes?: Array<{ id: number }>;
    start?: number;
  };
  ascendancyNodeIds?: number[];
}

export interface RouteGeometry {
  version?: string;
  nodes: Array<{
    id: number;
    x: number;
    y: number;
    name?: string;
    notable?: boolean;
    keystone?: boolean;
  }>;
  edges: Array<[number, number]>;
}

export function withRoute<T extends {
  endgame: number[];
  checkpoints: Record<string, number[]>;
}>(
  options: {
    tree: T;
    measurements: Record<string, RouteMeasurement>;
    seed: { treeAllocationDeltas?: boolean; tree?: { targets?: string[] } };
    geometry: RouteGeometry | null;
    treeVersion?: string;
  },
): T & {
  route?: Record<string, StepRoute>;
  allocations?: Record<string, TreeAllocationDelta>;
  ascendancyAllocations?: Record<string, number[]>;
};
import type { StepRoute, TreeAllocationDelta } from '../../src/core/builds/tree-route.ts';
