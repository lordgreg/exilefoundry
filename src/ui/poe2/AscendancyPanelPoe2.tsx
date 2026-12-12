import { useEffect, useMemo, useState } from 'react';
import { boundsOf, usePoe2TreeGeometry } from './poe2-tree-geometry.ts';
import type { Poe2TreeGeometryNode } from './poe2-tree-geometry.ts';
import {
  useOfficialPoe2AscendancyBackground,
  useOfficialTreeArtwork,
} from '../assets/official-tree-artwork.ts';
import TreeSprite from '../assets/TreeSprite.tsx';
import { trimConnectionToNodes, TREE_CONNECTION } from '../tree-connection-style.ts';

/**
 * The ascendancy start node is flagged by the export. Older geometry named it
 * after the ascendancy, so the name fallback stays for that shape.
 */
function isAscendancyStart(node: Poe2TreeGeometryNode, ascendancyName: string): boolean {
  return node.ascendancyStart === true || node.name === ascendancyName;
}

/** Node art is sized in tree units, like the PoE 1 ascendancy graph. */
function nodeDiameter(node: Poe2TreeGeometryNode, ascendancyName: string): number {
  if (isAscendancyStart(node, ascendancyName)) return 60;
  if (node.keystone) return 60;
  if (node.notable) return 54;
  return 40;
}

/**
 * Invisible pointer target around each node. It is 1.4x the visible diameter
 * (and never smaller than 22 tree units) so hovering near the art reliably
 * opens the tooltip without changing how the node is drawn.
 */
function nodeHitRadius(node: Poe2TreeGeometryNode, ascendancyName: string): number {
  return Math.max(nodeDiameter(node, ascendancyName) * 0.7, 22);
}

function nodeKind(node: Poe2TreeGeometryNode, ascendancyName: string): string {
  if (isAscendancyStart(node, ascendancyName)) return 'Ascendancy start';
  if (node.keystone) return 'Keystone';
  if (node.notable) return 'Notable';
  return 'Passive';
}

/**
 * The selected ascendancy's official topology from the pinned PoE 2 tree
 * geometry. Official node icons and the class art background are used when the
 * pinned export is available; the neutral node frames stay as the fallback.
 *
 * The four major choices are highlighted from the step's authored ascendancy
 * allocation; the ascendancy start node is always part of the path.
 */
export default function AscendancyPanelPoe2({
  ascendancyName,
  selectedNodeIds,
}: {
  ascendancyName: string;
  selectedNodeIds: readonly number[];
}) {
  const { geometry, failed } = usePoe2TreeGeometry();
  const artwork = useOfficialTreeArtwork('poe2-passive');
  const background = useOfficialPoe2AscendancyBackground(ascendancyName);
  const [tooltip, setTooltip] = useState<{
    node: Poe2TreeGeometryNode;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    const hide = () => setTooltip(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);

  const view = useMemo(() => {
    if (!geometry) return null;
    const nodes = geometry.nodes.filter((node) => node.ascendancyName === ascendancyName);
    if (nodes.length === 0) return null;
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const selected = new Set(selectedNodeIds.map(String));
    const start = nodes.find((node) => isAscendancyStart(node, ascendancyName));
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
    const backgroundAnchor = start && background
      ? { x: start.x + background.offsetX, y: start.y + background.offsetY }
      : null;
    // Frame the nodes, not the larger class art: the background is a backdrop
    // and must not shrink the ascendancy choices into pinpricks.
    return {
      nodes,
      byId,
      edges,
      selected,
      backgroundAnchor,
      bounds: boundsOf(nodes, 0.1),
    };
  }, [geometry, ascendancyName, selectedNodeIds, background]);

  if (failed) {
    return (
      <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
        PoE 2 ascendancy topology could not be loaded.
      </p>
    );
  }

  if (!geometry) {
    return (
      <div className="grid min-h-56 place-items-center rounded-lg border border-ink-700 bg-ink-950/60 text-xs text-zinc-400">
        Loading the {ascendancyName} ascendancy…
      </div>
    );
  }

  if (!view) {
    return (
      <p className="rounded-lg border border-ink-700 bg-ink-950/60 p-3 text-xs text-zinc-400">
        No pinned {ascendancyName} topology in this tree export.
      </p>
    );
  }

  const tooltipLeft = tooltip ? Math.max(8, Math.min(tooltip.x + 14, window.innerWidth - 320)) : 0;
  const tooltipTop = tooltip ? Math.max(8, Math.min(tooltip.y + 14, window.innerHeight - 220)) : 0;

  return (
    <div className="rounded-lg border border-ink-700 bg-ink-950/60 p-2">
      <svg
        role="img"
        aria-label={`${ascendancyName} ascendancy topology`}
        viewBox={`${view.bounds.x} ${view.bounds.y} ${view.bounds.width} ${view.bounds.height}`}
        className="block h-auto max-h-[22rem] w-full sm:max-h-[26rem] lg:max-h-[34rem]"
        preserveAspectRatio="xMidYMid meet"
      >
        {background && view.backgroundAnchor && (
          <g opacity={0.3} aria-hidden="true" data-ascendancy-background pointerEvents="none">
            <svg
              x={view.backgroundAnchor.x - background.width / 2}
              y={view.backgroundAnchor.y - background.height / 2}
              width={background.width}
              height={background.height}
              viewBox={`0 0 ${background.frame.width} ${background.frame.height}`}
              preserveAspectRatio="none"
              overflow="hidden"
            >
              <image
                href={background.frame.href}
                x={-background.frame.x}
                y={-background.frame.y}
                width={background.frame.sheetWidth}
                height={background.frame.sheetHeight}
                preserveAspectRatio="none"
              />
            </svg>
          </g>
        )}
        {view.edges.map(([from, to]) => {
          const a = view.byId.get(from)!;
          const b = view.byId.get(to)!;
          const chosen = view.selected.has(from) && view.selected.has(to);
          const line = trimConnectionToNodes(
            { x: a.x, y: a.y },
            { x: b.x, y: b.y },
            nodeDiameter(a, ascendancyName) / 2,
            nodeDiameter(b, ascendancyName) / 2,
          );
          if (!line) return null;
          return (
            <g key={`${from}-${to}`} fill="none">
              <line
                x1={line.from.x}
                y1={line.from.y}
                x2={line.to.x}
                y2={line.to.y}
                stroke={TREE_CONNECTION.active.casingColor}
                strokeWidth={TREE_CONNECTION.active.casingWidth}
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={line.from.x}
                y1={line.from.y}
                x2={line.to.x}
                y2={line.to.y}
                stroke={chosen
                  ? TREE_CONNECTION.colors.ascendancyAllocated
                  : TREE_CONNECTION.inactive.color}
                strokeOpacity={chosen
                  ? TREE_CONNECTION.active.opacity
                  : TREE_CONNECTION.inactive.opacity}
                strokeWidth={chosen
                  ? TREE_CONNECTION.active.coreWidth
                  : TREE_CONNECTION.inactive.width}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
        {view.nodes.map((node) => {
          const chosen = view.selected.has(node.id);
          const diameter = nodeDiameter(node, ascendancyName);
          const frame = artwork(node.id, chosen);
          const label = `${node.name}${chosen ? ', allocated at this step' : ', not allocated at this step'}${node.stats?.length ? ` — ${node.stats.join(', ')}` : ''}`;
          return (
            <g
              key={node.id}
              data-node-id={node.id}
              data-node-type={node.keystone ? 'keystone' : node.notable ? 'notable' : 'small'}
              data-selected={chosen ? 'true' : 'false'}
              tabIndex={0}
              role="img"
              aria-label={label}
              opacity={chosen ? 1 : 0.72}
              className="cursor-pointer"
              onPointerEnter={(event) => setTooltip({
                node,
                x: event.clientX,
                y: event.clientY,
              })}
              onPointerMove={(event) => setTooltip({
                node,
                x: event.clientX,
                y: event.clientY,
              })}
              onPointerLeave={() => setTooltip(null)}
              onFocus={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setTooltip({ node, x: rect.left + rect.width / 2, y: rect.top });
              }}
              onBlur={() => setTooltip(null)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setTooltip(null);
              }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={nodeHitRadius(node, ascendancyName)}
                fill="transparent"
                pointerEvents="all"
                data-node-hit="true"
                aria-hidden="true"
              />
              {frame && (
                <TreeSprite
                  frame={frame}
                  centerX={node.x}
                  centerY={node.y}
                  displayWidth={diameter}
                  displayHeight={diameter}
                />
              )}
              {!frame && (node.keystone ? (
                <polygon
                  points={`${node.x},${node.y - diameter * 0.36} ${node.x + diameter * 0.36},${node.y - diameter * 0.15} ${node.x + diameter * 0.36},${node.y + diameter * 0.15} ${node.x},${node.y + diameter * 0.36} ${node.x - diameter * 0.36},${node.y + diameter * 0.15} ${node.x - diameter * 0.36},${node.y - diameter * 0.15}`}
                  fill={chosen ? '#382d18' : '#151a21'}
                  stroke={chosen ? '#fff0bd' : '#5a6472'}
                  strokeWidth={chosen ? 2.4 : 1.6}
                  vectorEffect="non-scaling-stroke"
                  data-node-frame="keystone"
                />
              ) : node.notable ? (
                <rect
                  x={node.x - diameter * 0.38}
                  y={node.y - diameter * 0.38}
                  width={diameter * 0.76}
                  height={diameter * 0.76}
                  rx={diameter * 0.17}
                  fill={chosen ? '#382d18' : '#151a21'}
                  stroke={chosen ? '#fff0bd' : '#5a6472'}
                  strokeWidth={chosen ? 2.4 : 1.6}
                  vectorEffect="non-scaling-stroke"
                  data-node-frame="notable"
                />
              ) : (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={diameter * 0.28}
                  fill={chosen ? '#e5be68' : '#252d37'}
                  stroke={chosen ? '#fff0bd' : '#697382'}
                  strokeWidth={chosen ? 2 : 1.4}
                  vectorEffect="non-scaling-stroke"
                  data-node-frame="small"
                />
              ))}
              {chosen && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={diameter * 0.46}
                  fill="none"
                  stroke={TREE_CONNECTION.colors.ascendancyAllocated}
                  strokeWidth="1.25"
                  vectorEffect="non-scaling-stroke"
                  aria-hidden="true"
                />
              )}
            </g>
          );
        })}
      </svg>
      {tooltip && (
        <div
          className="pointer-events-none fixed z-50 w-72 rounded-lg border border-ink-600 bg-ink-900/95 p-3 text-xs shadow-xl"
          style={{ left: tooltipLeft, top: tooltipTop }}
        >
          <p className="font-semibold text-gold-300">
            {tooltip.node.name || `Node ${tooltip.node.id}`}
          </p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-zinc-400">
            {nodeKind(tooltip.node, ascendancyName)}
            {view.selected.has(tooltip.node.id)
              ? ' · allocated'
              : ' · not allocated'}
          </p>
          {tooltip.node.stats?.length ? (
            <ul className="mt-2 space-y-1 text-zinc-300">
              {tooltip.node.stats.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-zinc-400">No stats recorded for this node.</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-ink-800 px-1 pt-2 text-[10px] text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e5be68]" /> allocated
        </span>
        <span>{view.selected.size} ascendancy nodes at this step</span>
      </div>
    </div>
  );
}
