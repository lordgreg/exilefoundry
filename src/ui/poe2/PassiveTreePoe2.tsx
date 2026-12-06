import { useEffect, useMemo, useState } from 'react';
import {
  loadPoe2TreeGeometry,
  type Poe2TreeGeometry,
  type Poe2TreeGeometryNode,
} from './poe2TreeGeometry.ts';

function boundsOf(nodes: readonly Poe2TreeGeometryNode[]) {
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.max(maxX - minX, maxY - minY, 1) * 0.04;
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(maxX - minX, 1) + pad * 2,
    height: Math.max(maxY - minY, 1) + pad * 2,
  };
}

function edgePath(edges: readonly [string, string][], byId: Map<string, Poe2TreeGeometryNode>): string {
  const pieces: string[] = [];
  for (const [from, to] of edges) {
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) continue;
    pieces.push(`M${a.x} ${a.y}L${b.x} ${b.y}`);
  }
  return pieces.join('');
}

/**
 * The full Path of Exile 2 tree with the selected checkpoint's normal
 * allocations highlighted. The geometry is the committed 0.5.0 export; this is
 * a reading aid, not a measured PoB2 tree.
 */
export default function PassiveTreePoe2({
  allocated,
  label,
}: {
  allocated: readonly number[];
  label: string;
}) {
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

  const view = useMemo(() => {
    if (!geometry) return null;
    const nodes = geometry.nodes.filter((node) => !node.ascendancyName);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const edges = geometry.edges.filter(([from, to]) => byId.has(from) && byId.has(to));
    const allocatedSet = new Set(allocated.map(String));
    const ordered = [...nodes].sort((a, b) => {
      const aTaken = allocatedSet.has(a.id) ? 1 : 0;
      const bTaken = allocatedSet.has(b.id) ? 1 : 0;
      return aTaken - bTaken;
    });
    return {
      nodes: ordered,
      edges,
      byId,
      allocatedSet,
      bounds: boundsOf(nodes),
      path: edgePath(edges, byId),
    };
  }, [geometry, allocated]);

  if (failed) {
    return (
      <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
        PoE 2 tree geometry could not be loaded.
      </p>
    );
  }

  if (!geometry || !view) {
    return (
      <div className="grid min-h-64 place-items-center rounded-lg border border-ink-700 bg-ink-950/60 text-xs text-zinc-500">
        Loading the Path of Exile 2 passive tree…
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-ink-700 bg-ink-950/60 p-2">
      <svg
        role="img"
        aria-label={`${label}: Path of Exile 2 passive tree with ${allocated.length} allocated nodes`}
        viewBox={`${view.bounds.x} ${view.bounds.y} ${view.bounds.width} ${view.bounds.height}`}
        className="h-[34rem] w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d={view.path}
          fill="none"
          stroke="#26303d"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {view.nodes.map((node) => {
          const taken = view.allocatedSet.has(node.id);
          const major = Boolean(node.notable || node.keystone || node.classesStart?.length);
          const radius = node.keystone ? 34 : node.notable ? 26 : node.classesStart?.length ? 40 : 10;
          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={radius}
                fill={taken ? '#f4c95d' : major ? '#48566b' : '#2f3745'}
                stroke={taken ? '#ffe7a3' : '#1b222c'}
                strokeWidth={taken ? 3 : 1}
                vectorEffect="non-scaling-stroke"
              />
              {(taken || major) && (
                <title>
                  {`${node.name}${taken ? ' · allocated at this step' : ' · not allocated at this step'}${
                    node.stats?.length ? ` — ${node.stats.join(', ')}` : ''
                  }`}
                </title>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-3 border-t border-ink-800 px-1 pt-2 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f4c95d]" /> allocated
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#48566b]" /> notable / keystone
        </span>
        <span>{allocated.length} nodes at this step</span>
      </div>
      {view.nodes.filter((node) => view.allocatedSet.has(node.id) && (node.notable || node.keystone)).length > 0 && (
        <div className="mt-2 border-t border-ink-800 px-1 pt-2">
          <p className="text-[9px] uppercase tracking-[0.16em] text-zinc-600">
            Allocated notables
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-400">
            {view.nodes
              .filter((node) => view.allocatedSet.has(node.id) && (node.notable || node.keystone))
              .map((node) => node.name)
              .join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}
