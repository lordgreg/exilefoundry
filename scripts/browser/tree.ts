import { requireOfficialTreeSource } from '../../src/core/assets/official-tree/sources.ts';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import treeFixture from './tree-fixture.json';
import poe1GeometryJson from '../../src/generated/poe1/tree-geometry.json';
import poe2GeometryJson from '../../src/generated/poe2/tree-geometry.json';
import PassiveTreePoe1 from '../../src/ui/poe1/PassiveTreePoe1.tsx';
import type { TreePoint, TreeView } from '../../src/core/builds/types.ts';
import PassiveTreePoe2 from '../../src/ui/poe2/PassiveTreePoe2.tsx';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function tooltipText() {
  return document.querySelector<HTMLElement>('[role="tooltip"]')?.textContent ?? '';
}

async function pressArrow(svg: SVGSVGElement) {
  svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function waitForTree(host: HTMLElement) {
  return new Promise<SVGSVGElement>((resolve, reject) => {
    // Harness timeout only; it is not a calibrated render-time budget.
    const deadline = performance.now() + 15_000;
    const poll = () => {
      const svg = host.querySelector<SVGSVGElement>('svg[role="group"]');
      if (svg) return resolve(svg);
      if (performance.now() > deadline) return reject(new Error('Passive tree render harness timed out after 15 seconds'));
      requestAnimationFrame(poll);
    };
    poll();
  });
}

function waitForTreeRemount(host: HTMLElement, previous: SVGSVGElement) {
  return new Promise<SVGSVGElement>((resolve, reject) => {
    // Harness timeout only; it is not a calibrated render-time budget.
    const deadline = performance.now() + 15_000;
    const poll = () => {
      const svg = host.querySelector<SVGSVGElement>('svg[role="group"]');
      if (svg && svg !== previous) return resolve(svg);
      if (performance.now() > deadline) return reject(new Error('Passive tree screenshot remount harness timed out after 15 seconds'));
      requestAnimationFrame(poll);
    };
    poll();
  });
}

async function navigateUntil(
  svg: SVGSVGElement,
  predicate: () => boolean,
  maximumSteps: number,
  failureMessage: string,
) {
  for (let step = 0; step < maximumSteps && !predicate(); step += 1) await pressArrow(svg);
  assert(predicate(), failureMessage);
}

async function run() {
  const host = document.querySelector<HTMLDivElement>('#tree-host');
  const poe1Host = document.querySelector<HTMLDivElement>('#poe1-tree-host');
  const result = document.querySelector<HTMLOutputElement>('#result');
  assert(host && poe1Host && result, 'Browser evidence page is missing a tree host or result output');

  const currentNodes = treeFixture.currentNodeIds;
  const previousNodes = treeFixture.previousNodeIds;
  const unionIds = new Set([...currentNodes, ...previousNodes]);
  assert(treeFixture.gameVersion === '1.0.0', 'Fixture no longer targets the pinned PoE 2 game version');
  const poe2Source = (poe2GeometryJson as {
    source?: { tag?: string; commit?: string; sha256?: string };
  }).source;
  assert(
    poe2Source?.tag === requireOfficialTreeSource('poe2-passive').tag &&
      poe2Source.commit === requireOfficialTreeSource('poe2-passive').commit &&
      poe2Source.sha256 === '765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966',
    'Committed PoE 2 tree no longer matches the pinned poe2-skilltree-export 1.0.0 data',
  );
  assert(currentNodes[0] === treeFixture.keyboardFirstNodeId, 'Fixture must begin with a measured allocation after a long unallocated prefix');
  assert(unionIds.size === 90, 'Fixture comparison allocation union changed; update the browser expectations');
  assert(!currentNodes.includes(treeFixture.refundedNodeId), 'Refunded fixture node must not be in the selected checkpoint');
  assert(previousNodes.includes(treeFixture.refundedNodeId), 'Refunded fixture node must exist in the prior checkpoint');
  assert(currentNodes.includes(treeFixture.retainedNodeId) && previousNodes.includes(treeFixture.retainedNodeId),
    'Retained fixture node must be present in both checkpoint allocations');

  const weaponSetAssignments = [
    { weaponSet: 1 as const, nodeIds: [Number(treeFixture.keyboardFirstNodeId), Number(treeFixture.retainedNodeId)] },
    { weaponSet: 2 as const, nodeIds: [Number(treeFixture.retainedNodeId), Number(treeFixture.ascendancyNodeId)] },
  ];
  const label = 'Synthetic checkpoint comparison';
  const props = { nodes: currentNodes, previousNodes, weaponSetAssignments, label };
  const startedAt = performance.now();
  const root = createRoot(host);
  root.render(createElement(PassiveTreePoe2, props));
  const svg = await waitForTree(host);
  const renderMs = performance.now() - startedAt;
  const elementCount = host.querySelectorAll('*').length;

  assert(
    svg.getAttribute('aria-label') ===
      `${label}; ${currentNodes.length} allocated passive nodes. Use arrow keys to inspect allocations. Drag to pan and use the mouse wheel to zoom.`,
    'Rendered tree accessible name or keyboard instructions differ',
  );
  assert(svg.tabIndex === 0, 'Passive tree must provide one keyboard focus stop');
  assert(host.querySelectorAll('[tabindex]').length === 1, 'Passive tree added unexpected tabindex stops');
  const viewControls = host.querySelector<HTMLElement>('[aria-label="Passive tree view controls"]');
  assert(viewControls?.querySelector('[aria-label="Zoom in"]') &&
    viewControls.querySelector('[aria-label="Zoom out"]') &&
    [...viewControls.querySelectorAll('button')].some((button) => button.textContent === 'Fit') &&
    [...viewControls.querySelectorAll('button')].some((button) => button.textContent === 'All'),
  'Passive tree is missing an accessible zoom, Fit or All control');

  const markers = svg.querySelectorAll('circle, rect');
  const circles = svg.querySelectorAll('circle');
  const rectangles = svg.querySelectorAll('rect');
  assert(svg.querySelectorAll('g[data-node-id]').length === 5422,
    'Rendered SVG group count differs from the pinned positioned tree geometry');
  assert(markers.length === 5422, 'Circle and rectangle markers do not cover every positioned node');
  assert(svg.querySelectorAll('title').length === 5422,
    'Rendered marker title count differs from positioned tree nodes');
  assert(svg.querySelectorAll('line').length === 5657, 'Rendered connector edge count differs from pinned geometry');

  const allocationDetails = [...host.querySelectorAll('details')]
    .find((details) => details.querySelector('summary')?.textContent?.startsWith('Allocation node IDs'));
  assert(allocationDetails, 'Exact checkpoint allocation IDs are not exposed in a native disclosure');
  assert(allocationDetails.querySelector('p')?.textContent === currentNodes.join(', '),
    'Displayed allocation IDs differ from the selected checkpoint artifact');

  const stageLegend = host.querySelector<HTMLElement>('[aria-label="Allocation stage legend"]');
  const weaponLegend = host.querySelector<HTMLElement>('[aria-label="Weapon set assignment legend"]');
  const nodeLegend = host.querySelector<HTMLElement>('[aria-label="Tree node marker legend"]');
  assert(stageLegend?.textContent?.includes('New') &&
    stageLegend.textContent.includes('Retained') &&
    stageLegend.textContent.includes('Refunded'), 'Comparison stage legend is incomplete');
  assert(weaponLegend?.textContent?.includes('Set 1') &&
    weaponLegend.textContent.includes('Set 2') &&
    weaponLegend.textContent.includes('Both'), 'Weapon-set legend is incomplete');
  assert(nodeLegend?.textContent?.includes('Ascendancy node'), 'Ascendancy marker legend is missing');

  const marker = (id: string) => svg.querySelector<SVGCircleElement | SVGRectElement>(
    `g[data-node-id="${id}"] > circle, g[data-node-id="${id}"] > rect`,
  );
  assert(marker(treeFixture.keyboardFirstNodeId)?.getAttribute('fill') === '#34d399',
    'New checkpoint allocation does not use its stage color');
  assert(marker(treeFixture.keyboardFirstNodeId)?.getAttribute('stroke') === '#38bdf8',
    'Weapon-set 1 assignment does not use its separate outline');
  assert(marker(treeFixture.retainedNodeId)?.getAttribute('fill') === '#f59e0b',
    'Retained allocation does not use its stage color');
  assert(marker(treeFixture.retainedNodeId)?.getAttribute('stroke') === '#fbbf24' &&
    marker(treeFixture.retainedNodeId)?.getAttribute('stroke-dasharray') === '1 1',
  'Both weapon-set assignment is not distinguished by its dotted outline');
  assert(marker(treeFixture.refundedNodeId)?.getAttribute('fill') === '#ef6b73',
    'Prior-only allocation does not use its refunded stage color');
  assert(marker(treeFixture.ascendancyNodeId)?.tagName.toLowerCase() === 'rect',
    'Allocated ascendancy node is missing its diamond marker');
  assert(marker(treeFixture.ascendancyNodeId)?.querySelector('title')?.textContent
    ?.includes('Shared Companion Damage — Companions deal 10% increased Damage 10% increased Damage while your Companion is in your Presence (new allocation) (ascendancy node: Spirit Walker)'),
  'Ascendancy marker title differs from its generated metadata and checkpoint state');

  svg.focus();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(document.activeElement === svg, 'Passive tree did not receive keyboard focus');
  assert(tooltipText().includes('Focus the tree'), 'Shared tooltip does not explain keyboard navigation');

  await pressArrow(svg);
  assert(tooltipText().includes('Attack Damage and Companion Damage as Cold'), 'First keyboard step did not reach the checkpoint allocation');
  assert(tooltipText().includes('New allocation'), 'Keyboard tooltip omitted the selected checkpoint state');
  assert(tooltipText().includes('Weapon set: 1'), 'Keyboard tooltip omitted the recorded weapon-set assignment');

  await pressArrow(svg);
  assert(tooltipText().includes('Shared Companion Damage'), 'Keyboard navigation skipped the allocated ascendancy node');
  assert(tooltipText().includes('Ascendancy: Spirit Walker'), 'Shared tooltip omitted generated ascendancy metadata');
  assert(tooltipText().includes('Weapon set: 2'), 'Ascendancy tooltip omitted its weapon-set assignment');

  await navigateUntil(svg, () => tooltipText().includes('Projectile Damage'), unionIds.size,
    'Keyboard navigation did not reach the retained checkpoint allocation');
  assert(tooltipText().includes('Allocated at both stages'), 'Comparison tooltip omitted retained-node status');
  assert(tooltipText().includes('Weapon set: 1 and 2'), 'Comparison tooltip omitted exact shared weapon sets');

  await navigateUntil(svg, () => tooltipText().includes('Attack Damage and Accuracy'), unionIds.size,
    'Keyboard navigation did not reach the prior-only checkpoint allocation');
  assert(tooltipText().includes('Refunded'), 'Comparison tooltip omitted refunded-node status');

  svg.blur();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(!document.querySelector('[role="tooltip"]'), 'Keyboard tooltip did not close when focus left the tree');
  host.querySelector(`[data-node-id="${treeFixture.unrelatedNodeId}"]`)!
    .dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(tooltipText().includes('Shock Chance'), 'Pointer inspection could not inspect an unrelated positioned node');
  assert(tooltipText().includes('Not allocated at either stage'),
    'Pointer tooltip omitted the unrelated node comparison state');
  assert(document.querySelectorAll('[role="tooltip"]').length === 1,
    'Tree interactions created a tooltip separate from the shared tooltip component');

  const poe1Geometry = poe1GeometryJson as unknown as {
    nodes: readonly TreePoint[];
    edges: readonly [number, number][];
  };
  const [newNode, retainedNode, refundedNode] = poe1Geometry.nodes;
  assert(newNode && retainedNode && refundedNode, 'Pinned PoE 1 geometry is missing comparison fixtures');
  const currentTree: TreeView = {
    nodes: [newNode, retainedNode],
    edges: [],
    notables: [],
  };
  const previousTree: TreeView = {
    nodes: [retainedNode, refundedNode],
    edges: [],
    notables: [],
  };
  const poe1Root = createRoot(poe1Host);
  poe1Root.render(createElement(PassiveTreePoe1, {
    tree: currentTree,
    previousTree,
    label: 'rendered progression fixture',
  }));
  const poe1Svg = await new Promise<SVGSVGElement>((resolve, reject) => {
    const deadline = performance.now() + 15_000;
    const poll = () => {
      const svg = poe1Host.querySelector<SVGSVGElement>('svg[role="group"]');
      if (svg) return resolve(svg);
      if (performance.now() > deadline) return reject(new Error('PoE 1 progression tree render timed out'));
      requestAnimationFrame(poll);
    };
    poll();
  });
  const fullTreeViewBox = poe1Svg.getAttribute('viewBox');
  assert(fullTreeViewBox, 'PoE 1 full-tree view is missing its SVG viewBox');
  assert(poe1Svg.querySelector(`[data-node="${newNode.id}"]`), 'New allocation has no foreground hit target');
  assert(poe1Svg.querySelector(`[data-node="${retainedNode.id}"]`), 'Retained allocation has no foreground hit target');
  assert(poe1Svg.querySelector(`[data-node="${refundedNode.id}"]`), 'Refunded allocation is absent from the full-tree foreground layer');

  const renderedCircle = (node: TreePoint) => [...poe1Svg.querySelectorAll<SVGCircleElement>('circle')]
    .find((circle) => circle.getAttribute('cx') === String(node.x) &&
      circle.getAttribute('cy') === String(node.y) &&
      circle.getAttribute('fill') !== 'transparent');
  assert(renderedCircle(newNode)?.getAttribute('fill') === '#78d6a0',
    'New PoE 1 allocation is missing its rendered progression color');
  assert(renderedCircle(newNode)?.getAttribute('stroke') === '#b5ffce',
    'New PoE 1 allocation is missing its rendered progression outline');
  assert(renderedCircle(retainedNode)?.getAttribute('fill') ===
    (retainedNode.notable ? '#e0c070' : '#c9b27a'),
  'Retained PoE 1 allocation lost its allocated foreground color');
  assert(renderedCircle(refundedNode)?.getAttribute('stroke') === '#ff8b8b',
    'Refunded PoE 1 allocation is missing its rendered refunded outline');

  const hoverNode = async (node: TreePoint) => {
    const target = poe1Svg.querySelector<SVGCircleElement>(`[data-node="${node.id}"]`);
    assert(target, `PoE 1 node ${node.id} has no foreground interaction target`);
    const box = target.getBoundingClientRect();
    assert(box.width > 0 && box.height > 0, `PoE 1 node ${node.id} has no rendered screen bounds`);
    target.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true,
      pointerType: 'mouse',
      clientX: box.x + box.width / 2,
      clientY: box.y + box.height / 2,
    }));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    assert(poe1Host.querySelector('figure > div.fixed')?.textContent?.includes(node.name),
      `Foreground interaction did not show node ${node.id}`);
    return poe1Host.querySelector<HTMLElement>('figure > div.fixed')?.textContent ?? '';
  };
  assert((await hoverNode(newNode)).includes('new'), 'Foreground hover omitted the new-allocation state');
  assert((await hoverNode(retainedNode)).includes('retained'), 'Foreground hover omitted the retained-allocation state');
  assert((await hoverNode(refundedNode)).includes('refunded'), 'Foreground hover omitted the refunded-allocation state');

  const refundedTarget = poe1Svg.querySelector<SVGCircleElement>(`[data-node="${refundedNode.id}"]`)!;
  const refundedBounds = refundedTarget.getBoundingClientRect();
  assert(refundedBounds.width > 0 && refundedBounds.height > 0,
    'Refunded node is not rendered in the full-tree view');
  const focusX = refundedBounds.x + refundedBounds.width / 2;
  const focusY = refundedBounds.y + refundedBounds.height / 2;
  poe1Svg.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    deltaY: -900,
    clientX: focusX,
    clientY: focusY,
  }));
  for (let attempt = 0; attempt < 20 && poe1Svg.getAttribute('viewBox') === fullTreeViewBox; attempt += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  const focusedViewBox = poe1Svg.getAttribute('viewBox');
  assert(focusedViewBox !== fullTreeViewBox, 'Zooming on the refunded node did not enter a focused view');
  assert(poe1Svg.querySelector(`[data-node="${refundedNode.id}"]`), 'Refunded node disappeared from the focused view');
  const focusedSvgBounds = poe1Svg.getBoundingClientRect();
  const focusedRefundedBounds = refundedTarget.getBoundingClientRect();
  assert(focusedRefundedBounds.right >= focusedSvgBounds.left &&
    focusedRefundedBounds.left <= focusedSvgBounds.right &&
    focusedRefundedBounds.bottom >= focusedSvgBounds.top &&
    focusedRefundedBounds.top <= focusedSvgBounds.bottom,
  'Refunded node is outside the focused viewport');
  assert(renderedCircle(refundedNode)?.getAttribute('stroke') === '#ff8b8b',
    'Refunded-node styling changed in the focused view');
  assert((await hoverNode(refundedNode)).includes('refunded'),
    'Foreground interaction stopped working for the refunded node in the focused view');
  const allButton = [...poe1Host.querySelectorAll<HTMLButtonElement>('button')]
    .find((button) => button.textContent?.trim() === 'all');
  assert(allButton, 'PoE 1 tree is missing its full-tree view control');
  allButton.click();
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(poe1Svg.getAttribute('viewBox') === fullTreeViewBox, 'Full-tree control did not restore the full view');
  assert(poe1Svg.querySelector(`[data-node="${refundedNode.id}"]`), 'Refunded node disappeared after restoring full-tree view');
  console.log('PoE 1 Chromium progression rendering: PASS (full/focused views, stage colors, foreground inspection, refunded-node persistence)');

  // Remount neutral state so the pinned screenshot shows the integrated comparison, not a transient focus/hover state.
  root.render(createElement(PassiveTreePoe2, { ...props, key: 'visual-baseline' }));
  const finalSvg = await waitForTreeRemount(host, svg);
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  assert(document.activeElement !== finalSvg, 'Neutral screenshot state should not retain keyboard focus');

  result.dataset.status = 'pass';
  result.dataset.renderMs = renderMs.toFixed(1);
  result.dataset.elements = String(elementCount);
  result.dataset.nodes = String(circles.length);
  result.dataset.rectangles = String(rectangles.length);
  result.dataset.svgNodes = String(markers.length);
  result.dataset.edges = String(svg.querySelectorAll('line').length);
  result.dataset.currentAllocations = String(currentNodes.length);
  result.dataset.previousAllocations = String(previousNodes.length);
  result.dataset.keyboardUnion = String(unionIds.size);
  result.dataset.viewport = `${window.innerWidth}x${window.innerHeight}`;
  result.dataset.devicePixelRatio = String(window.devicePixelRatio);
  result.textContent = 'PASS';
}

void run().catch((error: unknown) => {
  const result = document.querySelector<HTMLOutputElement>('#result');
  if (result) {
    result.dataset.status = 'fail';
    result.textContent = `FAIL: ${String(error)}`;
  }
  console.error(error);
});
