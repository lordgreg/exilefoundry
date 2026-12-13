import { useEffect, useMemo, useState } from 'react';

export interface Poe2TreeGeometryNode {
  id: string;
  x: number;
  y: number;
  name: string;
  stats?: string[];
  classesStart?: string[];
  onlyImage?: boolean;
  ascendancyName?: string | null;
  /** The ascendancy's start node; the export gives it its own name. */
  ascendancyStart?: boolean;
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

/** The shared geometry load, so both tree views fail and load alike. */
export function usePoe2TreeGeometry(): {
  geometry: Poe2TreeGeometry | null;
  failed: boolean;
} {
  const [geometry, setGeometry] = useState<Poe2TreeGeometry | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPoe2TreeGeometry()
      .then((next) => {
        if (alive) setGeometry(next);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { geometry, failed };
}

/** The authored award ids use lowercase hyphenated node names. */
export function ascendancySlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Map the guide's authored award slugs onto the tree's numeric node ids. The
 * ascendancy panel already loads the same geometry, so this shares its cache.
 */
export function usePoe2AscendancyIds(
  ascendancyName: string,
): Readonly<Record<string, string>> | undefined {
  const { geometry } = usePoe2TreeGeometry();
  return useMemo(() => {
    if (!geometry) return undefined;
    const ids: Record<string, string> = {};
    for (const node of geometry.nodes) {
      if (node.ascendancyName === ascendancyName) {
        ids[ascendancySlug(node.name)] = node.id;
      }
    }
    return ids;
  }, [geometry, ascendancyName]);
}

/** An SVG viewBox that encloses the nodes, with a fraction of their span as padding. */
export function boundsOf(
  nodes: readonly { x: number; y: number }[],
  padding = 0.04,
): { x: number; y: number; width: number; height: number } {
  if (nodes.length === 0) return { x: -1, y: -1, width: 2, height: 2 };
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.max(maxX - minX, maxY - minY, 1) * padding;
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(maxX - minX, 1) + pad * 2,
    height: Math.max(maxY - minY, 1) + pad * 2,
  };
}

/** One SVG path string for straight edges between known nodes. */
export function edgePath(
  edges: readonly [string, string][],
  byId: Map<string, Poe2TreeGeometryNode>,
): string {
  const pieces: string[] = [];
  for (const [from, to] of edges) {
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) continue;
    pieces.push(`M${a.x} ${a.y}L${b.x} ${b.y}`);
  }
  return pieces.join('');
}
