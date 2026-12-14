import { useEffect, useId, useState } from 'react';
import type { CSSProperties } from 'react';
import type { AscendancyPoint } from '../../core/builds/types.ts';
import { getFullAscendancy, type FullAscendancyNode } from '../../compiled-data/ascendancies-full.ts';
import { LAB_MILESTONES } from './labs.ts';
import TreeSprite from '../assets/TreeSprite.tsx';
import {
  useOfficialAscendancyPortrait,
  useOfficialPoe1AscendancyArt,
  useOfficialPoe1AscendancyTopology,
  type OfficialPoe1AscendancyTopology,
} from '../assets/official-tree-artwork.ts';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';
import poe1AscendancyNodeIds from '../assets/poe1-ascendancy-node-ids.json';
import { trimConnectionToNodes, TREE_CONNECTION } from '../tree-connection-style.ts';
import { ascendancyPathIds } from './ascendancy-paths.ts';

function shortLabel(node: FullAscendancyNode): string {
  if (node.notable) return node.name;
  if (node.name.includes(',')) return node.name.split(',').slice(1).join(',').trim();
  return node.name.replace(/^Minion Damage and /, 'Minion ');
}

function position(radius: number, angle: number): CSSProperties {
  const radians = (angle * Math.PI) / 180;
  return {
    left: `${50 + radius * Math.cos(radians)}%`,
    top: `${50 + radius * Math.sin(radians)}%`,
  };
}

function OfficialAscendancyGraph({
  ascendancy,
  selected,
  selectedNodeIds,
  topology,
  art,
  portrait,
  ascendancyId,
}: {
  ascendancy: NonNullable<ReturnType<typeof getFullAscendancy>>;
  ascendancyId: string;
  selected: AscendancyPoint[];
  selectedNodeIds: readonly number[];
  topology?: OfficialPoe1AscendancyTopology;
  art?: (nodeId: number | string, allocated: boolean) => TreeSpriteFrame | undefined;
  portrait?: TreeSpriteFrame;
}) {
  const [tooltip, setTooltip] = useState<{
    node: OfficialPoe1AscendancyTopology['nodes'][number];
    x: number;
    y: number;
  } | null>(null);
  const clipPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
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
  if (!topology?.nodes.length) return null;
  const bySkill = new Map(topology.nodes.map((node) => [node.id, node]));
  const selectedIds = new Set(selectedNodeIds.filter((id) => bySkill.has(id)));
  const hasExactPath = selectedNodeIds.length > 0;
  const labBySkill = new Map<number, number>();
  const unresolved: string[] = [];
  const mapping = poe1AscendancyNodeIds.ascendancies as Record<string, Record<string, number>>;
  for (const point of selected) {
    const authored = ascendancy.nodes.find((node) => node.id === point.node);
    const officialId = mapping[ascendancyId]?.[point.node];
    const node = officialId === undefined
      ? undefined
      : topology.nodes.find((candidate) =>
        candidate.id === officialId && candidate.name === authored?.name);
    if (hasExactPath) {
      // An authored minor-node slug can map to a same-named node on another
      // branch. Use the exact allocated node when it is unambiguous.
      const candidates = topology.nodes.filter((candidate) =>
        selectedIds.has(candidate.id) && candidate.name === authored?.name);
      const allocated = node && selectedIds.has(node.id)
        ? node
        : candidates.length === 1 ? candidates[0] : undefined;
      if (allocated) labBySkill.set(allocated.id, point.lab);
    } else if (node) {
      selectedIds.add(node.id);
      labBySkill.set(node.id, point.lab);
    } else {
      unresolved.push(point.node);
    }
  }
  // Exact checkpoint paths are authoritative. Duplicate-name minor nodes can
  // otherwise light a second branch. Only infer paths for unmeasured steps.
  const startId = topology.startId
    ?? topology.nodes.find((node) => node.name === ascendancy.name)?.id;
  if (startId !== undefined) {
    if (hasExactPath) selectedIds.add(startId);
    else for (const id of ascendancyPathIds(topology.edges, startId, [...labBySkill.keys()])) {
      selectedIds.add(id);
    }
  }
  const positions = topology.nodes;
  const backgrounds = topology.backgrounds ?? [];
  // The ascendancy class art is the correct backdrop. The group-frame atlas is
  // a passive-tree asset and stays only as a fallback for alt ascendancies.
  const portraitRadius = portrait ? portrait.width : 0;
  const center = topology.center
    ?? (portraitRadius > 0
      ? {
        x: (Math.min(...positions.map((node) => node.x)) + Math.max(...positions.map((node) => node.x))) / 2,
        y: (Math.min(...positions.map((node) => node.y)) + Math.max(...positions.map((node) => node.y))) / 2,
      }
      : undefined);
  // A half image is only the top half of the group frame; the mirrored copy
  // completes it below the group centre. Include both halves in the viewBox so
  // the backdrop is not clipped by the node bounds.
  const backgroundBounds = portrait
    ? []
    : backgrounds.map((background) => {
      const halfHeight = background.half
        ? background.frame.height * 2
        : background.frame.height;
      return {
        minX: background.x - background.frame.width,
        maxX: background.x + background.frame.width,
        minY: background.y - halfHeight,
        maxY: background.y + halfHeight,
      };
    });
  const portraitBounds = portrait && center
    ? [{
      minX: center.x - portraitRadius,
      maxX: center.x + portraitRadius,
      minY: center.y - portraitRadius,
      maxY: center.y + portraitRadius,
    }]
    : [];
  const minX = Math.min(
    ...positions.map((node) => node.x),
    ...backgroundBounds.map((b) => b.minX),
    ...portraitBounds.map((b) => b.minX),
  );
  const maxX = Math.max(
    ...positions.map((node) => node.x),
    ...backgroundBounds.map((b) => b.maxX),
    ...portraitBounds.map((b) => b.maxX),
  );
  const minY = Math.min(
    ...positions.map((node) => node.y),
    ...backgroundBounds.map((b) => b.minY),
    ...portraitBounds.map((b) => b.minY),
  );
  const maxY = Math.max(
    ...positions.map((node) => node.y),
    ...backgroundBounds.map((b) => b.maxY),
    ...portraitBounds.map((b) => b.maxY),
  );
  const pad = Math.max(maxX - minX, maxY - minY, 1) * 0.04;
  const tooltipLeft = tooltip ? Math.max(8, Math.min(tooltip.x + 14, window.innerWidth - 320)) : 0;
  const tooltipTop = tooltip ? Math.max(8, Math.min(tooltip.y + 14, window.innerHeight - 220)) : 0;
  return (
    <div className="relative mt-3 overflow-hidden rounded-lg border border-ink-800 bg-ink-950/60">
      <svg
        role="img"
        aria-label={`${ascendancy.name} official ascendancy topology`}
        viewBox={`${minX - pad} ${minY - pad} ${Math.max(maxX - minX, 1) + pad * 2} ${Math.max(maxY - minY, 1) + pad * 2}`}
        className="block h-auto w-full"
      >
        <defs>
          {backgrounds.map((background, index) => (
            <clipPath key={`clip-${index}`} id={`${clipPrefix}-${index}`}>
              <circle
                cx={background.x}
                cy={background.y}
                r={Math.min(
                  background.frame.width,
                  background.half ? background.frame.height * 2 : background.frame.height,
                )}
              />
            </clipPath>
          ))}
          {portrait && center && (
            <clipPath id={`${clipPrefix}-portrait`}>
              <circle cx={center.x} cy={center.y} r={portraitRadius} />
            </clipPath>
          )}
        </defs>
        {portrait && center && (
          <g
            clipPath={`url(#${clipPrefix}-portrait)`}
            opacity={0.72}
            data-ascendancy-background="portrait"
            aria-hidden="true"
            pointerEvents="none"
          >
            <svg
              x={center.x - portraitRadius}
              y={center.y - portraitRadius}
              width={portraitRadius * 2}
              height={portraitRadius * 2}
              viewBox={`0 0 ${portrait.width} ${portrait.height}`}
              preserveAspectRatio="none"
              overflow="hidden"
            >
              <image
                href={portrait.href}
                x={-portrait.x}
                y={-portrait.y}
                width={portrait.sheetWidth}
                height={portrait.sheetHeight}
                preserveAspectRatio="none"
              />
            </svg>
          </g>
        )}
        {!portrait && backgrounds.map((background, index) => {
          // Alt ascendancies have no class art; keep their group frames as the
          // only backdrop. The export ships them at 0.5 scale, so one atlas
          // pixel is two tree units.
          const { frame } = background;
          const width = frame.width * 2;
          const height = frame.height * 2;
          const x = background.x - width / 2;
          // A half image is the top half of a frame whose group centre is at
          // its bottom edge; a full image is centred on the group.
          const y = background.half ? background.y - height : background.y - height / 2;
          const sprite = (
            <svg
              x={x}
              y={y}
              width={width}
              height={height}
              viewBox={`0 0 ${frame.width} ${frame.height}`}
              preserveAspectRatio="none"
              overflow="hidden"
            >
              <image
                href={frame.href}
                x={-frame.x}
                y={-frame.y}
                width={frame.sheetWidth}
                height={frame.sheetHeight}
                preserveAspectRatio="none"
              />
            </svg>
          );
          return (
            <g
              key={`background-${index}`}
              opacity={0.55}
              clipPath={`url(#${clipPrefix}-${index})`}
              data-group-background={background.half ? 'half' : 'full'}
              aria-hidden="true"
              pointerEvents="none"
            >
              {sprite}
              {background.half && (
                // Reflect the same sprite about the group centre to complete it.
                <g transform={`translate(0 ${background.y * 2}) scale(1 -1)`}>{sprite}</g>
              )}
            </g>
          );
        })}
        {topology.edges.map(([from, to]) => {
          const a = bySkill.get(from);
          const b = bySkill.get(to);
          if (!a || !b) return null;
          const chosen = selectedIds.has(from) && selectedIds.has(to);
          const line = trimConnectionToNodes(
            { x: a.x, y: a.y },
            { x: b.x, y: b.y },
            a.keystone ? 27 : a.notable ? 24 : 17,
            b.keystone ? 27 : b.notable ? 24 : 17,
          );
          if (!line) return null;
          return (
            <g key={`${from}-${to}`} fill="none" vectorEffect="non-scaling-stroke">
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
                stroke={chosen ? TREE_CONNECTION.colors.ascendancyAllocated : TREE_CONNECTION.inactive.color}
                strokeOpacity={chosen ? TREE_CONNECTION.active.opacity : TREE_CONNECTION.inactive.opacity}
                strokeWidth={chosen ? TREE_CONNECTION.active.coreWidth : TREE_CONNECTION.inactive.width}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
        {positions.map((node) => {
          const chosen = selectedIds.has(node.id);
          const diameter = node.keystone ? 54 : node.notable ? 48 : 34;
          const frame = art?.(node.id, chosen);
          return (
            <g
              key={node.id}
              data-node-id={node.id}
              data-node-type={node.keystone ? 'keystone' : node.notable ? 'notable' : 'small'}
              data-selected={chosen ? 'true' : 'false'}
              tabIndex={0}
              role="img"
              aria-label={`${node.name}${chosen ? ', allocated at this checkpoint' : ', not allocated at this checkpoint'}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''}`}
              opacity={chosen ? 1 : 0.5}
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
              {/* Transparent hit target: the art layer ignores pointer events,
                  so without this only selected fallback shapes opened a tooltip. */}
              <circle
                cx={node.x}
                cy={node.y}
                r={diameter * 0.8}
                fill="transparent"
                data-node-hit="true"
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
                <>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={diameter * 0.82}
                    fill="none"
                    stroke="#f4dca0"
                    strokeWidth="2.5"
                    opacity="0.95"
                    vectorEffect="non-scaling-stroke"
                    aria-hidden="true"
                  />
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={diameter * 0.96}
                    fill="none"
                    stroke="#e5be68"
                    strokeWidth="1"
                    opacity="0.55"
                    vectorEffect="non-scaling-stroke"
                    aria-hidden="true"
                  />
                </>
              )}
              {chosen && labBySkill.has(node.id) && (
                <g
                  transform={`translate(${node.x} ${node.y + diameter * 0.78})`}
                  aria-hidden="true"
                >
                  <rect
                    x={-14}
                    y={-8}
                    width={28}
                    height={15}
                    rx={7.5}
                    fill="#0b0e14"
                    stroke="#e5be68"
                    strokeWidth="1"
                  />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#f4dca0"
                  >
                    L{labBySkill.get(node.id)}
                  </text>
                </g>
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
            {tooltip.node.keystone
              ? 'Keystone'
              : tooltip.node.notable
                ? 'Notable'
                : 'Passive'}
            {selectedIds.has(tooltip.node.id)
              ? ' · allocated'
              : ' · not allocated'}
          </p>
          {tooltip.node.stats.length ? (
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
      <p className="px-3 pb-2 text-[10px] leading-relaxed text-zinc-400">
        Node positions and connections come from the pinned PoE 1 export, with
        the ascendancy class art behind the nodes when the export is available.
        Selected notables use their gold ascendancy frame and lab badge; the
        exact path nodes and connections use the measured checkpoint allocation
        IDs. Neutral node frames remain the fallback when the export is
        unavailable.
        {unresolved.length > 0 && ` Unresolved authored IDs: ${unresolved.join(', ')}.`}
      </p>
    </div>
  );
}

/**
 * The whole ascendancy, not just the four points the build takes: notables on
 * the outer ring, the small path passives inside, the chosen notables lit gold
 * with their lab badge. The effects are in the node tooltips and the list below.
 */
export default function AscendancyPanelPoe1({
  ascendancyId,
  selected,
  selectedNodeIds = [],
}: {
  ascendancyId: string;
  selected: AscendancyPoint[];
  selectedNodeIds?: readonly number[];
}) {
  const ascendancy = getFullAscendancy(ascendancyId);
  const portrait = useOfficialAscendancyPortrait(ascendancy?.name ?? '');
  const topology = useOfficialPoe1AscendancyTopology(ascendancy?.name ?? '');
  const treeArt = useOfficialPoe1AscendancyArt(ascendancy?.name ?? '');
  if (!ascendancy) {
    return <p className="text-sm text-zinc-400">No ascendancy data for {ascendancyId}.</p>;
  }
  const chosen = new Map(selected.map((point) => [point.node, point]));
  const notables = ascendancy.nodes.filter((node) => node.notable);
  const small = ascendancy.nodes.filter((node) => !node.notable);

  return (
    <div>
      {topology?.nodes.length ? (
        <OfficialAscendancyGraph
          ascendancy={ascendancy}
          ascendancyId={ascendancyId}
          selected={selected}
          selectedNodeIds={selectedNodeIds}
          topology={topology}
          art={treeArt}
          portrait={portrait}
        />
      ) : <div
        className="relative mx-auto aspect-square w-full max-w-[28rem] overflow-hidden rounded-full border border-[#4a3f27]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 45%, rgba(91, 74, 40, 0.28), transparent 58%), radial-gradient(circle at 50% 50%, #121720 0%, #090c12 72%)',
        }}
      >
        <div className="absolute inset-[7%] rounded-full border border-[#3a3529]" />
        <div className="absolute inset-[21%] rounded-full border border-[#2d2a22]" />
        <div className="absolute inset-[34%] rounded-full border border-[#2d2a22]" />
        <div className="absolute inset-0 flex items-center justify-center">
          {portrait && (
            <svg
              className="pointer-events-none absolute inset-[20%] h-[60%] w-[60%] opacity-35"
              viewBox={`${portrait.x} ${portrait.y} ${portrait.width} ${portrait.height}`}
              aria-hidden="true"
            >
              <image
                href={portrait.href}
                x={0}
                y={0}
                width={portrait.sheetWidth}
                height={portrait.sheetHeight}
              />
            </svg>
          )}
          <div className="text-center">
            <p className="text-[9px] uppercase tracking-[0.24em] text-[#8d7a4c]">
              {ascendancy.class}
            </p>
            <p className="mt-1 text-sm font-semibold text-gold-200">{ascendancy.name}</p>
            <p className="text-[10px] text-zinc-400">
              {notables.length} notables · {small.length} path nodes
            </p>
          </div>
        </div>

        {notables.map((node, index) => {
          const point = chosen.get(node.id);
          return (
            <div
              key={node.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={position(34, -90 + (index * 360) / notables.length)}
              data-node-type="notable"
              data-selected={point ? 'true' : 'false'}
              tabIndex={0}
              role="img"
              aria-label={`${node.name}${point ? `, allocated at lab ${point.lab}` : ', not allocated at this checkpoint'} — ${node.effect.join(', ')}`}
              title={`${node.name}${point ? ` · lab ${point.lab}` : ''}\n${node.effect.join('\n')}`}
            >
              <div
                className={`relative flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-xl border-2 px-1 text-center text-[8px] leading-tight transition-colors sm:h-[5rem] sm:w-[5rem] ${
                  point
                    ? 'border-gold-300 bg-gold-400/20 text-gold-100 shadow-[0_0_18px_rgba(224,192,112,0.35)]'
                    : 'border-[#45402f] bg-[#0b0e14]/90 text-zinc-400 opacity-65'
                }`}
              >
                <span className="max-h-[3.8rem] overflow-hidden break-words">{shortLabel(node)}</span>
                {point && (
                  <span className="absolute -bottom-1 rounded-full border border-ink-600 bg-ink-950 px-1 py-0.5 text-[7px] uppercase tracking-wide text-gold-300">
                    L{point.lab}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {small.map((node, index) => (
          <div
            key={node.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={position(22, -90 + (index * 360) / small.length + 36)}
            data-node-type="small"
            data-selected={chosen.has(node.id) ? 'true' : 'false'}
            tabIndex={0}
            role="img"
            aria-label={`${node.name}${chosen.has(node.id) ? ', allocated at this checkpoint' : ', not allocated at this checkpoint'} — ${node.effect.join(', ')}`}
            title={`${node.name}\n${node.effect.join('\n')}`}
          >
            <div className={`flex h-12 w-12 items-center justify-center rounded-full border px-0.5 text-center text-[6px] leading-tight ${
              chosen.has(node.id)
                ? 'border-gold-300 bg-gold-400/20 text-gold-100'
                : 'border-[#3f3a2d] bg-[#0b0e14]/90 text-zinc-400 opacity-60'
            }`}>
              <span className="max-h-[2.4rem] overflow-hidden break-words">{shortLabel(node)}</span>
            </div>
          </div>
        ))}
      </div>}
      {!topology?.nodes.length && (
        <p className="mt-2 text-[10px] leading-relaxed text-zinc-400">
          Neutral node overview only: canonical positions and connections are not included in the public fallback.
          The pinned official topology and sprites are used whenever the export is available.
        </p>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {LAB_MILESTONES.map((milestone) => {
          const points = selected.filter((entry) => entry.lab === milestone.lab);
          const nodes = points
            .map((entry) => ascendancy.nodes.find((node) => node.id === entry.node))
            .filter((node): node is FullAscendancyNode => Boolean(node));
          const notable = nodes.find((node) => node.notable) ?? nodes[0];
          const partners = nodes.filter((node) => node !== notable);
          const firstIndex = points.length > 0 ? selected.indexOf(points[0]) + 1 : null;
          const lastIndex = points.length > 0 ? selected.indexOf(points.at(-1)!) + 1 : null;
          const pointLabel = firstIndex === null
            ? milestone.name
            : lastIndex !== null && lastIndex > firstIndex
              ? `point ${firstIndex}–${lastIndex}`
              : `point ${firstIndex}`;
          return (
            <div
              key={milestone.lab}
              className="flex flex-col rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] uppercase tracking-[0.14em] text-gold-300">
                  {pointLabel}
                </span>
                <span className="text-[10px] text-zinc-400">
                  {milestone.name} · level ~{milestone.level}
                </span>
              </div>
              <span className="mt-0.5 text-[11px] font-medium text-zinc-300">
                {notable ? notable.name : 'No notable taken yet'}
              </span>
              {partners.length > 0 && (
                <span className="text-[10px] leading-snug text-zinc-400">
                  with {partners.map((node) => node.name).join(', ')}
                </span>
              )}
              {notable && (
                <ul className="mt-1 space-y-0.5 text-[10px] leading-snug text-zinc-400">
                  {notable.effect.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <details className="mt-3 rounded-lg border border-ink-700 bg-ink-900/30 px-3 py-2">
        <summary className="cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-300">
          All nodes and effects
        </summary>
        <ul className="mt-2 grid gap-1.5 text-[11px] sm:grid-cols-2">
          {ascendancy.nodes.map((node) => {
            const point = chosen.get(node.id);
            return (
              <li key={node.id} className={point ? 'text-gold-200' : 'text-zinc-400'}>
                <span className="font-medium">{node.name}</span>
                <span className="ml-1 text-[9px] uppercase tracking-wide text-zinc-400">
                  {node.notable ? 'notable' : 'path'}
                  {point ? ` · lab ${point.lab}` : ''}
                </span>
                <span className="mt-0.5 block leading-snug text-zinc-400">
                  {node.effect.join(' · ')}
                </span>
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}
