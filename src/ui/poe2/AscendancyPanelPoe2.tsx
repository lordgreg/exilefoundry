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
  const pad = Math.max(maxX - minX, maxY - minY, 1) * 0.16;
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(maxX - minX, 1) + pad * 2,
    height: Math.max(maxY - minY, 1) + pad * 2,
  };
}

/**
 * The selected ascendancy's official topology from the pinned PoE 2 tree
 * geometry. The four major Oracle choices are highlighted from the step's
 * authored ascendancy allocation.
 */
export default function AscendancyPanelPoe2({
  ascendancyName,
  selectedNodeIds,
}: {
  ascendancyName: string;
  selectedNodeIds: readonly number[];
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
    const nodes = geometry.nodes.filter((node) => node.ascendancyName === ascendancyName);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const selected = new Set(selectedNodeIds.map(String));
    const start = nodes.find((node) => node.name === ascendancyName);
    if (start) selected.add(start.id);
    const edges: [string, string][] = [];
    const seenEdges = new Set<string>();
    for (const node of nodes) {
      for (const connection of node.connections ?? []) {
        if (!byId.has(connection)) continue;
        const key = [node.id, connection].sort().join('-');
        if (seenEdges.has(key)) continue;
        seenEdges.add(key);
        edges.push([node.id, connection]);
      }
    }
    return {
      nodes,
      byId,
      edges,
      selected,
      bounds: boundsOf(nodes),
    };
  }, [geometry, ascendancyName, selectedNodeIds]);

  if (failed) {
    return (
      <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
        PoE 2 ascendancy topology could not be loaded.
      </p>
    );
  }

  if (!geometry || !view) {
    return (
      <div className="grid min-h-56 place-items-center rounded-lg border border-ink-700 bg-ink-950/60 text-xs text-zinc-500">
        Loading the {ascendancyName} ascendancy…
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-ink-700 bg-ink-950/60 p-2">
      <svg
        role="img"
        aria-label={`${ascendancyName} ascendancy topology`}
        viewBox={`${view.bounds.x} ${view.bounds.y} ${view.bounds.width} ${view.bounds.height}`}
        className="h-72 w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {view.edges.map(([from, to]) => {
          const a = view.byId.get(from)!;
          const b = view.byId.get(to)!;
          const active = view.selected.has(from) && view.selected.has(to);
          return (
            <line
              key={`${from}-${to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={active ? '#f4c95d' : '#334052'}
              strokeWidth={active ? 5 : 2}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        {view.nodes.map((node) => {
          const selected = view.selected.has(node.id);
          const radius = node.notable ? 30 : node.name === ascendancyName ? 42 : 14;
          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={radius}
                fill={selected ? '#f4c95d' : node.notable ? '#48566b' : '#2f3745'}
                stroke={selected ? '#ffe7a3' : '#1b222c'}
                strokeWidth={selected ? 3 : 1}
                vectorEffect="non-scaling-stroke"
              />
              {(node.notable || node.name === ascendancyName) && (
                <text
                  x={node.x}
                  y={node.y + radius + 30}
                  textAnchor="middle"
                  fill={selected ? '#ffe7a3' : '#8d99aa'}
                  fontSize={28}
                >
                  {node.name}
                </text>
              )}
              <title>
                {`${node.name}${selected ? ' · allocated at this step' : ' · not allocated at this step'}${
                  node.stats?.length ? ` — ${node.stats.join(', ')}` : ''
                }`}
              </title>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-3 border-t border-ink-800 px-1 pt-2 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f4c95d]" /> allocated
        </span>
        <span>{view.selected.size} ascendancy nodes at this step</span>
      </div>
    </div>
  );
}
