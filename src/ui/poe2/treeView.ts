export interface Poe2TreeView {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TreePoint {
  x: number;
  y: number;
}

export const MIN_ZOOM_FRACTION = 0.02;

export function treeBounds(
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
): Poe2TreeView {
  const width = Math.max(bounds.maxX - bounds.minX, 1);
  const height = Math.max(bounds.maxY - bounds.minY, 1);
  const padding = Math.max(width, height) * 0.025;
  return {
    x: bounds.minX - padding,
    y: bounds.minY - padding,
    w: width + padding * 2,
    h: height + padding * 2,
  };
}

function clampAxis(start: number, size: number, fullStart: number, fullSize: number) {
  if (size >= fullSize) return fullStart + (fullSize - size) / 2;
  return Math.min(Math.max(start, fullStart), fullStart + fullSize - size);
}

export function clampTreeView(view: Poe2TreeView, full: Poe2TreeView): Poe2TreeView {
  const x = clampAxis(view.x, view.w, full.x, full.w);
  const y = clampAxis(view.y, view.h, full.y, full.h);
  return x === view.x && y === view.y ? view : { ...view, x, y };
}

export function zoomTreeView(
  view: Poe2TreeView,
  width: number,
  fx: number,
  fy: number,
  full: Poe2TreeView,
): Poe2TreeView {
  const nextWidth = Math.min(Math.max(width, full.w * MIN_ZOOM_FRACTION), full.w);
  const ratio = nextWidth / view.w;
  return clampTreeView({
    x: view.x + (view.w - nextWidth) * fx,
    y: view.y + (view.h - view.h * ratio) * fy,
    w: nextWidth,
    h: view.h * ratio,
  }, full);
}

export function panTreeView(
  view: Poe2TreeView,
  dx: number,
  dy: number,
  pixelsPerUnit: number,
  full: Poe2TreeView,
): Poe2TreeView {
  if (!(pixelsPerUnit > 0)) return view;
  return clampTreeView({
    ...view,
    x: view.x - dx / pixelsPerUnit,
    y: view.y - dy / pixelsPerUnit,
  }, full);
}

export function centerTreeView(
  point: TreePoint,
  current: Poe2TreeView,
  full: Poe2TreeView,
): Poe2TreeView {
  return clampTreeView({
    ...current,
    x: point.x - current.w / 2,
    y: point.y - current.h / 2,
  }, full);
}

export function fitTreeView(points: readonly TreePoint[], full: Poe2TreeView): Poe2TreeView {
  if (points.length === 0) return full;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const width = Math.max(maxX - minX, 1);
  const height = Math.max(maxY - minY, 1);
  const padding = Math.max(width, height) * 0.12;
  const aspect = full.h / full.w;
  const w = Math.min(
    full.w,
    Math.max(width + padding * 2, (height + padding * 2) / aspect, full.w * MIN_ZOOM_FRACTION),
  );
  const h = w * aspect;
  return clampTreeView({
    x: (minX + maxX - w) / 2,
    y: (minY + maxY - h) / 2,
    w,
    h,
  }, full);
}

export function treeFocalPoint(
  view: Poe2TreeView,
  rect: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
): { fx: number; fy: number } {
  if (!(rect.width > 0) || !(rect.height > 0)) return { fx: 0.5, fy: 0.5 };
  const scale = Math.min(rect.width / view.w, rect.height / view.h);
  const drawnWidth = view.w * scale;
  const drawnHeight = view.h * scale;
  const offsetX = (rect.width - drawnWidth) / 2;
  const offsetY = (rect.height - drawnHeight) / 2;
  return {
    fx: Math.min(Math.max((clientX - rect.left - offsetX) / drawnWidth, 0), 1),
    fy: Math.min(Math.max((clientY - rect.top - offsetY) / drawnHeight, 0), 1),
  };
}
