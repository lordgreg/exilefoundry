import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import type { View } from '../treeView.ts';
import { boundsOf, fitView, focalPoint, panView, pinchView, zoomView } from '../treeView.ts';
import { directionForKey, nextNodeInDirection } from '../treeKeyboard.ts';
import { trimConnectionToNodes, TREE_CONNECTION } from '../treeConnectionStyle.ts';
import { usePoe2TreeGeometry } from './poe2TreeGeometry.ts';
import type { Poe2TreeGeometryNode } from './poe2TreeGeometry.ts';
import {
  useOfficialPoe2CenterBackground,
  useOfficialTreeArtwork,
} from '../assets/officialTreeArtwork.ts';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';

type NodeChange = 'new' | 'retained' | 'refunded';

interface Tooltip {
  node: Poe2TreeGeometryNode;
  x: number;
  y: number;
}

/** Node radius in CSS pixels at the whole-tree view. */
const NODE_PX = 2.4;
/** Largest a node gets when you zoom in. */
const NODE_MAX_PX = 7;
/** Hit target radius in CSS pixels. */
const HIT_PX = 7;
/** How much bigger an allocated node is drawn than an unallocated one. */
const TAKEN_SCALE = 1.35;

const spriteImages = new Map<string, Promise<HTMLImageElement | null>>();

/** A zoom-out at the whole-tree view computes the same view; skip the redraw. */
function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * Midpoint and distance of the first two active pointers. Extra contacts are
 * ignored so a palm rest cannot jump the pinch.
 */
function twoPointerGesture(
  pointers: ReadonlyMap<number, { x: number; y: number }>,
): { midX: number; midY: number; distance: number } | null {
  let first: { x: number; y: number } | null = null;
  let second: { x: number; y: number } | null = null;
  for (const point of pointers.values()) {
    if (!first) first = point;
    else if (!second) {
      second = point;
      break;
    }
  }
  if (!first || !second) return null;
  const distance = Math.hypot(first.x - second.x, first.y - second.y);
  if (!(distance > 0)) return null;
  return { midX: (first.x + second.x) / 2, midY: (first.y + second.y) / 2, distance };
}

function loadSpriteImage(url: string): Promise<HTMLImageElement | null> {
  let image = spriteImages.get(url);
  if (!image) {
    image = new Promise((resolve) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => resolve(null);
      element.src = url;
    });
    spriteImages.set(url, image);
  }
  return image;
}

/**
 * Measures the SVG so node radius can be a fixed number of CSS pixels.
 *
 * Takes the element, not a ref: the SVG only exists after the geometry loads,
 * so a ref-based effect would run once against null and never see it.
 */
function useElementSize(element: SVGSVGElement | null) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!element) return;
    const update = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

function nodeKind(node: Poe2TreeGeometryNode): string {
  if (node.keystone) return 'Keystone';
  if (node.notable) return 'Notable';
  if (node.classesStart?.length) return 'Class start';
  return 'Passive';
}

function nodeFill(node: Poe2TreeGeometryNode, allocated: boolean, change?: NodeChange): string {
  if (change === 'new') return '#78d6a0';
  if (allocated) return node.notable || node.keystone ? '#e0c070' : '#c9b27a';
  return node.keystone ? '#2a2118' : '#0b0d12';
}

function nodeStroke(node: Poe2TreeGeometryNode, allocated: boolean, change?: NodeChange): string {
  if (change === 'new') return TREE_CONNECTION.colors.poe2New;
  if (change === 'refunded') return '#ff8b8b';
  if (allocated) return TREE_CONNECTION.colors.poe2Allocated;
  if (node.classesStart?.length) return '#4a7fb5';
  if (node.keystone) return '#8a6d3b';
  return '#3a4a60';
}

/**
 * Draws the PoE 2 constellation around the selected checkpoint's allocation.
 *
 * Same interaction model as the PoE 1 tree: whole-tree default, wheel zoom
 * around the pointer, drag pan, `fit`/`all` controls and arrow-key navigation
 * that never changes the allocation. Official node sprites and class-start
 * rings are drawn on a canvas behind the SVG hit layer; a neutral SVG tree is
 * used until the pinned artwork is available.
 */
export default function PassiveTreePoe2({
  allocated,
  label,
  previousAllocated,
  className,
}: {
  allocated: readonly number[];
  label: string;
  /** An earlier checkpoint to compare against; omitted in the current guide. */
  previousAllocated?: readonly number[];
  /** The guide's class; its illustration is drawn at the tree's centre. */
  className?: string;
}) {
  const { geometry, failed } = usePoe2TreeGeometry();
  const artwork = useOfficialTreeArtwork('poe2-passive');
  const center = useOfficialPoe2CenterBackground(className);

  const [view, setView] = useState<View | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const artworkCanvas = useRef<HTMLCanvasElement | null>(null);
  const [keyboardNode, setKeyboardNode] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const instructionsId = useId();
  const size = useElementSize(svg);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  const pinned = useRef(false);
  /** Every active contact, so a second finger turns the drag into a pinch. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** The view and finger span when the current pinch started. */
  const pinch = useRef<{
    start: View;
    distance: number;
    fx: number;
    fy: number;
  } | null>(null);
  /** A pinch is a gesture, not a tap; the click it may synthesize is ignored. */
  const suppressClick = useRef(false);

  const hideTooltip = useCallback(() => {
    pinned.current = false;
    setKeyboardNode(null);
    setTooltip(null);
    setAnnouncement(null);
  }, []);

  // Picking a node supersedes a dismissal notice.
  useEffect(() => {
    if (tooltip) setAnnouncement(null);
  }, [tooltip]);

  // The tooltip is fixed-positioned, so scrolling or resizing dismisses it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTooltip();
    };
    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip);
    window.addEventListener('blur', hideTooltip);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', hideTooltip, true);
      window.removeEventListener('resize', hideTooltip);
      window.removeEventListener('blur', hideTooltip);
      window.removeEventListener('keydown', onKey);
    };
  }, [hideTooltip]);

  useEffect(() => {
    if (!svg) return;
    const onDown = (event: PointerEvent) => {
      if (!svg.contains(event.target as Node)) hideTooltip();
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [svg, hideTooltip]);

  const tree = useMemo(() => {
    if (!geometry) return null;
    const nodes = geometry.nodes.filter((node) =>
      !node.ascendancyName && Number.isFinite(node.x) && Number.isFinite(node.y));
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const edges = geometry.edges.filter(([from, to]) => byId.has(from) && byId.has(to));
    const allocatedSet = new Set(allocated.map(String));
    const previousSet = previousAllocated
      ? new Set(previousAllocated.map(String))
      : null;
    const changeById = new Map<string, NodeChange>();
    if (previousSet) {
      for (const node of nodes) {
        if (allocatedSet.has(node.id)) {
          changeById.set(node.id, previousSet.has(node.id) ? 'retained' : 'new');
        } else if (previousSet.has(node.id)) {
          changeById.set(node.id, 'refunded');
        }
      }
    }
    // Allocated nodes draw last so they sit above the unallocated constellation.
    const ordered = [...nodes].sort((a, b) =>
      Number(allocatedSet.has(a.id)) - Number(allocatedSet.has(b.id)));
    return {
      nodes: ordered,
      byId,
      edges,
      allocatedSet,
      previousSet,
      changeById,
      bounds: boundsOf(nodes),
      allocatedNotables: nodes.filter((node) =>
        allocatedSet.has(node.id) && (node.notable || node.keystone)),
    };
  }, [geometry, allocated, previousAllocated]);

  useEffect(() => {
    if (!tree) return;
    setView((current) => current ?? tree.bounds);
  }, [tree]);

  const points = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const node of tree?.nodes ?? []) map.set(node.id, { x: node.x, y: node.y });
    return map;
  }, [tree]);

  const keyboardNodes = useMemo(() => (tree?.nodes ?? []).flatMap((node) => {
    const id = Number(node.id);
    return Number.isFinite(id) ? [{ id, x: node.x, y: node.y }] : [];
  }), [tree]);

  const scale =
    view && size.w > 0 && size.h > 0
      ? Math.min(size.w / view.w, size.h / view.h)
      : 0;
  const fullScale = tree && size.w > 0 && size.h > 0
    ? Math.min(size.w / tree.bounds.w, size.h / tree.bounds.h)
    : 0;
  const zoom = fullScale > 0 ? Math.max(scale / fullScale, 1) : 1;
  const radiusPx = Math.min(NODE_PX * Math.sqrt(zoom), NODE_MAX_PX);
  const radius = scale > 0 ? radiusPx / scale : 0;
  const notableRadius = radius * 1.5;
  const hitRadius = scale > 0 ? Math.min(HIT_PX, radiusPx * 2.2) / scale : 0;
  const strokeWidth = TREE_CONNECTION.inactive.width;

  const baseRadius = useCallback((node: Poe2TreeGeometryNode) => {
    if (node.classesStart?.length) return notableRadius * 1.15;
    if (node.keystone) return notableRadius;
    if (node.notable) return notableRadius * 0.92;
    return radius;
  }, [notableRadius, radius]);

  const artworkNodes = useMemo(() => (tree?.nodes ?? []).map((node) => {
    const taken = tree?.allocatedSet.has(node.id) ?? false;
    return {
      node,
      taken,
      change: tree?.changeById.get(node.id),
      frame: artwork(node.id, taken),
    };
  }), [artwork, tree]);

  const centerFrames = useMemo(() => [center.art, center.highlight, center.ring]
    .flatMap((entry) => entry ? [entry.frame] : []), [center]);

  const artworkUrls = useMemo(() => [...new Set([
    ...artworkNodes.flatMap(({ frame }) => frame
      ? [frame.href, ...(frame.overlay ? [frame.overlay.href] : [])]
      : []),
    ...centerFrames.map((frame) => frame.href),
  ])], [artworkNodes, centerFrames]);

  // Decode each sprite once. Redraws then paint from memory instead of resolving
  // a promise chain on every wheel event.
  const spriteCache = useRef(new Map<string, HTMLImageElement>());
  const [spritesVersion, setSpritesVersion] = useState(0);
  useEffect(() => {
    const missing = artworkUrls.filter((url) => !spriteCache.current.has(url));
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(missing.map(async (url) => [url, await loadSpriteImage(url)] as const))
      .then((loaded) => {
        if (cancelled) return;
        for (const [url, image] of loaded) {
          if (image) spriteCache.current.set(url, image);
        }
        setSpritesVersion((version) => version + 1);
      });
    return () => { cancelled = true; };
  }, [artworkUrls]);

  // Resizing the backing store clears the canvas, so only do it when the
  // measured element changes; a zoom changes the view, not the bitmap size.
  const canvasScale = useRef(1);
  useLayoutEffect(() => {
    const canvas = artworkCanvas.current;
    if (!canvas || !artwork.available || size.w <= 0 || size.h <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(size.w * dpr);
    const height = Math.round(size.h * dpr);
    canvasScale.current = dpr;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }, [artwork.available, size.h, size.w]);

  useEffect(() => {
    const canvas = artworkCanvas.current;
    if (!canvas || !artwork.available || !tree || !view || size.w <= 0 || size.h <= 0) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const images = spriteCache.current;
    const dpr = canvasScale.current;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, size.w, size.h);
    context.fillStyle = '#0b0d12';
    context.fillRect(0, 0, size.w, size.h);
    const pixelsPerUnit = Math.min(size.w / view.w, size.h / view.h);
    const offsetX = (size.w - view.w * pixelsPerUnit) / 2;
    const offsetY = (size.h - view.h * pixelsPerUnit) / 2;
    const x = (worldX: number) => offsetX + (worldX - view.x) * pixelsPerUnit;
    const y = (worldY: number) => offsetY + (worldY - view.y) * pixelsPerUnit;
    const segmentVisible = (ax: number, ay: number, bx: number, by: number) =>
      Math.max(ax, bx) >= 0 && Math.min(ax, bx) <= size.w &&
      Math.max(ay, by) >= 0 && Math.min(ay, by) <= size.h;
    const nodeVisible = (cx: number, cy: number, r: number) =>
      cx + r >= 0 && cx - r <= size.w && cy + r >= 0 && cy - r <= size.h;

    // The class art and its rings sit at the tree root, behind the nodes.
    const drawCenter = (
      entry: { width: number; height: number; frame: TreeSpriteFrame } | undefined,
      rotation = 0,
    ) => {
      if (!entry) return;
      const image = images.get(entry.frame.href);
      if (!image) return;
      const width = entry.width * pixelsPerUnit;
      const height = entry.height * pixelsPerUnit;
      const centerX = x(0);
      const centerY = y(0);
      if (!nodeVisible(centerX, centerY, Math.max(width, height) / 2)) return;
      context.save();
      if (rotation) {
        context.translate(centerX, centerY);
        context.rotate((rotation * Math.PI) / 180);
        context.translate(-centerX, -centerY);
      }
      context.drawImage(
        image,
        entry.frame.x,
        entry.frame.y,
        entry.frame.width,
        entry.frame.height,
        centerX - width / 2,
        centerY - height / 2,
        width,
        height,
      );
      context.restore();
    };
    drawCenter(center.art);
    drawCenter(center.highlight, center.highlight?.rotation ?? 0);
    drawCenter(center.ring);

    const nodeRadii = new Map<string, number>();
    for (const { node, taken, frame } of artworkNodes) {
      const base = baseRadius(node);
      const iconDiameter = frame
        ? Math.max(frame.width, base * (taken ? TAKEN_SCALE : 1) * 2.4) * pixelsPerUnit
        : base * (taken ? TAKEN_SCALE : 1) * 2 * pixelsPerUnit;
      const frameDiameter = frame?.overlay
        ? iconDiameter * (frame.overlay.width / frame.width)
        : iconDiameter;
      nodeRadii.set(node.id, Math.max(iconDiameter, frameDiameter) / 2);
    }

    context.beginPath();
    context.strokeStyle = TREE_CONNECTION.inactive.color;
    context.globalAlpha = TREE_CONNECTION.inactive.opacity;
    context.lineWidth = TREE_CONNECTION.inactive.width;
    for (const [from, to] of tree.edges) {
      const a = points.get(from);
      const b = points.get(to);
      if (!a || !b) continue;
      const ax = x(a.x);
      const ay = y(a.y);
      const bx = x(b.x);
      const by = y(b.y);
      if (!segmentVisible(ax, ay, bx, by)) continue;
      const line = trimConnectionToNodes(
        { x: ax, y: ay },
        { x: bx, y: by },
        nodeRadii.get(from) ?? 0,
        nodeRadii.get(to) ?? 0,
      );
      if (!line) continue;
      context.moveTo(line.from.x, line.from.y);
      context.lineTo(line.to.x, line.to.y);
    }
    context.stroke();
    context.globalAlpha = 1;

    const activeEdges = tree.edges.flatMap(([from, to]) => {
      if (!tree.allocatedSet.has(from) || !tree.allocatedSet.has(to)) return [];
      const a = points.get(from);
      const b = points.get(to);
      if (!a || !b) return [];
      const ax = x(a.x);
      const ay = y(a.y);
      const bx = x(b.x);
      const by = y(b.y);
      if (!segmentVisible(ax, ay, bx, by)) return [];
      const line = trimConnectionToNodes(
        { x: ax, y: ay },
        { x: bx, y: by },
        nodeRadii.get(from) ?? 0,
        nodeRadii.get(to) ?? 0,
      );
      return line ? [{
        ...line,
        isNew: tree.previousSet !== null &&
          (!tree.previousSet.has(from) || !tree.previousSet.has(to)),
      }] : [];
    });
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    for (const edge of activeEdges) {
      context.moveTo(edge.from.x, edge.from.y);
      context.lineTo(edge.to.x, edge.to.y);
    }
    context.strokeStyle = TREE_CONNECTION.active.casingColor;
    context.lineWidth = TREE_CONNECTION.active.casingWidth;
    context.stroke();
    for (const isNew of [false, true]) {
      context.beginPath();
      for (const edge of activeEdges) {
        if (edge.isNew !== isNew) continue;
        context.moveTo(edge.from.x, edge.from.y);
        context.lineTo(edge.to.x, edge.to.y);
      }
      context.strokeStyle = isNew
        ? TREE_CONNECTION.colors.poe2New
        : TREE_CONNECTION.colors.poe2Allocated;
      context.globalAlpha = TREE_CONNECTION.active.opacity;
      context.lineWidth = TREE_CONNECTION.active.coreWidth;
      context.stroke();
    }
    context.globalAlpha = 1;

    const paintFrame = (
      frame: TreeSpriteFrame,
      centerX: number,
      centerY: number,
      diameter: number,
    ) => {
      const image = images.get(frame.href);
      if (!image) return;
      const aspect = frame.width / frame.height;
      const width = aspect >= 1 ? diameter : diameter * aspect;
      const height = aspect >= 1 ? diameter / aspect : diameter;
      // Node sprites are already round with transparent corners, so they do
      // not need a per-node clip (which was the costliest call per frame).
      context.drawImage(
        image,
        frame.x,
        frame.y,
        frame.width,
        frame.height,
        centerX - width / 2,
        centerY - height / 2,
        width,
        height,
      );
    };
    for (const { node, taken, frame } of artworkNodes) {
      if (!frame) continue;
      const base = baseRadius(node);
      const diameter = Math.max(frame.width, base * (taken ? TAKEN_SCALE : 1) * 2.4)
        * pixelsPerUnit;
      const centerX = x(node.x);
      const centerY = y(node.y);
      if (!nodeVisible(centerX, centerY, diameter / 2)) continue;
      context.globalAlpha = taken ? 1 : 0.62;
      paintFrame(frame, centerX, centerY, diameter);
      if (frame.overlay) {
        paintFrame(
          frame.overlay,
          centerX,
          centerY,
          diameter * (frame.overlay.width / frame.width),
        );
      }
      context.globalAlpha = 1;
    }

    for (const { node, taken, change, frame } of artworkNodes) {
      const nodeRadius = baseRadius(node) * (taken ? TAKEN_SCALE : 1) * pixelsPerUnit;
      const centerX = x(node.x);
      const centerY = y(node.y);
      if (!nodeVisible(centerX, centerY, nodeRadius)) continue;
      context.beginPath();
      context.arc(centerX, centerY, nodeRadius, 0, Math.PI * 2);
      context.fillStyle = nodeFill(node, taken, change);
      if (!frame || !images.get(frame.href)) context.fill();
      context.strokeStyle = nodeStroke(node, taken, change);
      context.lineWidth = strokeWidth;
      context.stroke();
    }
  }, [
    artwork.available,
    artworkNodes,
    baseRadius,
    center,
    points,
    size.h,
    size.w,
    spritesVersion,
    strokeWidth,
    tree,
    view,
  ]);

  const staticLayer = useMemo(() => {
    if (!tree || artwork.available) return null;
    return (
      <g
        stroke={TREE_CONNECTION.inactive.color}
        strokeOpacity={TREE_CONNECTION.inactive.opacity}
        strokeWidth={strokeWidth}
        vectorEffect="non-scaling-stroke"
      >
        {tree.edges.map(([from, to]) => {
          const a = points.get(from);
          const b = points.get(to);
          if (!a || !b) return null;
          const line = trimConnectionToNodes(
            a,
            b,
            Math.max(baseRadius(tree.byId.get(from)!), 2),
            Math.max(baseRadius(tree.byId.get(to)!), 2),
          );
          if (!line) return null;
          return (
            <line
              key={`e${from}-${to}`}
              x1={line.from.x}
              y1={line.from.y}
              x2={line.to.x}
              y2={line.to.y}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </g>
    );
  }, [artwork.available, baseRadius, points, strokeWidth, tree]);

  const centerFrame = (
    entry: { width: number; height: number; frame: TreeSpriteFrame } | undefined,
    key: string,
    rotation = 0,
  ) => {
    if (!entry) return null;
    const { frame } = entry;
    return (
      <g key={key} transform={rotation ? `rotate(${rotation} 0 0)` : undefined}>
        <svg
          x={-entry.width / 2}
          y={-entry.height / 2}
          width={entry.width}
          height={entry.height}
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
      </g>
    );
  };

  const backgroundLayer = artwork.available ? null : (
    <g aria-hidden="true">
      {centerFrame(center.art, 'center-art')}
      {centerFrame(center.highlight, 'center-highlight', center.highlight?.rotation ?? 0)}
      {centerFrame(center.ring, 'center-ring')}
    </g>
  );

  const takenLayer = useMemo(() => {
    if (!tree || artwork.available) return null;
    const activeEdges = tree.edges.flatMap(([from, to]) => {
      if (!tree.allocatedSet.has(from) || !tree.allocatedSet.has(to)) return [];
      const a = points.get(from);
      const b = points.get(to);
      const fromNode = tree.byId.get(from);
      const toNode = tree.byId.get(to);
      if (!a || !b || !fromNode || !toNode) return [];
      const line = trimConnectionToNodes(
        a,
        b,
        Math.max(baseRadius(fromNode), 2) * TAKEN_SCALE,
        Math.max(baseRadius(toNode), 2) * TAKEN_SCALE,
      );
      return line ? [{
        ...line,
        isNew: tree.previousSet !== null &&
          (!tree.previousSet.has(from) || !tree.previousSet.has(to)),
      }] : [];
    });
    return (
      <g
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      >
        <g
          stroke={TREE_CONNECTION.active.casingColor}
          strokeWidth={TREE_CONNECTION.active.casingWidth}
        >
          {activeEdges.map((edge, index) => (
            <line
              key={`tc${index}`}
              x1={edge.from.x}
              y1={edge.from.y}
              x2={edge.to.x}
              y2={edge.to.y}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
        {[false, true].map((isNew) => (
          <g
            key={String(isNew)}
            stroke={isNew ? TREE_CONNECTION.colors.poe2New : TREE_CONNECTION.colors.poe2Allocated}
            strokeOpacity={TREE_CONNECTION.active.opacity}
            strokeWidth={TREE_CONNECTION.active.coreWidth}
          >
            {activeEdges.filter((edge) => edge.isNew === isNew).map((edge, index) => (
              <line
                key={`${isNew}-${index}`}
                x1={edge.from.x}
                y1={edge.from.y}
                x2={edge.to.x}
                y2={edge.to.y}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        ))}
      </g>
    );
  }, [artwork.available, baseRadius, points, tree]);

  const nodeLayer = useMemo(() => {
    if (!tree || artwork.available) return null;
    return (
      <g>
        {tree.nodes.map((node) => {
          const taken = tree.allocatedSet.has(node.id);
          const change = tree.changeById.get(node.id);
          const r = baseRadius(node) * (taken ? TAKEN_SCALE : 1);
          return (
            <circle
              key={`g${node.id}`}
              cx={node.x}
              cy={node.y}
              r={r}
              fill={nodeFill(node, taken, change)}
              stroke={nodeStroke(node, taken, change)}
              strokeWidth={strokeWidth}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </g>
    );
  }, [artwork.available, baseRadius, strokeWidth, tree]);

  // One transparent surface covers the tree, so pointer picking happens in tree
  // units. A circle per node used to rewrite thousands of SVG attributes on
  // every wheel step, which cost more than painting the canvas.
  const hitLayer = useMemo(() => {
    if (!tree) return null;
    return (
      <rect
        x={view?.x ?? 0}
        y={view?.y ?? 0}
        width={view?.w ?? 0}
        height={view?.h ?? 0}
        fill="transparent"
        pointerEvents="all"
        data-tree-surface=""
      />
    );
  }, [tree, view]);

  const pick = useCallback((event: ReactMouseEvent | ReactPointerEvent) => {
    if (!tree || !view || !svg) return null;
    const rect = svg.getBoundingClientRect();
    const pixelsPerUnit = Math.min(rect.width / view.w, rect.height / view.h);
    if (!(pixelsPerUnit > 0)) return null;
    const offsetX = (rect.width - view.w * pixelsPerUnit) / 2;
    const offsetY = (rect.height - view.h * pixelsPerUnit) / 2;
    const worldX = view.x + (event.clientX - rect.left - offsetX) / pixelsPerUnit;
    const worldY = view.y + (event.clientY - rect.top - offsetY) / pixelsPerUnit;
    // `hitRadius` is already in tree units, matching the old screen-pixel target.
    let nearest: Poe2TreeGeometryNode | null = null;
    let closest = hitRadius * hitRadius;
    for (const node of tree.nodes) {
      const dx = node.x - worldX;
      const dy = node.y - worldY;
      const distance = dx * dx + dy * dy;
      if (distance <= closest) {
        closest = distance;
        nearest = node;
      }
    }
    return nearest ? { node: nearest, x: event.clientX, y: event.clientY } : null;
  }, [hitRadius, svg, tree, view]);

  const startPinch = useCallback(() => {
    const points = twoPointerGesture(pointers.current);
    if (!points || !view || !svg) return;
    const focal = focalPoint(view, svg.getBoundingClientRect(), points.midX, points.midY);
    pinch.current = { start: view, distance: points.distance, fx: focal.fx, fy: focal.fy };
    drag.current = null;
    down.current = null;
    suppressClick.current = true;
    hideTooltip();
  }, [view, svg, hideTooltip]);

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (pointers.current.has(event.pointerId)) {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }
      const gesture = pinch.current;
      if (gesture && pointers.current.size >= 2 && svg && tree) {
        const points = twoPointerGesture(pointers.current);
        if (points) {
          const focal = focalPoint(
            gesture.start,
            svg.getBoundingClientRect(),
            points.midX,
            points.midY,
          );
          setView((current) => {
            if (!current) return current;
            const next = pinchView(
              gesture.start,
              { fx: gesture.fx, fy: gesture.fy },
              focal,
              gesture.distance / points.distance,
              tree.bounds,
            );
            return sameView(current, next) ? current : next;
          });
        }
        return;
      }
      const last = drag.current;
      if (last) {
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        drag.current = { x: event.clientX, y: event.clientY };
        hideTooltip();
        setView((current) => {
          if (!current || !tree) return current;
          const next = panView(current, dx, dy, scale, tree.bounds);
          return sameView(current, next) ? current : next;
        });
        return;
      }
      const hit = pick(event);
      if (hit) {
        setTooltip(hit);
        setKeyboardNode(Number(hit.node.id));
      } else if (!pinned.current) {
        setTooltip(null);
      }
    },
    [pick, scale, tree, hideTooltip, svg],
  );

  const onPointerLeave = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size >= 2) startPinch();
    else pinch.current = null;
    drag.current = null;
    if (!pinned.current) setTooltip(null);
  }, [startPinch]);

  const onPointerDown = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    // Secondary guard for iOS: cancelling pointerdown is not enough on its own,
    // but it keeps Safari from starting its gesture after the touch listeners.
    if (event.pointerType === 'touch') event.preventDefault();
    suppressClick.current = false;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size >= 2) {
      startPinch();
      return;
    }
    down.current = { x: event.clientX, y: event.clientY };
    drag.current = down.current;
  }, [startPinch]);

  const onPointerUp = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    const start = down.current;
    const wasPinch = pinch.current !== null;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size >= 2) startPinch();
    else pinch.current = null;
    const remaining = pointers.current.values().next().value ?? null;
    drag.current = remaining;
    // The touch guards suppress the synthetic click, so a short touch pins its
    // node here instead. A drag or a pinch never counts as a tap.
    if (!wasPinch && event.pointerType === 'touch' && start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 4) {
      const hit = pick(event);
      pinned.current = Boolean(hit);
      if (hit) setKeyboardNode(Number(hit.node.id));
      setTooltip(hit);
      suppressClick.current = true;
    }
  }, [pick, startPinch]);

  const onPointerCancel = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size >= 2) startPinch();
    else pinch.current = null;
    drag.current = null;
    down.current = null;
  }, [startPinch]);

  const onClick = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (suppressClick.current) {
        suppressClick.current = false;
        return;
      }
      const start = down.current;
      down.current = null;
      // A drag that moved more than a few pixels is a pan, not a click.
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) {
        return;
      }
      const hit = pick(event);
      pinned.current = Boolean(hit);
      if (hit) setKeyboardNode(Number(hit.node.id));
      setTooltip(hit);
    },
    [pick],
  );

  // Native listener so preventDefault works; React's wheel handler is passive.
  useEffect(() => {
    if (!svg || !tree) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(event.deltaY * 0.0015);
      const rect = svg.getBoundingClientRect();
      hideTooltip();
      setView((current) => {
        if (!current) return current;
        const { fx, fy } = focalPoint(current, rect, event.clientX, event.clientY);
        const next = zoomView(current, current.w * factor, fx, fy, tree.bounds);
        return sameView(current, next) ? current : next;
      });
    };
    svg.addEventListener('wheel', handler, { passive: false });
    return () => svg.removeEventListener('wheel', handler);
  }, [svg, tree, hideTooltip]);

  // iOS Safari starts its own scroll/pinch gesture and fires `pointercancel`
  // even when `touch-action: none` is set, which killed the two-finger pinch.
  // Cancelling the native touch defaults keeps the pointer stream alive; a
  // short touch is handled as a tap on pointerup because the synthetic click is
  // suppressed.
  useEffect(() => {
    if (!svg) return;
    const blockNativeGesture = (event: TouchEvent) => event.preventDefault();
    svg.addEventListener('touchstart', blockNativeGesture, { passive: false });
    svg.addEventListener('touchmove', blockNativeGesture, { passive: false });
    return () => {
      svg.removeEventListener('touchstart', blockNativeGesture);
      svg.removeEventListener('touchmove', blockNativeGesture);
    };
  }, [svg]);

  if (failed) {
    return (
      <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
        PoE 2 tree geometry could not be loaded.
      </p>
    );
  }

  if (!geometry || !tree || !view) {
    return (
      <div className="grid min-h-64 place-items-center rounded-lg border border-ink-700 bg-ink-950/60 text-xs text-zinc-400">
        Loading the Path of Exile 2 passive tree…
      </div>
    );
  }

  const tooltipLeft = Math.min(tooltip ? tooltip.x + 14 : 0, window.innerWidth - 320);
  const tooltipTop = Math.min(tooltip ? tooltip.y + 14 : 0, window.innerHeight - 220);

  const describeNode = (node: Poe2TreeGeometryNode): string => {
    const change = tree.changeById.get(node.id);
    const status = change === 'new'
      ? 'new since the comparison'
      : change === 'retained'
        ? 'allocated at both checkpoints'
        : change === 'refunded'
          ? 'refunded since the comparison'
          : tree.allocatedSet.has(node.id)
            ? 'allocated'
            : 'not allocated';
    const stats = node.stats?.length ? node.stats.join('. ') : 'No stats recorded';
    const classes = node.classesStart?.length
      ? ` Starts the ${node.classesStart.join(' and ')} class.`
      : '';
    return `${node.name || `Node ${node.id}`}. ${nodeKind(node)}. ${status}.${classes} ${stats}.`;
  };

  const onTreeKeyDown = (event: ReactKeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      pinned.current = false;
      setTooltip(null);
      setAnnouncement(
        keyboardNode === null
          ? 'Node details dismissed.'
          : 'Node details dismissed. Keyboard position preserved.',
      );
      return;
    }
    const direction = directionForKey(event.key);
    if (!direction || !svg) return;
    // The focused tree owns the arrow keys even at an edge.
    event.preventDefault();
    const next = nextNodeInDirection(keyboardNodes, keyboardNode, direction);
    if (!next) return;
    const node = tree.byId.get(String(next.id));
    if (!node) return;
    const rect = svg.getBoundingClientRect();
    pinned.current = true;
    setKeyboardNode(next.id);
    setTooltip({ node, x: rect.left + 16, y: rect.top + 48 });
  };

  return (
    <figure className="relative">
      <div className="relative">
        {artwork.available && (
          <canvas
            ref={artworkCanvas}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full rounded-lg"
          />
        )}
        <svg
          ref={setSvg}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          role="group"
          tabIndex={0}
          aria-label={`Path of Exile 2 passive tree at ${label}: ${allocated.length} points, ${tree.allocatedNotables.length} notables`}
          aria-describedby={instructionsId}
          aria-keyshortcuts="ArrowUp ArrowRight ArrowDown ArrowLeft"
          className={`relative h-[34rem] w-full cursor-grab touch-none select-none rounded-lg border border-ink-700 ${
            artwork.available ? 'bg-transparent' : 'bg-[#0b0d12]'
          } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={onPointerLeave}
          onClick={onClick}
          onKeyDown={onTreeKeyDown}
          onBlur={hideTooltip}
        >
          {backgroundLayer}
          {staticLayer}
          {takenLayer}
          {nodeLayer}
          {tooltip && (
            <circle
              cx={tooltip.node.x}
              cy={tooltip.node.y}
              r={notableRadius * 1.9}
              fill="none"
              stroke="#f3e6bd"
              strokeWidth={strokeWidth * 1.6}
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          )}
          {hitLayer}
        </svg>
      </div>

      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded border border-ink-600 bg-ink-950/85 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-zinc-400">
        <span>
          <span className="text-sm font-semibold normal-case tracking-normal text-zinc-100">
            {allocated.length}
          </span>{' '}
          passive points
        </span>
        <span className="text-zinc-700">·</span>
        <span>{tree.allocatedNotables.length} notables</span>
      </div>

      <div className="absolute right-3 top-12 sm:top-3 flex gap-1">
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView((current) => {
              if (!current) return current;
              const next = zoomView(current, current.w * 1.35, 0.5, 0.5, tree.bounds);
              return sameView(current, next) ? current : next;
            });
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView((current) => {
              if (!current) return current;
              const next = zoomView(current, current.w / 1.35, 0.5, 0.5, tree.bounds);
              return sameView(current, next) ? current : next;
            });
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView(fitView(tree.allocatedSet.size > 0
              ? tree.nodes.filter((node) => tree.allocatedSet.has(node.id))
              : tree.nodes, tree.bounds));
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >
          fit
        </button>
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView(tree.bounds);
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >
          all
        </button>
      </div>

      {tooltip && (
        <div
          className="pointer-events-none fixed z-50 w-72 rounded-lg border border-ink-600 bg-ink-900/95 p-3 text-xs shadow-xl"
          style={{ left: tooltipLeft, top: tooltipTop }}
        >
          <p className="font-semibold text-gold-300">
            {tooltip.node.name || `Node ${tooltip.node.id}`}
          </p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-zinc-400">
            {nodeKind(tooltip.node)}
            {tree.changeById.has(tooltip.node.id)
              ? ` · ${tree.changeById.get(tooltip.node.id)}`
              : tree.allocatedSet.has(tooltip.node.id)
                ? ' · allocated'
                : ''}
          </p>
          {tooltip.node.classesStart?.length ? (
            <p className="mt-1 text-[11px] text-zinc-400">
              {tooltip.node.classesStart.join(' · ')}
            </p>
          ) : null}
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

      <p id={instructionsId} className="sr-only">
        Path of Exile 2 passive tree, one focus stop. Use the arrow keys to move
        to the nearest node in that direction; its name, type, allocation and
        stats are announced. Escape dismisses the node details but keeps your
        place, so the next arrow key continues from the same node; moving focus
        away dismisses them. Arrow keys never change the allocation or the zoom.
      </p>

      <figcaption className="mt-2 text-xs text-zinc-400">
        {allocated.length} points and {tree.allocatedNotables.length} notables at {label}.
        Hover a node to read it; click to pin it, and scrolling or Escape dismisses
        it. With the tree focused, the arrow keys step between neighbouring nodes
        and announce them. Scroll to zoom; drag pans once you are zoomed in.{' '}
        <span className="text-zinc-300">fit</span> frames the points you took,{' '}
        <span className="text-zinc-300">all</span> shows the whole tree.
      </figcaption>

      <p className="sr-only" role="status" aria-live="polite">
        {tooltip ? describeNode(tooltip.node) : announcement ?? ''}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#d4a84f]" /> allocated
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#48566b]" /> notable / keystone
        </span>
        <span>{allocated.length} nodes at this step</span>
      </div>

      {tree.previousSet && (
        <ul
          aria-label="Tree allocation changes"
          className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-zinc-400"
        >
          <li><span className="text-emerald-300">●</span> New</li>
          <li><span className="text-gold-300">●</span> Retained</li>
          <li><span className="text-rose-300">○</span> Refunded</li>
        </ul>
      )}

      {tree.allocatedNotables.length > 0 && (
        <div className="mt-2 border-t border-ink-800 px-1 pt-2">
          <p className="text-[9px] uppercase tracking-[0.16em] text-zinc-400">
            Allocated notables
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-400">
            {tree.allocatedNotables.map((node) => node.name).filter(Boolean).join(' · ')}
          </p>
        </div>
      )}
    </figure>
  );
}
