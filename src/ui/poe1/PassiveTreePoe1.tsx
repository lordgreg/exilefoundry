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
import type { TreeView } from '../../core/builds/types.ts';
import { treeProgression } from './treeProgression.ts';
import type { StepRoute } from '../../core/builds/tree-route.ts';
import { boundsOf, centerView, fitView, focalPoint, focusPoint, panView, pinchView, zoomView } from '../treeView.ts';
import type { View } from '../treeView.ts';
import { directionForKey, nextNodeInDirection } from '../treeKeyboard.ts';
import TreeRouteList, { limbColour } from '../build/TreeRouteList.tsx';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';
import type { OfficialPoe1TreeBackground } from '../assets/officialTreeArtwork.ts';
import { trimConnectionToNodes, TREE_CONNECTION } from '../treeConnectionStyle.ts';

interface GeometryNode {
  id: number;
  x: number;
  y: number;
  notable: boolean;
  keystone: boolean;
  socket: boolean;
  name: string;
  stats?: string[];
}

interface Geometry {
  version: string;
  nodes: GeometryNode[];
  edges: [number, number][];
}

interface Tooltip {
  node: GeometryNode;
  x: number;
  y: number;
}

let geometryPromise: Promise<Geometry> | null = null;

/** A zoom-out at the whole-tree view computes the same view; skip the redraw. */
function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

const spriteImages = new Map<string, Promise<HTMLImageElement | null>>();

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

/** Loaded lazily; the full tree is ~450 kB the builder never needs. */
function loadGeometry(): Promise<Geometry> {
  geometryPromise ??= import('../../generated/poe1/tree-geometry.json').then(
    (module) => module.default as unknown as Geometry,
  );
  return geometryPromise;
}

/** Node radius in CSS pixels at the whole-tree view. */
const NODE_PX = 2.4;
/** Largest a node gets when you zoom in. */
const NODE_MAX_PX = 7;
/** Hit target radius in CSS pixels. */
const HIT_PX = 7;
/** How much bigger an allocated node is drawn than an unallocated one. */
const TAKEN_SCALE = 1.35;

/**
 * Measures the SVG so node radius can be a fixed number of CSS pixels.
 *
 * Takes the element, not a ref: the SVG only exists after the geometry
 * loads, so a ref-based effect would run once against null and never see
 * the element. A state-backed ref makes the element a dependency, so the
 * observer attaches on the render that first draws it.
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

/**
 * The allocated tree drawn over the full constellation, the way the game does.
 *
 * It opens on the whole tree so the constellation is recognisable, then zooms
 * to whatever you ask for — except on a step that grows points in more than one
 * direction, which opens framed on the points it adds, because that is what the
 * numbering is about. Node radius is a fixed number of CSS pixels, so nodes stay
 * readable at every zoom instead of turning into blobs when the view fits six
 * nodes.
 *
 * Hovering a node shows its name and stats; clicking pins the tooltip for
 * touch. Hit targets are delegated to the SVG so 2,500 nodes do not each need
 * their own listener.
 *
 * Every hook runs before the early return: React #310 is what happens when a
 * hook count changes between renders.
 */
export default function PassiveTreePoe1({
  tree,
  previousTree,
  label,
  route,
  treeArt,
  treeBackgrounds = [],
}: {
  tree: TreeView;
  previousTree?: TreeView;
  label: string;
  /** Which direction this step's points go in, and in what order (docs/STEPS.md). */
  route?: StepRoute;
  /** Optional opt-in local tree art; omitted in production and by default. */
  treeArt?: (nodeId: number, allocated: boolean) => TreeSpriteFrame | undefined;
  treeBackgrounds?: readonly OfficialPoe1TreeBackground[];
}) {
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [geometryFailed, setGeometryFailed] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const [pulseNode, setPulseNode] = useState<number | null>(null);
  const [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const artworkCanvas = useRef<HTMLCanvasElement | null>(null);
  /** The node the arrow keys move from; keyboard-only, so pointer gestures are untouched. */
  const [keyboardNode, setKeyboardNode] = useState<number | null>(null);
  /** A dismissal notice replaces the live description until the next node is picked. */
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const instructionsId = useId();
  const [hoveredLimb, setHoveredLimb] = useState<number | null>(null);
  const [pinnedLimb, setPinnedLimb] = useState<number | null>(null);
  const size = useElementSize(svg);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  /** A clicked node keeps its tooltip until the page moves or it is dismissed. */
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
  /** The step's directions are framed once, never again over a manual zoom. */
  const framed = useRef(false);

  const hideTooltip = useCallback(() => {
    pinned.current = false;
    setKeyboardNode(null);
    setTooltip(null);
    setAnnouncement(null);
  }, []);

  // Picking a node supersedes a dismissal notice. Both pointer and arrow
  // selection go through the tooltip, so this keeps the live region from
  // replaying an old message once details are showing again.
  useEffect(() => {
    if (tooltip) setAnnouncement(null);
  }, [tooltip]);

  // The tooltip is fixed-positioned, so it would otherwise float over the page
  // after a scroll or a fast pointer exit. Any scroll, resize, Escape or window
  // blur dismisses it; this is the reported "tooltip stays after scrolling".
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

  useEffect(() => {
    let cancelled = false;
    void loadGeometry()
      .then((loaded) => {
        if (cancelled) return;
        setGeometry(loaded);
        setView(boundsOf(loaded.nodes));
      })
      .catch(() => {
        if (!cancelled) setGeometryFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const full = useMemo(() => (geometry ? boundsOf(geometry.nodes) : null), [geometry]);

  const taken = useMemo(() => new Set(tree.nodes.map((node) => node.id)), [tree]);
  const previousTaken = useMemo(
    () => new Set(previousTree?.nodes.map((node) => node.id) ?? []),
    [previousTree],
  );
  const takenNotable = useMemo(
    () => new Set(tree.nodes.filter((node) => node.notable).map((node) => node.id)),
    [tree],
  );
  const progression = useMemo(() => treeProgression(tree, previousTree), [tree, previousTree]);
  const byId = useMemo(() => {
    const map = new Map<number, GeometryNode>();
    for (const node of geometry?.nodes ?? []) map.set(node.id, node);
    return map;
  }, [geometry]);
  const jewelByNode = useMemo(
    () => new Map((tree.jewels ?? []).map((jewel) => [jewel.node, jewel])),
    [tree],
  );
  const points = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    for (const node of geometry?.nodes ?? []) map.set(node.id, { x: node.x, y: node.y });
    return map;
  }, [geometry]);

  const namedLimbs = route?.limbs.filter((limb) => limb.payoff !== null) ?? [];

  /**
   * A step with more than one direction opens framed on the points it adds: the
   * whole constellation is the default view, but numbers scattered across it
   * answer nothing. The `all` button still shows the whole tree.
   */
  useEffect(() => {
    if (framed.current || !full || !route || namedLimbs.length < 2) return;
    const added = route.limbs
      .flatMap((limb) => limb.nodes)
      .map((id) => points.get(id))
      .filter((point): point is { x: number; y: number } => Boolean(point));
    if (added.length === 0) return;
    framed.current = true;
    setView(fitView(added, full));
  }, [full, namedLimbs.length, points, route]);

  const focusJewel = useCallback(
    (nodeId: number) => {
      const point = points.get(nodeId);
      if (!point || !full) return;
      hideTooltip();
      setView(focusPoint(point, full, 0.22));
      setPulseNode(nodeId);
    },
    [points, full, hideTooltip],
  );

  /**
   * A numbered route entry resolves to its payoff's exact node id. Centring
   * keeps the zoom the reader chose, pulses the node and scrolls the map back
   * into view; the step, its allocation and the URL are never touched.
   */
  const focusRouteNode = useCallback(
    (nodeId: number) => {
      const point = points.get(nodeId);
      if (!point || !full) return;
      hideTooltip();
      setView((current) => (current ? centerView(point, current, full) : current));
      setPulseNode(nodeId);
      svg?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    },
    [points, full, hideTooltip, svg],
  );

  useEffect(() => {
    if (pulseNode === null) return;
    const timer = setTimeout(() => setPulseNode(null), 2600);
    return () => clearTimeout(timer);
  }, [pulseNode]);

  // Scale maps tree units to CSS pixels. Nodes grow slowly with zoom so the
  // whole constellation stays legible and a zoomed-in cluster stays readable.
  const scale =
    view && size.w > 0 && size.h > 0
      ? Math.min(size.w / view.w, size.h / view.h)
      : 0;
  const fullScale = full && size.w > 0 && size.h > 0
    ? Math.min(size.w / full.w, size.h / full.h)
    : 0;
  const zoom = fullScale > 0 ? Math.max(scale / fullScale, 1) : 1;
  const radiusPx = Math.min(NODE_PX * Math.sqrt(zoom), NODE_MAX_PX);
  const radius = scale > 0 ? radiusPx / scale : 0;
  const notableRadius = radius * 1.5;
  const hitRadius = scale > 0 ? Math.min(HIT_PX, radiusPx * 2.2) / scale : 0;
  const strokeWidth = TREE_CONNECTION.inactive.width;

  const staticLayer = useMemo(() => {
    if (!geometry || treeArt) return null;
    return (
      <g
        stroke={TREE_CONNECTION.inactive.color}
        strokeOpacity={TREE_CONNECTION.inactive.opacity}
        strokeWidth={strokeWidth}
        vectorEffect="non-scaling-stroke"
      >
        {geometry.edges.map(([from, to]) => {
          const a = points.get(from);
          const b = points.get(to);
          if (!a || !b) return null;
          const fromNode = byId.get(from);
          const toNode = byId.get(to);
          const aRadius = fromNode
            ? Math.max(fromNode.notable ? notableRadius : radius, 2)
            : 0;
          const bRadius = toNode
            ? Math.max(toNode.notable ? notableRadius : radius, 2)
            : 0;
          const line = trimConnectionToNodes(a, b, aRadius, bRadius);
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
  }, [geometry, points, byId, radius, notableRadius, strokeWidth, treeArt]);

  const nodeLayer = useMemo(() => {
    if (!geometry || treeArt) return null;
    return (
      <g>
        {geometry.nodes.map((node) => {
          const isTaken = taken.has(node.id);
          const isNotable = takenNotable.has(node.id);
          const base = isNotable ? notableRadius : node.notable ? notableRadius * 0.9 : radius;
          const r = isTaken ? base * TAKEN_SCALE : base;
          return (
            <circle
              key={`g${node.id}`}
              cx={node.x}
              cy={node.y}
              r={r}
              fill={
                progression.get(node.id) === 'new'
                  ? '#78d6a0'
                  : isTaken
                    ? isNotable
                      ? '#e0c070'
                      : '#c9b27a'
                    : node.keystone
                      ? '#2a2118'
                      : '#0b0d12'
              }
              stroke={
                progression.get(node.id) === 'new'
                  ? '#b5ffce'
                  : progression.get(node.id) === 'refunded'
                    ? '#ff8b8b'
                    : isTaken
                      ? '#f0d898'
                      : node.socket
                        ? '#4a7fb5'
                        : node.keystone
                          ? '#8a6d3b'
                          : '#3a4a60'
              }
              strokeWidth={strokeWidth}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </g>
    );
  }, [geometry, taken, takenNotable, progression, radius, notableRadius, strokeWidth, treeArt]);

  const artworkNodes = useMemo(() => {
    if (!treeArt || !geometry) return [];
    return geometry.nodes.map((node) => ({
      node,
      isTaken: taken.has(node.id),
      isNotable: takenNotable.has(node.id),
      change: progression.get(node.id),
      frame: treeArt(node.id, taken.has(node.id)),
    }));
  }, [geometry, progression, taken, takenNotable, treeArt]);
  const artworkUrls = useMemo(
    () => [...new Set([
      ...artworkNodes.flatMap(({ frame }) => frame
        ? [frame.href, ...(frame.overlay ? [frame.overlay.href] : [])]
        : []),
      ...treeBackgrounds.map(({ frame }) => frame.href),
    ])],
    [artworkNodes, treeBackgrounds],
  );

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
    if (!canvas || !treeArt || size.w <= 0 || size.h <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(size.w * dpr);
    const height = Math.round(size.h * dpr);
    canvasScale.current = dpr;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }, [size.h, size.w, treeArt]);

  useEffect(() => {
    const canvas = artworkCanvas.current;
    if (!canvas || !treeArt || !geometry || !view || size.w <= 0 || size.h <= 0) return;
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

    for (const background of treeBackgrounds) {
      const image = images.get(background.frame.href);
      if (!image) continue;
      const width = background.frame.width * 2 * pixelsPerUnit;
      const height = background.frame.height * 2 * pixelsPerUnit;
      const centerX = x(background.x);
      const centerY = y(background.y);
      if (!nodeVisible(centerX, centerY, Math.max(width, height) / 2)) continue;
      context.globalAlpha = background.half ? 0.18 : 0.14;
      context.drawImage(
        image,
        background.frame.x,
        background.frame.y,
        background.frame.width,
        background.frame.height,
        centerX - width / 2,
        centerY - height / 2,
        width,
        height,
      );
    }
    context.globalAlpha = 1;

    const nodeRadii = new Map<number, number>();
    for (const { node, isTaken, isNotable, frame } of artworkNodes) {
      const base = isNotable
        ? notableRadius
        : node.notable
          ? notableRadius * 0.9
          : radius;
      const iconDiameter = frame
        ? Math.max(frame.width, base * (isTaken ? TAKEN_SCALE : 1) * 2.4) *
          pixelsPerUnit
        : base * (isTaken ? TAKEN_SCALE : 1) * 2 * pixelsPerUnit;
      const frameDiameter = frame?.overlay
        ? iconDiameter * (frame.overlay.width / frame.width)
        : iconDiameter;
      nodeRadii.set(node.id, Math.max(iconDiameter, frameDiameter) / 2);
    }

    context.beginPath();
    context.strokeStyle = TREE_CONNECTION.inactive.color;
    context.globalAlpha = TREE_CONNECTION.inactive.opacity;
    context.lineWidth = TREE_CONNECTION.inactive.width;
    for (const [from, to] of geometry.edges) {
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
        isNew: previousTree !== undefined &&
          (!previousTaken.has(from) || !previousTaken.has(to)),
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
        ? TREE_CONNECTION.colors.poe1New
        : TREE_CONNECTION.colors.poe1Allocated;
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
    for (const { node, isTaken, isNotable, frame } of artworkNodes) {
      if (!frame) continue;
      const base = isNotable
        ? notableRadius
        : node.notable
          ? notableRadius * 0.9
          : radius;
      const diameter = Math.max(frame.width, base * (isTaken ? TAKEN_SCALE : 1) * 2.4)
        * pixelsPerUnit;
      const centerX = x(node.x);
      const centerY = y(node.y);
      if (!nodeVisible(centerX, centerY, diameter / 2)) continue;
      context.globalAlpha = isTaken ? 1 : 0.62;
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

    for (const { node, isTaken, isNotable, change, frame } of artworkNodes) {
      const base = isNotable ? notableRadius : node.notable ? notableRadius * 0.9 : radius;
      const nodeRadius = base * (isTaken ? TAKEN_SCALE : 1) * pixelsPerUnit;
      const centerX = x(node.x);
      const centerY = y(node.y);
      if (!nodeVisible(centerX, centerY, nodeRadius)) continue;
      context.beginPath();
      context.arc(centerX, centerY, nodeRadius, 0, Math.PI * 2);
      context.fillStyle = change === 'new'
        ? '#78d6a0'
        : isTaken
          ? isNotable
            ? '#e0c070'
            : '#c9b27a'
          : node.keystone
            ? '#2a2118'
            : 'transparent';
      if (!frame || !images.get(frame.href)) context.fill();
      context.strokeStyle = change === 'new'
        ? '#b5ffce'
        : change === 'refunded'
          ? '#ff8b8b'
          : isTaken
            ? '#f0d898'
            : node.socket
              ? '#4a7fb5'
              : node.keystone
                ? '#8a6d3b'
                : '#3a4a60';
      context.lineWidth = strokeWidth;
      context.stroke();
    }

  }, [
    geometry,
    notableRadius,
    artworkNodes,
    points,
    previousTaken,
    radius,
    size.h,
    size.w,
    spritesVersion,
    strokeWidth,
    tree,
    treeArt,
    treeBackgrounds,
    previousTree,
    view,
  ]);

  const takenLayer = useMemo(() => {
    if (!geometry || treeArt) return null;
    const activeEdges = tree.edges.flatMap(([from, to]) => {
      const a = points.get(from);
      const b = points.get(to);
      if (!a || !b) return [];
      const fromNode = byId.get(from);
      const toNode = byId.get(to);
      if (!fromNode || !toNode) return [];
      const fromBase = takenNotable.has(from) || fromNode.notable ? notableRadius : radius;
      const toBase = takenNotable.has(to) || toNode.notable ? notableRadius : radius;
      const line = trimConnectionToNodes(
        a,
        b,
        fromBase * TAKEN_SCALE,
        toBase * TAKEN_SCALE,
      );
      return line ? [{
        ...line,
        isNew: previousTree !== undefined &&
          (!previousTaken.has(from) || !previousTaken.has(to)),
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
            <line key={`tc${index}`} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y}
              vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        {[false, true].map((isNew) => (
          <g
            key={String(isNew)}
            stroke={isNew ? TREE_CONNECTION.colors.poe1New : TREE_CONNECTION.colors.poe1Allocated}
            strokeOpacity={TREE_CONNECTION.active.opacity}
            strokeWidth={TREE_CONNECTION.active.coreWidth}
          >
            {activeEdges.filter((edge) => edge.isNew === isNew).map((edge, index) => (
              <line key={`${isNew}-${index}`} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y}
                vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        ))}
      </g>
    );
  }, [
    geometry,
    points,
    byId,
    tree,
    takenNotable,
    radius,
    notableRadius,
    previousTree,
    previousTaken,
    treeArt,
  ]);

  const jewelLayer = useMemo(() => {
    if (!geometry) return null;
    return (
      <g>
        {[...jewelByNode.entries()].map(([nodeId, jewel]) => {
          const point = points.get(nodeId);
          if (!point) return null;
          const size = Math.max(radius * 2.1, 5);
          return (
            <g key={`jewel-${nodeId}`} pointerEvents="none">
              <rect
                x={point.x - size}
                y={point.y - size}
                width={size * 2}
                height={size * 2}
                transform={`rotate(45 ${point.x} ${point.y})`}
                fill="#5b9bd5"
                stroke="#d7ecff"
                strokeWidth={strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
              <title>{`${jewel.label}: ${jewel.base}`}</title>
            </g>
          );
        })}
      </g>
    );
  }, [geometry, jewelByNode, points, radius, strokeWidth]);

  const pulseLayer = (() => {
    if (pulseNode === null) return null;
    const point = points.get(pulseNode);
    if (!point) return null;
    const base = Math.max(radius * 3.4, 10);
    return (
      <g pointerEvents="none">
        <circle
          cx={point.x}
          cy={point.y}
          r={base}
          fill="none"
          stroke="#f3e6bd"
          strokeWidth={strokeWidth * 1.8}
          vectorEffect="non-scaling-stroke"
          data-focus-node={pulseNode}
        >
          <animate
            attributeName="r"
            values={`${base};${base * 2.2};${base}`}
            dur="0.9s"
            repeatCount="3"
          />
          <animate
            attributeName="opacity"
            values="1;0.15;1"
            dur="0.9s"
            repeatCount="3"
          />
        </circle>
      </g>
    );
  })();

  const hoverLayer = tooltip ? (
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
  ) : null;

  // A new step is a new set of directions; a limb index from the last one means
  // nothing here.
  useEffect(() => {
    setHoveredLimb(null);
    setPinnedLimb(null);
  }, [route]);

  /**
   * Numbers on the first node of each direction, and — while one direction is
   * hovered or pinned — that limb drawn over the tree in its own colour.
   *
   * Not a scrim: covering the constellation to isolate one limb leaves a few
   * dots of highlight on a dark page, which reads as "the map broke". The map
   * stays readable; the chosen direction gets thick coloured edges and a ring on
   * every node, and the other badges step back.
   *
   * Sizes are in tree units derived from the view, so a badge stays the same
   * number of pixels at every zoom — the nodes themselves shrink to dots when
   * the whole constellation is in frame.
   */
  const routeLayer = useMemo(() => {
    if (!geometry || !view || !route) return null;
    const named = route.limbs.filter((limb) => limb.payoff !== null);
    if (named.length < 2) return null;
    const focusIndex = hoveredLimb ?? pinnedLimb;
    const focused = focusIndex === null ? undefined : route.limbs[focusIndex];
    const focusedSet = focused ? new Set(focused.nodes) : null;
    // `scale` is the component's own CSS pixels per tree unit, which already
    // accounts for the axis the view is letterboxed on. Deriving this from the
    // element width instead made every badge half size on a portrait view.
    const unitsPerPx = scale > 0 ? 1 / scale : 0;
    if (unitsPerPx <= 0) return null;
    const badgeRadius = 11 * unitsPerPx;
    /**
     * A node is a couple of pixels wide at whole-tree zoom, so the ring has to
     * be a pixel count too — but only just bigger than the node, or the rings
     * dwarf the badge that carries the number.
     */
    const ringOf = (id: number) =>
      Math.max((byId.get(id)?.notable ? notableRadius : radius) * 1.7, 4 * unitsPerPx);

    return (
      <>
        {focused && focusedSet && (
          <g pointerEvents="none">
            <g
              stroke={limbColour(route.limbs.indexOf(focused))}
              strokeWidth={strokeWidth * 3.2}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              opacity={0.95}
            >
              {tree.edges
                .filter(([from, to]) => focusedSet.has(from) && focusedSet.has(to))
                .map(([from, to]) => {
                  const a = points.get(from);
                  const b = points.get(to);
                  if (!a || !b) return null;
                  return <line key={`r${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
                })}
            </g>
            <g
              fill="none"
              stroke={limbColour(route.limbs.indexOf(focused))}
              strokeWidth={strokeWidth * 1.8}
              vectorEffect="non-scaling-stroke"
            >
              {focused.nodes.map((id) => {
                const point = points.get(id);
                if (!point) return null;
                return (
                  <circle key={`rr${id}`} cx={point.x} cy={point.y} r={ringOf(id)} />
                );
              })}
            </g>
            <g>
              {focused.nodes.map((id) => {
                const point = points.get(id);
                const node = byId.get(id);
                if (!point) return null;
                return (
                  <circle
                    key={`rn${id}`}
                    cx={point.x}
                    cy={point.y}
                    r={Math.max((node?.notable ? notableRadius : radius) * TAKEN_SCALE, 2.4 * unitsPerPx)}
                    fill={limbColour(route.limbs.indexOf(focused))}
                  />
                );
              })}
            </g>
            {focused.payoff && points.get(focused.payoff.id) && (
              <circle
                cx={points.get(focused.payoff.id)!.x}
                cy={points.get(focused.payoff.id)!.y}
                r={13 * unitsPerPx}
                fill="none"
                stroke={limbColour(route.limbs.indexOf(focused))}
                strokeWidth={strokeWidth * 2}
                vectorEffect="non-scaling-stroke"
                opacity={0.9}
              />
            )}
          </g>
        )}
        <g pointerEvents="none">
          {named.map((limb) => {
            const at = points.get(limb.entry);
            if (!at) return null;
            const to = limb.payoff ? points.get(limb.payoff.id) : undefined;
            // Sit the badge outside the limb so it never covers the path it labels.
            const awayX = to && (to.x !== at.x || to.y !== at.y) ? at.x - to.x : 0;
            const awayY = to && (to.x !== at.x || to.y !== at.y) ? at.y - to.y : -1;
            const length = Math.hypot(awayX, awayY) || 1;
            const x = at.x + (awayX / length) * badgeRadius * 1.9;
            const y = at.y + (awayY / length) * badgeRadius * 1.9;
            const colour = limbColour(route.limbs.indexOf(limb));
            const faded = Boolean(focused) && focused !== limb;
            return (
              <g key={`badge-${limb.entry}-${limb.rank}`} opacity={faded ? 0.3 : 1}>
                {/* Solid, like the list's colour dots: an outline badge is a
                    smudge at the scale a whole-tree view actually draws. */}
                <circle
                  cx={x}
                  cy={y}
                  r={badgeRadius}
                  fill={colour}
                  stroke="#0b0d12"
                  strokeWidth={strokeWidth * 1.5}
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={x}
                  y={y + badgeRadius * 0.36}
                  textAnchor="middle"
                  fill="#0b0d12"
                  fontSize={badgeRadius * 1.2}
                  fontWeight={700}
                  fontFamily="inherit"
                >
                  {limb.rank}
                </text>
              </g>
            );
          })}
        </g>
      </>
    );
  }, [
    byId,
    geometry,
    hoveredLimb,
    notableRadius,
    pinnedLimb,
    points,
    radius,
    route,
    scale,
    strokeWidth,
    tree,
    view,
  ]);

  // One transparent surface covers the tree, so pointer picking happens in tree
  // units. A circle per node rewrote thousands of SVG attributes on every wheel
  // step, and pointer capture retargeted clicks away from those circles.
  const hitLayer = useMemo(() => {
    if (!geometry) return null;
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
  }, [geometry, view]);

  const pick = useCallback(
    (event: ReactMouseEvent | ReactPointerEvent) => {
      if (!geometry || !view || !svg) return null;
      const rect = svg.getBoundingClientRect();
      const pixelsPerUnit = Math.min(rect.width / view.w, rect.height / view.h);
      if (!(pixelsPerUnit > 0)) return null;
      const offsetX = (rect.width - view.w * pixelsPerUnit) / 2;
      const offsetY = (rect.height - view.h * pixelsPerUnit) / 2;
      const worldX = view.x + (event.clientX - rect.left - offsetX) / pixelsPerUnit;
      const worldY = view.y + (event.clientY - rect.top - offsetY) / pixelsPerUnit;
      // `hitRadius` is already in tree units, matching the screen-pixel target.
      let nearest: GeometryNode | null = null;
      let closest = hitRadius * hitRadius;
      for (const node of geometry.nodes) {
        const dx = node.x - worldX;
        const dy = node.y - worldY;
        const distance = dx * dx + dy * dy;
        if (distance <= closest) {
          closest = distance;
          nearest = node;
        }
      }
      return nearest ? { node: nearest, x: event.clientX, y: event.clientY } : null;
    },
    [geometry, hitRadius, svg, view],
  );

  const startPinch = useCallback(() => {
    const points = twoPointerGesture(pointers.current);
    if (!points || !view || !full || !svg) return;
    const focal = focalPoint(view, svg.getBoundingClientRect(), points.midX, points.midY);
    pinch.current = { start: view, distance: points.distance, fx: focal.fx, fy: focal.fy };
    drag.current = null;
    down.current = null;
    suppressClick.current = true;
    hideTooltip();
  }, [view, full, svg, hideTooltip]);

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (pointers.current.has(event.pointerId)) {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }
      const gesture = pinch.current;
      if (gesture && pointers.current.size >= 2 && full && svg) {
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
              full,
            );
            return next.x === current.x && next.y === current.y &&
              next.w === current.w && next.h === current.h
              ? current
              : next;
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
          if (!current || !full) return current;
          const next = panView(current, dx, dy, scale, full);
          return sameView(current, next) ? current : next;
        });
        return;
      }
      const hit = pick(event);
      if (hit) {
        setTooltip(hit);
        // Continuing with the arrow keys from the node under the pointer is
        // what readers expect; the gesture itself is unchanged.
        setKeyboardNode(hit.node.id);
      } else if (!pinned.current) {
        setTooltip(null);
      }
    },
    [pick, scale, full, hideTooltip, svg],
  );

  const onPointerLeave = useCallback((event: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size >= 2) startPinch();
    else pinch.current = null;
    drag.current = null;
    // A hover tooltip must not outlive the pointer. A pinned one survives until
    // the page scrolls, Escape, or a click elsewhere.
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
      if (hit) setKeyboardNode(hit.node.id);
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
      if (hit) setKeyboardNode(hit.node.id);
      setTooltip(hit);
    },
    [pick],
  );

  // Native listener so preventDefault works; React's wheel handler is passive.
  useEffect(() => {
    if (!svg || !full) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(event.deltaY * 0.0015);
      const rect = svg.getBoundingClientRect();
      hideTooltip();
      setView((current) => {
        if (!current) return current;
        const { fx, fy } = focalPoint(current, rect, event.clientX, event.clientY);
        const next = zoomView(current, current.w * factor, fx, fy, full);
        return sameView(current, next) ? current : next;
      });
    };
    svg.addEventListener('wheel', handler, { passive: false });
    return () => svg.removeEventListener('wheel', handler);
  }, [svg, full, hideTooltip]);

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

  if (geometryFailed) {
    return (
      <section
        role="alert"
        className="rounded-lg border border-ink-700 bg-ink-950 p-4 text-sm text-zinc-300"
      >
        <p className="font-semibold text-zinc-100">Passive tree preview unavailable</p>
        <p className="mt-1 text-zinc-400">
          The tree data could not be loaded. The authored allocation for {label} is preserved:
          {' '}{tree.nodes.length} allocated nodes.
        </p>
        {tree.nodes.length > 0 && (
          <ul className="mt-2 max-h-48 list-inside list-disc overflow-y-auto text-xs text-zinc-400">
            {tree.nodes.map((node) => (
              <li key={node.id}>{node.name || `Node ${node.id}`} (ID {node.id})</li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  if (!geometry || !view) {
    return <p className="text-sm text-zinc-400">Loading the tree…</p>;
  }

  const tooltipLeft = Math.min(tooltip ? tooltip.x + 14 : 0, window.innerWidth - 320);
  const tooltipTop = Math.min(tooltip ? tooltip.y + 14 : 0, window.innerHeight - 220);
  const tooltipJewel = tooltip ? jewelByNode.get(tooltip.node.id) : undefined;

  /**
   * The announced form of the tooltip: its visible text plus the comparisons a
   * screen reader cannot infer from colour. Only geometry facts are used.
   */
  const describeNode = (node: GeometryNode): string => {
    const kind = node.keystone
      ? 'Keystone'
      : node.notable
        ? 'Notable'
        : node.socket
          ? 'Jewel socket'
          : 'Passive node';
    const change = progression.get(node.id);
    const status =
      change === 'new'
        ? 'new since the comparison'
        : change === 'retained'
          ? 'allocated at both checkpoints'
          : change === 'refunded'
            ? 'refunded since the comparison'
            : taken.has(node.id)
              ? 'allocated'
              : 'not allocated';
    const jewel = jewelByNode.get(node.id);
    const stats = node.stats?.length
      ? node.stats.join('. ')
      : node.name.endsWith('Mastery')
        ? 'Mastery: choose one effect when you allocate it'
        : 'No stats recorded';
    return `${node.name || `Node ${node.id}`}. ${kind}. ${status}.${
      jewel ? ` ${jewel.label}: ${jewel.base}.` : ''
    } ${stats}.`;
  };

  /**
   * Arrow keys move to a spatial neighbour and reuse the pointer tooltip, but
   * anchor it near the tree instead of at a mouse position. The view, the
   * allocation, the route and the URL are never touched.
   */
  const onTreeKeyDown = (event: ReactKeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'Escape') {
      // Dismiss the visible details but keep the navigation origin, so the
      // next arrow continues from the same node. Stopping propagation keeps
      // the window-level Escape (there for pointer-pinned tooltips) from
      // resetting `keyboardNode`.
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
    // The focused tree owns the arrow keys even at an edge, so the page behind
    // it never scrolls away mid-navigation.
    event.preventDefault();
    const next = nextNodeInDirection(geometry.nodes, keyboardNode, direction);
    if (!next) return;
    const rect = svg.getBoundingClientRect();
    pinned.current = true;
    setKeyboardNode(next.id);
    setTooltip({ node: next, x: rect.left + 16, y: rect.top + 48 });
  };

  return (
    <figure className="relative">
      <div className="relative">
      {treeArt && (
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
        aria-label={`Passive tree at ${label}: ${tree.nodes.length} points, ${tree.notables.length} notables, ${tree.jewels?.length ?? 0} jewels`}
        aria-describedby={instructionsId}
        aria-keyshortcuts="ArrowUp ArrowRight ArrowDown ArrowLeft"
        className={`relative h-[34rem] w-full cursor-grab touch-none select-none rounded-lg border border-ink-700 ${
          treeArt ? 'bg-transparent' : 'bg-[#0b0d12]'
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
        {staticLayer}
        {takenLayer}
        {nodeLayer}
        {jewelLayer}
        {pulseLayer}
        {hoverLayer}
        {routeLayer}
        {hitLayer}
      </svg>
      </div>

      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded border border-ink-600 bg-ink-950/85 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-zinc-400">
        <span>
          <span className="text-sm font-semibold normal-case tracking-normal text-zinc-100">
            {tree.nodes.length}
          </span>{' '}
          passive points
        </span>
        <span className="text-zinc-700">·</span>
        <span>{tree.notables.length} notables</span>
        {tree.jewels && tree.jewels.length > 0 && (
          <>
            <span className="text-zinc-700">·</span>
            <span>{tree.jewels.length} jewels</span>
          </>
        )}
      </div>

      <div className="absolute right-3 top-12 sm:top-3 flex gap-1">
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView((current) => {
              if (!current || !full) return current;
              const next = zoomView(current, current.w * 1.35, 0.5, 0.5, full);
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
              if (!current || !full) return current;
              const next = zoomView(current, current.w / 1.35, 0.5, 0.5, full);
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
            setView((current) => (full ? fitView(tree.nodes, full) : current));
          }}
          className="rounded border border-ink-600 bg-ink-900/80 px-2 py-1 text-xs text-zinc-300 hover:text-gold-300"
        >
          fit
        </button>
        <button
          type="button"
          onClick={() => {
            hideTooltip();
            setView(full);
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
            {tooltip.node.keystone
              ? 'Keystone'
              : tooltip.node.notable
                ? 'Notable'
                : tooltip.node.socket
                  ? 'Jewel socket'
                  : 'Passive'}
            {progression.has(tooltip.node.id)
              ? ` · ${progression.get(tooltip.node.id)}`
              : taken.has(tooltip.node.id)
                ? ' · allocated'
                : ''}
          </p>
          {tooltipJewel && (
            <p className="mt-1 rounded border border-[#3f4f8f] bg-[#1b2240]/60 px-2 py-1 text-[11px] text-[#b7d7ff]">
              {tooltipJewel.label} · {tooltipJewel.base}
            </p>
          )}
          {tooltip.node.stats?.length ? (
            <ul className="mt-2 space-y-1 text-zinc-300">
              {tooltip.node.stats.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : tooltip.node.name.endsWith('Mastery') ? (
            <p className="mt-2 text-zinc-400">
              Mastery — choose one effect when you allocate it.
            </p>
          ) : (
            <p className="mt-2 text-zinc-400">No stats recorded for this node.</p>
          )}
        </div>
      )}

      <p id={instructionsId} className="sr-only">
        Passive tree, one focus stop. Use the arrow keys to move to the nearest
        node in that direction; its name, type, allocation and stats are
        announced. Escape dismisses the node details but keeps your place, so
        the next arrow key continues from the same node; moving focus away from
        the tree dismisses them and resets the starting point. Arrow keys never
        change the allocation, the route or the zoom.
      </p>

      <figcaption className="mt-2 text-xs text-zinc-400">
        {tree.nodes.length} points and {tree.notables.length} notables at {label}. Hover a
        node to read it; click to pin it, and scrolling or Escape dismisses it. With the
        tree focused, the arrow keys step between neighbouring nodes and announce them.
        Scroll to zoom; drag pans once you are zoomed in.
        {namedLimbs.length >= 2 ? ' This step grows points in more than one direction, so it opens on those points.' : ''}{' '}
        <span className="text-zinc-300">fit</span> frames the points you took,{' '}
        <span className="text-zinc-300">all</span> shows the whole tree.
      </figcaption>

      <p className="sr-only" role="status" aria-live="polite">
        {tooltip ? describeNode(tooltip.node) : announcement ?? ''}
      </p>

      <p className="sr-only" aria-live="polite">
        {previousTree
          ? 'Tree comparison: green nodes are newly allocated, gold nodes are retained, and red outlined nodes were refunded since the comparison checkpoint.'
          : 'No comparison checkpoint is available. The allocation is shown without change highlighting.'}
      </p>
      <ul aria-label="Tree allocation changes" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-zinc-400">
        {previousTree ? (
          <>
            <li><span className="text-emerald-300">●</span> New</li>
            <li><span className="text-gold-300">●</span> Retained</li>
            <li><span className="text-rose-300">○</span> Refunded</li>
          </>
        ) : (
          <li>No comparison checkpoint — change highlighting is unavailable.</li>
        )}
      </ul>

      {tree.jewels && tree.jewels.length > 0 && (
        <div className="mt-2 rounded-md border border-[#3f4f8f]/70 bg-[#11182a]/60 px-2.5 py-2">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#7ea9d8]">
            Jewels at this step · blue diamonds on the tree · click to focus
          </p>
          <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-400">
            {tree.jewels.map((jewel) => (
              <li key={`${jewel.node}-${jewel.label}`}>
                <button
                  type="button"
                  onClick={() => focusJewel(jewel.node)}
                  className="inline-flex min-h-6 items-center rounded border border-transparent px-1.5 py-0.5 text-left underline-offset-2 hover:border-[#3f4f8f] hover:text-[#b7d7ff] hover:underline focus:border-[#3f4f8f] focus:outline-none"
                >
                  <span className="text-[#b7d7ff]">{jewel.label}</span> {jewel.base}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {route && (
        <TreeRouteList
          limbs={route.limbs}
          added={route.limbs.reduce((sum, limb) => sum + limb.points, 0)}
          hovered={hoveredLimb}
          pinned={pinnedLimb}
          onHover={setHoveredLimb}
          onPin={(index) => setPinnedLimb((current) => (current === index ? null : index))}
          onFocusNode={focusRouteNode}
          treeArt={treeArt}
        />
      )}
    </figure>
  );
}
