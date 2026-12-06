import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Tooltip from '../Tooltip.tsx';
import { stepRoute, type StepRoute } from '../../core/builds/tree-route.ts';
import TreeRouteList, { limbColour } from '../build/TreeRouteList.tsx';
import TreeSprite, { type TreeSpriteFrame } from '../assets/TreeSprite.tsx';
import {
  applyPoe2ExportGeometry,
  buildPoe2AscendancyTopology,
  loadLocalPoe2PassiveExport,
  useOfficialTreeArtwork,
} from '../assets/officialTreeArtwork.ts';
import {
  centerTreeView,
  fitTreeView,
  panTreeView,
  treeBounds,
  treeFocalPoint,
  zoomTreeView,
  type Poe2TreeView,
} from './treeView.ts';
import { trimConnectionToNodes, TREE_CONNECTION } from '../treeConnectionStyle.ts';
import { poe2NodeArtworkSize } from './nodeArtworkSize.ts';

interface TreeNodeGeometry {
  id: string;
  x: number | null;
  y: number | null;
  name: string;
  ascendancyName?: string | null;
  stats: readonly string[];
  notable: boolean;
  keystone: boolean;
  classesStart?: readonly string[];
  connections?: readonly string[];
}

interface TreeGeometry {
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  nodes: readonly TreeNodeGeometry[];
  edges: readonly (readonly [string, string])[];
  unpositionedNodes: readonly { id: string; name: string }[];
}

const spriteImages = new Map<string, Promise<HTMLImageElement | null>>();

function loadSpriteImage(url: string): Promise<HTMLImageElement | null> {
  let pending = spriteImages.get(url);
  if (!pending) {
    pending = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = url;
    });
    spriteImages.set(url, pending);
  }
  return pending;
}

export interface WeaponSetAssignment {
  weaponSet: 1 | 2;
  nodeIds: readonly number[];
}

export type WeaponSetClassification = 'set-1' | 'set-2' | 'both';

export function classifyWeaponSetAssignments(
  assignments: readonly WeaponSetAssignment[],
): ReadonlyMap<string, WeaponSetClassification> {
  const sets = new Map<string, Set<1 | 2>>();
  for (const assignment of assignments) {
    for (const id of assignment.nodeIds) {
      const key = String(id);
      const membership = sets.get(key) ?? new Set<1 | 2>();
      membership.add(assignment.weaponSet);
      sets.set(key, membership);
    }
  }
  return new Map([...sets].map(([id, membership]) => [
    id,
    membership.size === 2 ? 'both' : membership.has(1) ? 'set-1' : 'set-2',
  ]));
}

export function WeaponSetLegend() {
  return (
    <div role="group" aria-label="Weapon set assignment legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-sky-400 align-middle" />Set 1 · solid outline</span>
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-dashed border-purple-400 align-middle" />Set 2 · dashed outline</span>
      <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-dotted border-amber-300 align-middle" />Both · dotted outline</span>
    </div>
  );
}

export function StageLegend({ comparison }: { comparison: boolean }) {
  return (
    <div role="group" aria-label="Allocation stage legend" className="flex flex-wrap gap-3 text-xs text-zinc-300">
      {comparison ? (
        <>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-emerald-400 align-middle" />New</span>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-amber-400 align-middle" />Retained</span>
          <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-rose-400 align-middle" />Refunded</span>
        </>
      ) : (
        <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-amber-400 align-middle" />Allocated</span>
      )}
    </div>
  );
}

export function isAscendancyNode(node: Pick<TreeNodeGeometry, 'ascendancyName'>): boolean {
  return Boolean(node.ascendancyName);
}

export function passiveTreeGeometry(geometry: TreeGeometry): TreeGeometry {
  const nodes = geometry.nodes.filter((node) => !isAscendancyNode(node));
  const ids = new Set(nodes.map((node) => node.id));
  const positioned = nodes.filter((node) => node.x !== null && node.y !== null);
  const xs = positioned.map((node) => node.x!);
  const ys = positioned.map((node) => node.y!);
  return {
    ...geometry,
    nodes,
    edges: geometry.edges.filter(([from, to]) => ids.has(from) && ids.has(to)),
    bounds: positioned.length > 0
      ? {
        minX: Math.min(...xs),
        minY: Math.min(...ys),
        maxX: Math.max(...xs),
        maxY: Math.max(...ys),
      }
      : { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

type AllocationStatus = 'allocated' | 'unallocated' | 'new' | 'retained' | 'refunded';

function allocationStatus(
  id: string,
  allocated: ReadonlySet<string>,
  previous: ReadonlySet<string>,
  comparing: boolean,
): AllocationStatus {
  if (!comparing) return allocated.has(id) ? 'allocated' : 'unallocated';
  if (allocated.has(id)) return previous.has(id) ? 'retained' : 'new';
  return previous.has(id) ? 'refunded' : 'unallocated';
}

function describeTreeNode(
  node: TreeNodeGeometry,
  allocated: ReadonlySet<string>,
  previous: ReadonlySet<string>,
  comparing: boolean,
  weaponSetByNode: ReadonlyMap<string, WeaponSetClassification>,
): string {
  const status = allocationStatus(node.id, allocated, previous, comparing);
  const stage = status === 'new' ? 'new allocation'
    : status === 'retained' ? 'allocated at both stages'
      : status === 'refunded' ? 'refunded'
        : status === 'allocated' ? 'allocated at this checkpoint'
          : comparing ? 'not allocated at either stage' : 'not allocated';
  const membership = weaponSetByNode.get(node.id);
  const setLabel = membership === 'both' ? 'weapon sets 1 and 2'
    : membership === 'set-1' ? 'weapon set 1'
      : membership === 'set-2' ? 'weapon set 2' : '';
  return `${node.name}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''} (${stage})${node.ascendancyName ? ` (ascendancy node: ${node.ascendancyName})` : ''}${setLabel ? ` (${setLabel})` : ''}`;
}

export function passiveNodeClassification(node: Pick<TreeNodeGeometry, 'keystone' | 'notable'>): string {
  if (node.keystone) return 'Keystone';
  if (node.notable) return 'Notable';
  // The pinned geometry records positive Keystone/Notable flags, but does not
  // distinguish small passives from mastery, class-start, or other special
  // nodes. Use a neutral label unless the source supplies explicit evidence.
  return 'Passive node';
}

export function AscendancyLegendMarker() {
  return (
    <span>
      <i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rotate-45 border-2 border-amber-200 align-middle" />
      Ascendancy node
    </span>
  );
}

/** Pinned PoB2 ascendancy nodes with checkpoint-selected nodes highlighted. */
export function Poe2AscendancyPanel({
  ascendancy,
  checkpointId,
  selectedNodeIds = [],
  order,
  awardAvailability = 'unknown',
  pointCap = 8,
}: {
  ascendancy: string;
  checkpointId?: string;
  selectedNodeIds?: readonly (number | string)[];
  /** Authored spending order, as PoB2 node ids. */
  order?: readonly string[];
  awardAvailability?: 'established' | 'unknown';
  pointCap?: number;
}) {
  const treeArt = useOfficialTreeArtwork('poe2-passive');
  const [nodes, setNodes] = useState<readonly TreeNodeGeometry[]>();
  const [edges, setEdges] = useState<TreeGeometry['edges']>([]);
  const [loadError, setLoadError] = useState(false);
  const [officialTopology, setOfficialTopology] = useState(false);
  useEffect(() => {
    let active = true;
    setNodes(undefined);
    setEdges([]);
    setLoadError(false);
    setOfficialTopology(false);
    const official = loadLocalPoe2PassiveExport();
    if (official) {
      void official.then((data) => {
        if (!active) return;
        const topology = buildPoe2AscendancyTopology(data, ascendancy);
        setNodes(topology.nodes);
        setEdges(topology.edges);
        setOfficialTopology(true);
      }, () => {
        if (active) setLoadError(true);
      });
      return () => { active = false; };
    }
    void loadGeometry().then((geometry) => {
      if (active) {
        const ascendancyNodes = geometry.nodes.filter((node) => node.ascendancyName === ascendancy);
        const ids = new Set(ascendancyNodes.map((node) => node.id));
        setNodes(ascendancyNodes);
        setEdges(geometry.edges.filter(([from, to]) => ids.has(from) && ids.has(to)));
      }
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [ascendancy]);
  const allocationKnown = selectedNodeIds !== undefined;
  const selected = useMemo(() => new Set((selectedNodeIds ?? []).map(String)), [selectedNodeIds]);
  // The ascendancy start node carries the ascending class name; it is a route
  // marker, not a spent ascendancy point.
  const start = (nodes ?? []).find((node) =>
    node.name === ascendancy && !node.notable && node.stats.length === 0);
  const chosen = (nodes ?? []).filter((node) => selected.has(node.id) && node.id !== start?.id);
  const orderIndex = new Map((order ?? []).map((id, index) => [id, index]));
  const chosenPath = [
    ...(start ? [start.id] : []),
    ...[...chosen].sort((a, b) =>
      (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER))
      .map((node) => node.id),
  ];
  const routeEdges = new Set(chosenPath.slice(1).map((id, index) => {
    const previousId = chosenPath[index];
    return previousId < id ? `${previousId}:${id}` : `${id}:${previousId}`;
  }));
  // Duplicate names are disambiguated by the node-type label beside each name.
  const displayName = (node: TreeNodeGeometry) => node.name;
  const orderedChosen = [...chosen].sort((a, b) =>
    (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
    a.name.localeCompare(b.name));
  const orderedNodes = [...(nodes ?? [])].sort((a, b) => {
    const aRank = selected.has(a.id) && a.id !== start?.id
      ? (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER + 1;
    const bRank = selected.has(b.id) && b.id !== start?.id
      ? (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER + 1;
    return aRank - bRank || a.name.localeCompare(b.name);
  });
  const positionedNodes = (nodes ?? []).filter((node) => node.x !== null && node.y !== null);
  const bounds = positionedNodes.length > 0 ? {
    minX: Math.min(...positionedNodes.map((node) => node.x!)),
    minY: Math.min(...positionedNodes.map((node) => node.y!)),
    maxX: Math.max(...positionedNodes.map((node) => node.x!)),
    maxY: Math.max(...positionedNodes.map((node) => node.y!)),
  } : null;
  const padding = bounds ? Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.12 : 0;
  const nodesById = new Map((nodes ?? []).map((node) => [node.id, node]));
  if (loadError) return <p role="status" className="text-xs text-zinc-500">Pinned ascendancy data is unavailable.</p>;
  if (!nodes) return <p role="status" className="text-xs text-zinc-500">Loading pinned ascendancy nodes…</p>;
  if (nodes.length === 0) return <p className="text-xs text-zinc-500">No {ascendancy} node data is present in the pinned PoB2 tree.</p>;
  return (
    <div
      className="rounded-lg border border-ink-700 bg-ink-900/30 p-3"
      data-ascendancy={ascendancy}
      data-checkpoint-id={checkpointId}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-medium text-gold-200">{ascendancy}</h4>
         <span className="text-[10px] text-zinc-600">
          {allocationKnown
            ? `${chosen.length} / ${pointCap} ascendancy points allocated`
            : 'Checkpoint allocation unavailable'} · pinned{' '}
          {officialTopology ? 'official PoE 2 export' : 'PoB2 tree'}
        </span>
      </div>
      {start && (
        <p className="mt-1 text-[10px] text-zinc-600">
          {start.name} is the ascendancy start and is not counted as a spent point.{' '}
          {allocationKnown
            ? `These are the measured PoB2 allocations for checkpoint ${checkpointId ?? 'unknown'};`
            : 'No checkpoint-bound allocation evidence is available; nodes are shown neutrally.'}{' '}
          This does not assert that a trial was completed. Award availability is {awardAvailability}.
        </p>
      )}
      {orderedChosen.length > 0 && (
        <ol aria-label="Ascendancy allocation order" className="mt-2 space-y-1">
          {orderedChosen.map((node, index) => (
            <li key={node.id} className="flex gap-2 text-xs text-zinc-300">
              <span className="tabular-nums text-gold-300">{index + 1}.</span>
              <span className="min-w-0 flex-1">
                <span className="text-zinc-200">{displayName(node)}</span>
                <span className="ml-1.5 rounded bg-ink-800 px-1 py-0.5 text-[9px] uppercase tracking-wide text-zinc-500">
                  {passiveNodeClassification(node)}
                </span>
                {node.stats.length > 0 && (
                  <span className="block text-[10px] leading-snug text-zinc-500">
                    {node.stats.join('; ')}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {bounds && (
        <svg
          role="img"
          aria-label={`${ascendancy} ascendancy node connections`}
          viewBox={`${bounds.minX - padding} ${bounds.minY - padding} ${Math.max(bounds.maxX - bounds.minX, 1) + padding * 2} ${Math.max(bounds.maxY - bounds.minY, 1) + padding * 2}`}
          className="mt-2 h-48 w-full rounded border border-ink-800 bg-ink-950/30"
        >
          {edges.map(([from, to]) => {
            const a = nodesById.get(from);
            const b = nodesById.get(to);
            if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
                a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) return null;
          const allocatedEdge = routeEdges.has(from < to ? `${from}:${to}` : `${to}:${from}`);
          const line = trimConnectionToNodes(
            { x: a.x, y: a.y },
            { x: b.x, y: b.y },
            a.keystone ? 18 : a.notable ? 13 : 8,
            b.keystone ? 18 : b.notable ? 13 : 8,
          );
          if (!line) return null;
          return (
            <g key={`${from}-${to}`} fill="none" vectorEffect="non-scaling-stroke">
              {allocatedEdge && (
                <line
                  x1={line.from.x}
                  y1={line.from.y}
                  x2={line.to.x}
                  y2={line.to.y}
                  stroke={TREE_CONNECTION.active.casingColor}
                  strokeWidth={TREE_CONNECTION.active.casingWidth}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <line
                x1={line.from.x}
                y1={line.from.y}
                x2={line.to.x}
                y2={line.to.y}
                stroke={allocatedEdge ? TREE_CONNECTION.colors.ascendancyAllocated : TREE_CONNECTION.inactive.color}
                strokeOpacity={TREE_CONNECTION.inactive.opacity}
                strokeWidth={allocatedEdge ? TREE_CONNECTION.active.coreWidth : TREE_CONNECTION.inactive.width}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
          })}
          {positionedNodes.map((node) => {
            const allocated = selected.has(node.id) && node.id !== start?.id;
            const size = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) *
              (node.keystone ? 0.018 : node.notable ? 0.014 : 0.009);
            const art = treeArt?.(node.id, allocated);
            return (
              <g key={node.id}>
                {art && (
                  <TreeSprite
                    frame={art}
                    centerX={node.x!}
                    centerY={node.y!}
                    displayWidth={Math.max(art.width, size * 2.2)}
                    displayHeight={Math.max(art.height, size * 2.2)}
                  />
                )}
                <circle cx={node.x!} cy={node.y!} r={size}
                  fill={art ? 'none' : allocated ? '#d4a84f' : '#52525b'}
                  stroke={allocated ? '#fef3c7' : '#a1a1aa'}
                  strokeWidth={size * 0.25}
                  tabIndex={0}
                  role="img"
                  aria-label={`${displayName(node)}${allocated ? ', allocated at this checkpoint' : ', not allocated at this checkpoint'}${node.stats.length ? ` — ${node.stats.join(', ')}` : ''}`}>
                  <title>{displayName(node)}{node.stats.length ? ` — ${node.stats.join(', ')}` : ''}</title>
                </circle>
              </g>
            );
          })}
        </svg>
      )}
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {orderedNodes.filter((node) => node.id !== start?.id).map((node) => {
          const allocated = selected.has(node.id);
          const rank = orderIndex.get(node.id);
          return (
            <li
              key={node.id}
              data-node-id={node.id}
              data-selected={allocated ? 'true' : 'false'}
              className={`rounded border p-2 ${allocated
                ? 'border-gold-400/50 bg-gold-400/[0.07]'
                : 'border-ink-800 bg-ink-950/20 opacity-60'}`}
            >
              <p className={`text-xs ${allocated ? 'text-gold-100' : 'text-zinc-400'}`}>
                {allocated && rank !== undefined && (
                  <span className="mr-1.5 tabular-nums text-gold-300">{rank + 1}.</span>
                )}
                {displayName(node)}
                <span className="ml-1.5 text-[9px] uppercase tracking-wide text-zinc-500">
                  {passiveNodeClassification(node)}
                </span>
              </p>
              {node.stats.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-[10px] leading-snug text-zinc-500">
                  {node.stats.map((stat) => <li key={stat}>{stat}</li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[10px] text-zinc-600">
        Highlighted nodes are the recorded allocation for this checkpoint. The display does not infer trial completion or gameplay effects beyond pinned node text.
      </p>
    </div>
  );
}

let geometryPromise: Promise<TreeGeometry> | undefined;

function loadGeometry(): Promise<TreeGeometry> {
  geometryPromise ??= import('../../generated/poe2/tree-geometry.json')
    .then((module) => module.default as unknown as TreeGeometry);
  return geometryPromise;
}

export default function Poe2TreeThumbnail({
  nodes,
  label,
  previousNodes,
  weaponSetAssignments,
  onSettled,
  treeArt,
}: {
  nodes: readonly string[];
  label: string;
  previousNodes?: readonly string[];
  weaponSetAssignments?: readonly WeaponSetAssignment[];
  onSettled?: () => void;
  /** Optional opt-in local tree art; omitted in production and by default. */
  treeArt?: (nodeId: string, allocated: boolean) => TreeSpriteFrame | undefined;
}) {
  const [geometry, setGeometry] = useState<TreeGeometry>();
  const [loadError, setLoadError] = useState(false);
  const [view, setView] = useState<Poe2TreeView | null>(null);
  const allocated = useMemo(() => new Set(nodes), [nodes]);
  const previous = useMemo(() => new Set(previousNodes ?? []), [previousNodes]);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const weaponSetByNode = useMemo(
    () => classifyWeaponSetAssignments(weaponSetAssignments ?? []),
    [weaponSetAssignments],
  );
  const [routeHovered, setRouteHovered] = useState<number | null>(null);
  const [routePinned, setRoutePinned] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const official = loadLocalPoe2PassiveExport();
    void Promise.all([
      loadGeometry(),
      official?.catch(() => undefined) ?? Promise.resolve(undefined),
    ]).then(
      ([data, exportData]) => {
        if (active) {
          const resolved = exportData ? applyPoe2ExportGeometry(exportData, data) : data;
          setGeometry(resolved);
          setView(treeBounds(passiveTreeGeometry(resolved).bounds));
        }
      },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !treeArt) return;
    const update = () => setCanvasSize({ width: svg.clientWidth, height: svg.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [geometry, treeArt]);

  const passiveGeometry = useMemo(
    () => geometry ? passiveTreeGeometry(geometry) : null,
    [geometry],
  );
  const full = useMemo(
    () => passiveGeometry ? treeBounds(passiveGeometry.bounds) : null,
    [passiveGeometry],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !full) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const factor = Math.exp(event.deltaY * 0.0015);
      setActiveNode(null);
      setView((current) => {
        if (!current) return current;
        const { fx, fy } = treeFocalPoint(current, rect, event.clientX, event.clientY);
        return zoomTreeView(current, current.w * factor, fx, fy, full);
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [geometry, full]);

  useEffect(() => {
    if (geometry || loadError) onSettled?.();
  }, [geometry, loadError, onSettled]);

  // Ascendancy trees are separate trees in-game; keep their nodes exclusively
  // in the dedicated ascendancy panel rather than duplicating them at the rim.
  const passiveNodes = useMemo(
    () => passiveGeometry?.nodes ?? [],
    [passiveGeometry],
  );
  const allNodesById = useMemo(
    () => new Map((geometry?.nodes ?? []).map((node) => [node.id, node])),
    [geometry],
  );
  const byId = useMemo(() => new Map(passiveNodes.map((node) => [node.id, node])), [passiveNodes]);
  const positioned = useMemo(
    () => passiveNodes.filter((node) => node.x !== null && node.y !== null),
    [passiveNodes],
  );
  const passiveEdges = useMemo(
    () => passiveGeometry?.edges ?? [],
    [passiveGeometry],
  );
  // Reuse the PoE 1 route derivation on the pinned PoE 2 geometry. Ascendancy
  // nodes are excluded: they are a separate tree and have no place in the
  // ordinary spending order.
  const route = useMemo<StepRoute | null>(() => {
    if (!geometry || !previousNodes?.length) return null;
    const usable = positioned.map((node) => ({
      id: Number(node.id),
      x: node.x!,
      y: node.y!,
      notable: node.notable,
      keystone: node.keystone,
      name: node.name,
      stats: node.stats,
    }));
    if (usable.some((node) => !Number.isSafeInteger(node.id))) return null;
    const usableIds = new Set(usable.map((node) => String(node.id)));
    // PoB2's exported edge list omits class-start spokes even though the pinned
    // node records retain them in `connections`. Include those connections for
    // route legality; keep the rendered edge list untouched.
    const routeEdges = new Map<string, [number, number]>();
    for (const [from, to] of geometry.edges) {
      if (!usableIds.has(from) || !usableIds.has(to)) continue;
      const a = Number(from);
      const b = Number(to);
      routeEdges.set([Math.min(a, b), Math.max(a, b)].join(':'), [a, b]);
    }
    for (const node of positioned) {
      if (!usableIds.has(node.id)) continue;
      for (const connection of node.connections ?? []) {
        if (!usableIds.has(connection)) continue;
        const a = Number(node.id);
        const b = Number(connection);
        routeEdges.set([Math.min(a, b), Math.max(a, b)].join(':'), [a, b]);
      }
    }
    return stepRoute({
      nodes: usable,
      edges: [...routeEdges.values()],
      previous: previousNodes.map(Number)
        .filter((id) => Number.isSafeInteger(id) && usableIds.has(String(id))),
      current: nodes.map(Number)
        .filter((id) => Number.isSafeInteger(id) && usableIds.has(String(id))),
    });
  }, [geometry, positioned, previousNodes, nodes]);
  const removedNodes = useMemo(() => (previousNodes ?? [])
    .filter((id) => !nodes.includes(String(id)))
    .map((id) => allNodesById.get(String(id))?.name)
    .filter((name): name is string => Boolean(name)), [previousNodes, nodes, allNodesById]);
  const unpositionedAllocated = nodes
    .filter((id) => !allNodesById.get(id)?.ascendancyName &&
      (byId.get(id)?.x == null || byId.get(id)?.y == null))
    .map((id) => ({
      id,
      name: byId.get(id)?.name ?? geometry?.unpositionedNodes.find((node) => node.id === id)?.name ?? '',
    }));
  const { minX, minY, maxX, maxY } = passiveGeometry?.bounds ?? { minX: 0, minY: 0, maxX: 1, maxY: 1 };
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const artworkNodes = useMemo(() => treeArt
    ? positioned.map((node) => {
      const frame = treeArt(node.id, allocated.has(node.id));
      return {
        node,
        frame,
        allocated: allocated.has(node.id),
        radius: Math.max(width, height) *
          (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115),
      };
    })
    : [], [positioned, treeArt, allocated, width, height]);
  const artworkUrls = useMemo(
    () => [...new Set(artworkNodes.flatMap(({ frame }) => frame
      ? [frame.href, ...(frame.overlay ? [frame.overlay.href] : [])]
      : []))],
    [artworkNodes],
  );
  const nodeFrameById = useMemo(
    () => new Map(artworkNodes.map(({ node, frame }) => [node.id, frame])),
    [artworkNodes],
  );
  const nodeRadiusById = useMemo(() => new Map(positioned.map((node) => {
    const frame = nodeFrameById.get(node.id);
    const radius = Math.max(width, height) *
      (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115);
    return [node.id, poe2NodeArtworkSize(frame, radius).radius] as const;
  })), [positioned, nodeFrameById, width, height]);
  const allocatedOrdinary = positioned.filter((node) =>
    allocated.has(node.id) && !(node.classesStart?.length));
  const allocatedNotables = allocatedOrdinary.filter((node) =>
    node.notable || node.keystone).length;
  const navigable = useMemo(
    () => positioned.filter((node) => allocated.has(node.id) || previous.has(node.id)),
    [positioned, allocated, previous],
  );
  /**
   * A numbered route entry names its payoff by its numeric tree id; the pinned
   * PoE 2 geometry keys nodes by string, so resolve that exact string id.
   * Centring keeps the zoom, marks the node and scrolls the map into view
   * without touching the checkpoint allocation or the selected step.
   */
  const focusRouteNode = useCallback((nodeId: number) => {
    const node = byId.get(String(nodeId));
    if (!node || node.x === null || node.y === null || !full) return;
    setView((current) => current
      ? centerTreeView({ x: node.x!, y: node.y! }, current, full)
      : current);
    setActiveNode(node.id);
    svgRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [byId, full]);
  const active = positioned.find((node) => node.id === activeNode);
  const tooltipContent = active ? (
    <div>
      <strong className="text-gold-300">{active.name || `Passive ${active.id}`}</strong>
      <p className="text-xs text-zinc-300">{passiveNodeClassification(active)}</p>
      <p className="mt-1 text-[10px] uppercase text-zinc-500">
        {previousNodes === undefined
          ? allocated.has(active.id) ? 'Allocated at this checkpoint' : 'Not allocated'
          : allocated.has(active.id)
            ? previous.has(active.id) ? 'Allocated at both stages' : 'New allocation'
            : previous.has(active.id) ? 'Refunded' : 'Not allocated at either stage'}
      </p>
      {active.ascendancyName && <p className="text-xs text-amber-200">Ascendancy: {active.ascendancyName}</p>}
      {weaponSetByNode.has(active.id) && (
        <p className="text-xs text-zinc-300">
          Weapon set: {weaponSetByNode.get(active.id) === 'both'
            ? '1 and 2'
            : weaponSetByNode.get(active.id) === 'set-1' ? '1' : '2'}
        </p>
      )}
      {active.stats.length > 0 && <ul className="mt-1 list-disc pl-4">{active.stats.map((stat) => <li key={stat}>{stat}</li>)}</ul>}
    </div>
  ) : <p>Focus the tree and use the arrow keys to inspect passive nodes.</p>;
  const artwork = useMemo(() => {
    if (!geometry) return null;
    const stageFill = (id: string) => {
      switch (allocationStatus(id, allocated, previous, previousNodes !== undefined)) {
        case 'new': return '#34d399';
        case 'retained': return '#f59e0b';
        case 'refunded': return '#ef6b73';
        case 'allocated': return '#f59e0b';
        default: return '#52525b';
      }
    };
    const weaponStroke = (id: string) => {
      switch (weaponSetByNode.get(id)) {
        case 'set-1': return '#38bdf8';
        case 'set-2': return '#c084fc';
        case 'both': return '#fbbf24';
        default: {
          const status = allocationStatus(id, allocated, previous, previousNodes !== undefined);
          return status === 'new' ? '#a7f3d0'
            : status === 'refunded' ? '#fda4af'
              : status === 'retained' || status === 'allocated' ? '#fde68a' : 'none';
        }
      }
    };
    const weaponDash = (id: string) => {
      switch (weaponSetByNode.get(id)) {
        case 'set-1': return undefined;
        case 'set-2': return '3 2';
        case 'both': return '1 1';
        default: return undefined;
      }
    };
    return (
      <>
        {passiveEdges.map(([from, to]) => {
          const a = byId.get(from);
          const b = byId.get(to);
          if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
              a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) return null;
          if (treeArt) return null;
          const line = trimConnectionToNodes(
            { x: a.x, y: a.y },
            { x: b.x, y: b.y },
            nodeRadiusById.get(from) ?? 0,
            nodeRadiusById.get(to) ?? 0,
          );
          if (!line) return null;
          const currentEdge = allocated.has(from) && allocated.has(to);
          const previousEdge = previous.has(from) && previous.has(to);
          if (!currentEdge && !previousEdge) {
            return (
              <line
                key={`${from}-${to}`}
                x1={line.from.x}
                y1={line.from.y}
                x2={line.to.x}
                y2={line.to.y}
                stroke={TREE_CONNECTION.inactive.color}
                strokeOpacity={TREE_CONNECTION.inactive.opacity}
                strokeWidth={TREE_CONNECTION.inactive.width}
                vectorEffect="non-scaling-stroke"
              />
            );
          }
          const isNew = currentEdge && previousNodes !== undefined && !previousEdge;
          const color = currentEdge
            ? isNew ? TREE_CONNECTION.colors.poe2New : TREE_CONNECTION.colors.poe2Allocated
            : '#fb7185';
          return (
            <g key={`${from}-${to}`} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke">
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
                stroke={color}
                strokeOpacity={TREE_CONNECTION.active.opacity}
                strokeWidth={TREE_CONNECTION.active.coreWidth}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
        {positioned.map((node) => {
          const isAllocated = allocated.has(node.id);
          const art = treeArt?.(node.id, isAllocated);
          const fallbackRadius = Math.max(width, height) *
            (node.keystone ? 0.0028 : node.notable ? 0.0021 : 0.00115);
          const radius = nodeRadiusById.get(node.id) ?? fallbackRadius;
          return (
            <g key={node.id} data-node-id={node.id}>
              {(allocated.has(node.id) || previous.has(node.id)) && isAscendancyNode(node) ? (
                <rect
                  x={node.x! - Math.max(width, height) * 0.0017}
                  y={node.y! - Math.max(width, height) * 0.0017}
                  width={Math.max(width, height) * 0.0034}
                  height={Math.max(width, height) * 0.0034}
                  transform={`rotate(45 ${node.x} ${node.y})`}
                  fill={art ? 'none' : stageFill(node.id)}
                  stroke={weaponStroke(node.id)}
                  strokeDasharray={weaponDash(node.id)}
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{describeTreeNode(node, allocated, previous, previousNodes !== undefined, weaponSetByNode)}</title>
                </rect>
              ) : (
                <circle
                  cx={node.x!}
                  cy={node.y!}
                  r={radius}
                  fill={art ? 'none' : stageFill(node.id)}
                  stroke={weaponStroke(node.id)}
                  strokeDasharray={weaponDash(node.id)}
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{describeTreeNode(node, allocated, previous, previousNodes !== undefined, weaponSetByNode)}</title>
                </circle>
              )}
            </g>
          );
        })}
      </>
    );
  }, [
    geometry,
    passiveEdges,
    byId,
    positioned,
    allocated,
    previous,
    previousNodes,
    weaponSetByNode,
    width,
    height,
    treeArt,
    nodeRadiusById,
  ]);

  useEffect(() => {
    const canvas = artCanvasRef.current;
    if (!canvas || !treeArt || !view || canvasSize.width <= 0 || canvasSize.height <= 0) return;
    let cancelled = false;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvasSize.width * dpr);
    canvas.height = Math.round(canvasSize.height * dpr);
    const context = canvas.getContext('2d');
    if (!context) return;
    void Promise.all(artworkUrls.map(async (url) => [url, await loadSpriteImage(url)] as const))
      .then((loaded) => {
        if (cancelled) return;
        const images = new Map(loaded);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, canvasSize.width, canvasSize.height);
        const pixelsPerUnit = Math.min(
          canvasSize.width / view.w,
          canvasSize.height / view.h,
        );
        const offsetX = (canvasSize.width - view.w * pixelsPerUnit) / 2;
        const offsetY = (canvasSize.height - view.h * pixelsPerUnit) / 2;
        const x = (worldX: number) => offsetX + (worldX - view.x) * pixelsPerUnit;
        const y = (worldY: number) => offsetY + (worldY - view.y) * pixelsPerUnit;

        const segmentVisible = (from: { x: number; y: number }, to: { x: number; y: number }) =>
          Math.max(from.x, to.x) >= 0 && Math.min(from.x, to.x) <= canvasSize.width &&
          Math.max(from.y, to.y) >= 0 && Math.min(from.y, to.y) <= canvasSize.height;
        const canvasEdges = passiveEdges.flatMap(([from, to]) => {
          const a = byId.get(from);
          const b = byId.get(to);
          if (a?.x === null || a?.y === null || b?.x === null || b?.y === null ||
              a?.x === undefined || a?.y === undefined || b?.x === undefined || b?.y === undefined) {
            return [];
          }
          const start = { x: x(a.x), y: y(a.y) };
          const end = { x: x(b.x), y: y(b.y) };
          if (!segmentVisible(start, end)) return [];
          const line = trimConnectionToNodes(
            start,
            end,
            nodeRadiusById.get(from) ?? 0,
            nodeRadiusById.get(to) ?? 0,
          );
          if (!line) return [];
          const currentEdge = allocated.has(from) && allocated.has(to);
          const previousEdge = previous.has(from) && previous.has(to);
          return [{
            ...line,
            currentEdge,
            previousEdge,
            isNew: currentEdge && previousNodes !== undefined && !previousEdge,
          }];
        });

        context.beginPath();
        for (const edge of canvasEdges) {
          if (edge.currentEdge || edge.previousEdge) continue;
          context.moveTo(edge.from.x, edge.from.y);
          context.lineTo(edge.to.x, edge.to.y);
        }
        context.strokeStyle = TREE_CONNECTION.inactive.color;
        context.globalAlpha = TREE_CONNECTION.inactive.opacity;
        context.lineWidth = TREE_CONNECTION.inactive.width;
        context.stroke();
        context.globalAlpha = 1;

        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.beginPath();
        for (const edge of canvasEdges) {
          if (!edge.currentEdge && !edge.previousEdge) continue;
          context.moveTo(edge.from.x, edge.from.y);
          context.lineTo(edge.to.x, edge.to.y);
        }
        context.strokeStyle = TREE_CONNECTION.active.casingColor;
        context.lineWidth = TREE_CONNECTION.active.casingWidth;
        context.stroke();
        for (const kind of ['allocated', 'new', 'refunded'] as const) {
          context.beginPath();
          for (const edge of canvasEdges) {
            const matches = kind === 'allocated'
              ? edge.currentEdge && !edge.isNew
              : kind === 'new'
                ? edge.currentEdge && edge.isNew
                : !edge.currentEdge && edge.previousEdge;
            if (!matches) continue;
            context.moveTo(edge.from.x, edge.from.y);
            context.lineTo(edge.to.x, edge.to.y);
          }
          context.strokeStyle = kind === 'new'
            ? TREE_CONNECTION.colors.poe2New
            : kind === 'refunded' ? '#fb7185' : TREE_CONNECTION.colors.poe2Allocated;
          context.globalAlpha = TREE_CONNECTION.active.opacity;
          context.lineWidth = TREE_CONNECTION.active.coreWidth;
          context.stroke();
        }
        context.globalAlpha = 1;

        for (const { node, frame, allocated: isAllocated, radius } of artworkNodes) {
          if (!frame) continue;
          const centerX = x(node.x!);
          const centerY = y(node.y!);
          const diameter = poe2NodeArtworkSize(frame, radius).iconDiameter * pixelsPerUnit;
          if (centerX + diameter / 2 < 0 || centerX - diameter / 2 > canvasSize.width ||
              centerY + diameter / 2 < 0 || centerY - diameter / 2 > canvasSize.height) continue;
          const drawCrop = (
            crop: TreeSpriteFrame,
            destinationWidth: number,
            destinationHeight: number,
            rounded: boolean,
          ) => {
            const image = images.get(crop.href);
            if (!image) return;
            const left = centerX - destinationWidth / 2;
            const top = centerY - destinationHeight / 2;
            if (rounded) {
              context.save();
              context.beginPath();
              context.roundRect(
                left,
                top,
                destinationWidth,
                destinationHeight,
                Math.min(destinationWidth, destinationHeight) * 0.42,
              );
              context.clip();
            }
            context.drawImage(
              image,
              crop.x,
              crop.y,
              crop.width,
              crop.height,
              left,
              top,
              destinationWidth,
              destinationHeight,
            );
            if (rounded) context.restore();
          };
          context.globalAlpha = isAllocated ? 1 : 0.64;
          drawCrop(frame, diameter, diameter, true);
          if (frame.overlay) {
            drawCrop(
              frame.overlay,
              diameter * (frame.overlay.width / frame.width),
              diameter * (frame.overlay.height / frame.height),
              false,
            );
          }
          context.globalAlpha = 1;
        }
      });
    return () => { cancelled = true; };
  }, [
    artworkNodes,
    artworkUrls,
    allocated,
    byId,
    canvasSize,
    nodeRadiusById,
    poe2NodeArtworkSize,
    passiveEdges,
    previous,
    previousNodes,
    treeArt,
    view,
  ]);

  if (!geometry) {
    return (
      <div role="status" className="text-sm text-zinc-400">
        {loadError
          ? `Tree visualization unavailable; ${nodes.length} allocated nodes are recorded in the checkpoint report.`
          : 'Loading passive tree…'}
      </div>
    );
  }

  return (
    <figure className="relative space-y-2">
      <div className="relative">
        {treeArt && (
          <canvas
            ref={artCanvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        )}
        <Tooltip asChild content={tooltipContent} className="max-w-72">
        <svg
        ref={svgRef}
        viewBox={view ? `${view.x} ${view.y} ${view.w} ${view.h}` : undefined}
        role="group"
        tabIndex={0}
        aria-label={`${label}; ${nodes.length} allocated passive nodes. Use arrow keys to inspect allocations. Drag to pan and use the mouse wheel to zoom.`}
        className={`relative max-h-[34rem] w-full touch-none cursor-grab select-none rounded-lg border border-ink-700 ${
          treeArt ? 'bg-transparent' : 'bg-ink-950'
        } active:cursor-grabbing`}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const previousPoint = drag.current;
          if (!previousPoint || !full) return;
          const dx = event.clientX - previousPoint.x;
          const dy = event.clientY - previousPoint.y;
          const rect = event.currentTarget.getBoundingClientRect();
          drag.current = { x: event.clientX, y: event.clientY };
          if (dx === 0 && dy === 0) return;
          setActiveNode(null);
          setView((current) => {
            if (!current) return current;
            const pixelsPerUnit = Math.min(rect.width / current.w, rect.height / current.h);
            return panTreeView(current, dx, dy, pixelsPerUnit, full);
          });
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={(event) => {
          if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key) || navigable.length === 0) return;
          event.preventDefault();
          const current = navigable.findIndex((node) => node.id === activeNode);
          const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
          const start = current < 0 ? (direction > 0 ? -1 : 0) : current;
          setActiveNode(navigable[(start + direction + navigable.length) % navigable.length]!.id);
        }}
        onPointerOver={(event) => {
          const target = event.target;
          if (!(target instanceof Element)) return;
          const nodeGroup = target.closest<SVGGElement>('[data-node-id]');
          if (nodeGroup && event.currentTarget.contains(nodeGroup)) {
            setActiveNode(nodeGroup.dataset.nodeId ?? null);
          }
        }}
      >
        {artwork}
        {route?.limbs.filter((limb) => limb.payoff !== null).map((limb) => {
          const node = byId.get(String(limb.entry));
          const index = route.limbs.indexOf(limb);
          if (!node || node.x === null || node.y === null || limb.rank === null) return null;
          const focused = routeHovered === index || (routeHovered === null && routePinned === index);
          const dimmed = routeHovered !== null && routeHovered !== index ||
            (routeHovered === null && routePinned !== null && routePinned !== index);
          const radius = Math.max(width, height) * 0.0055;
          return (
            <g
              key={`route-${limb.rank}`}
              transform={`translate(${node.x} ${node.y})`}
              data-route-rank={limb.rank}
              data-route-entry={limb.entry}
              role="button"
              tabIndex={0}
              aria-label={`Allocation order ${limb.rank}: ${limb.payoff!.name}, ${limb.cost} points to reach`}
              onMouseEnter={() => setRouteHovered(index)}
              onMouseLeave={() => setRouteHovered(null)}
              onFocus={() => setRouteHovered(index)}
              onBlur={() => setRouteHovered(null)}
              onClick={() => setRoutePinned((current) => current === index ? null : index)}
              className="cursor-pointer outline-none"
              opacity={dimmed ? 0.4 : 1}
            >
              <circle
                r={radius}
                fill={limbColour(limb.rank - 1)}
                stroke={focused ? '#ffffff' : '#0b0f16'}
                strokeWidth={radius * (focused ? 0.3 : 0.22)}
              />
              <text
                y={radius * 0.36}
                textAnchor="middle"
                fontSize={radius * 1.15}
                fontWeight="700"
                fill="#0b0f16"
              >
                {limb.rank}
              </text>
            </g>
          );
        })}
        {active && active.x !== null && active.y !== null && (
          <circle
            cx={active.x}
            cy={active.y}
            r={Math.max(width, height) * 0.0035}
            fill="none"
            stroke="#ffffff"
            strokeWidth={Math.max(width, height) * 0.00055}
            pointerEvents="none"
            data-focus-node={active.id}
          />
        )}
        </svg>
        </Tooltip>
      </div>
      <div className="absolute left-3 top-12 rounded border border-ink-600 bg-ink-900/85 px-2 py-1 text-[10px] uppercase tracking-wide text-zinc-400 sm:top-3">
        <span className="text-zinc-200">{allocatedOrdinary.length}</span> ordinary points
        <span className="mx-1 text-zinc-700">·</span>
        <span className="text-zinc-200">{allocatedNotables}</span> notables
      </div>
      <div role="group" aria-label="Passive tree view controls" className="absolute right-3 top-3 flex gap-1">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => {
            setActiveNode(null);
            setView((current) => current && full
              ? zoomTreeView(current, current.w * 1.35, 0.5, 0.5, full)
              : current);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >−</button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => {
            setActiveNode(null);
            setView((current) => current && full
              ? zoomTreeView(current, current.w / 1.35, 0.5, 0.5, full)
              : current);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >+</button>
        <button
          type="button"
          onClick={() => {
            setActiveNode(null);
            setView((current) => {
              if (!full) return current;
              const points = nodes.concat(previousNodes ?? [])
                .map((id) => byId.get(id))
                .filter((node): node is TreeNodeGeometry =>
                  Boolean(node && node.x !== null && node.y !== null))
                .map((node) => ({ x: node.x!, y: node.y! }));
              return fitTreeView(points, full);
            });
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >fit</button>
        <button
          type="button"
          title="Show the whole passive tree, including nodes you have not allocated"
          aria-label="Show the whole passive tree"
          onClick={() => {
            setActiveNode(null);
            setView(full);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >all</button>
      </div>
      <figcaption className="text-xs text-zinc-500">
        Allocated nodes and their connecting paths are highlighted. Hover or focus a node to
        read it; scroll to zoom and drag to pan. fit frames your points; all shows the whole
        tree. Coordinates and connections come from the pinned PoB2 tree.
      </figcaption>
      <div
        role="group"
        aria-label="Tree node marker legend"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded border border-ink-700 bg-ink-900/50 px-3 py-1.5 text-[10px] text-zinc-400"
      >
        <StageLegend comparison={previousNodes !== undefined} />
        <span><i aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-zinc-500 align-middle" />Passive</span>
        <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-full bg-zinc-400 align-middle" />Notable</span>
        <span><i aria-hidden="true" className="mr-1 inline-block h-3.5 w-3.5 rounded-full border-2 border-zinc-300 align-middle" />Keystone</span>
        <span><i aria-hidden="true" className="mr-1 inline-block h-3 w-3 rotate-45 border border-amber-300 align-middle" />Ascendancy · separate tree</span>
        {weaponSetAssignments?.some((assignment) => assignment.nodeIds.length > 0) && <WeaponSetLegend />}
      </div>
      {route && (
        <>
          <TreeRouteList
            limbs={route.limbs}
            added={route.limbs.reduce((sum, limb) => sum + limb.points, 0)}
            hovered={routeHovered}
            pinned={routePinned}
            onHover={setRouteHovered}
            onPin={(index) => setRoutePinned((current) => current === index ? null : index)}
            onFocusNode={focusRouteNode}
            showSingle
            treeArt={treeArt
              ? (nodeId, allocated) => treeArt(String(nodeId), allocated)
              : undefined}
          />
          <p className="text-[10px] leading-relaxed text-zinc-600">
            {removedNodes.length > 0
              ? `This step removes ${removedNodes.length} previously allocated node${removedNodes.length === 1 ? '' : 's'}: ${removedNodes.join(', ')}. Confirm the required respec in the client before spending the new points.`
              : 'Every previously allocated node stays allocated, so this step needs no passive refund.'}
          </p>
        </>
      )}
      {unpositionedAllocated.length > 0 && (
        <ul aria-label="Allocated nodes without map coordinates" className="text-xs text-zinc-400">
          {unpositionedAllocated.map((node) => <li key={node.id}>{node.name || 'Passive node'}</li>)}
        </ul>
      )}
    </figure>
  );
}
