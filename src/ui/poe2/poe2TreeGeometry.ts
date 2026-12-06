export interface Poe2TreeGeometryNode {
  id: string;
  x: number;
  y: number;
  name: string;
  stats?: string[];
  classesStart?: string[];
  ascendancyName?: string | null;
  notable?: boolean;
  keystone?: boolean;
  connections?: string[];
}

export interface Poe2TreeGeometry {
  game: 'poe2';
  gameVersion: string;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  nodes: Poe2TreeGeometryNode[];
  edges: [string, string][];
}

let geometryPromise: Promise<Poe2TreeGeometry> | null = null;

/** Lazy because the full PoE 2 tree is ~2.6 MB and only the guide needs it. */
export function loadPoe2TreeGeometry(): Promise<Poe2TreeGeometry> {
  geometryPromise ??= import('../../generated/poe2/tree-geometry.json').then(
    (module) => module.default as unknown as Poe2TreeGeometry,
  );
  return geometryPromise;
}
