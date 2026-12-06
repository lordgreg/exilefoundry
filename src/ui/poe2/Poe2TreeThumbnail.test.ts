// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import treeGeometryJson from '../../generated/poe2/tree-geometry.json';
import sparkReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json';
import {
  AscendancyLegendMarker,
  classifyWeaponSetAssignments,
  isAscendancyNode,
  passiveTreeGeometry,
  passiveNodeClassification,
  StageLegend,
  WeaponSetLegend,
  Poe2AscendancyPanel,
} from './Poe2TreeThumbnail.tsx';
import Poe2TreeThumbnail from './Poe2TreeThumbnail.tsx';
import {
  centerTreeView,
  fitTreeView,
  panTreeView,
  treeBounds,
  treeFocalPoint,
  zoomTreeView,
} from './treeView.ts';

interface FixtureNode {
  id: string;
  name: string;
  x: number | null;
  y: number | null;
  stats: readonly string[];
  classesStart?: readonly string[];
  ascendancyName?: string | null;
  notable: boolean;
  keystone: boolean;
}

const geometry = treeGeometryJson as unknown as {
  nodes: readonly FixtureNode[];
  edges: readonly [string, string][];
};
const positioned = geometry.nodes.filter((node) =>
  node.x !== null && node.y !== null && !node.ascendancyName);
const [first, second, third] = positioned;
const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

async function mountTree(props: {
  nodes: readonly string[];
  previousNodes?: readonly string[];
  weaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
}) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(Poe2TreeThumbnail, { label: 'tree fixture', ...props }));
  });
  for (let attempt = 0; attempt < 20 && !host.querySelector('svg[role="group"]'); attempt += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return host;
}

function arrow(svg: SVGElement, key: 'ArrowRight' | 'ArrowLeft' | 'ArrowDown' | 'ArrowUp') {
  act(() => svg.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

describe('classifyWeaponSetAssignments', () => {
  it('classifies exact node IDs by weapon set, including shared nodes', () => {
    const result = classifyWeaponSetAssignments([
      { weaponSet: 1, nodeIds: [101, 202, 303] },
      { weaponSet: 2, nodeIds: [303, 404] },
    ]);

    expect([...result]).toEqual([
      ['101', 'set-1'],
      ['202', 'set-1'],
      ['303', 'both'],
      ['404', 'set-2'],
    ]);
  });

  it('does not classify unassigned or unrelated allocated nodes', () => {
    const result = classifyWeaponSetAssignments([
      { weaponSet: 1, nodeIds: [101] },
      { weaponSet: 2, nodeIds: [202] },
    ]);

    expect(result.has('101')).toBe(true);
    expect(result.has('202')).toBe(true);
    expect(result.has('303')).toBe(false);
    expect(result.has('999')).toBe(false);
  });

  it('exposes an accessible named legend with text and distinct outline patterns', () => {
    const markup = renderToStaticMarkup(createElement(WeaponSetLegend));

    expect(markup).toContain('role="group"');
    expect(markup).toContain('aria-label="Weapon set assignment legend"');
    expect(markup).toContain('Set 1 · solid outline');
    expect(markup).toContain('Set 2 · dashed outline');
    expect(markup).toContain('Both · dotted outline');
  });
});

describe('PoE 2 tree viewport math', () => {
  const full = treeBounds({ minX: -100, minY: -50, maxX: 100, maxY: 50 });

  it('fits supplied points and falls back to the full tree when none are positioned', () => {
    const fit = fitTreeView([{ x: -20, y: 10 }, { x: 30, y: 40 }], full);
    expect(fit.w).toBeLessThan(full.w);
    expect(fit.h).toBeLessThan(full.h);
    expect(fit.x).toBeLessThan(0);
    expect(fit.y).toBeGreaterThan(0);
    expect(fitTreeView([], full)).toEqual(full);
  });

  it('zooms around the requested focal point and clamps the zoom range', () => {
    const centerZoom = zoomTreeView(full, full.w / 2, 0.5, 0.5, full);
    expect(centerZoom.w).toBeCloseTo(full.w / 2);
    expect(centerZoom.x + centerZoom.w / 2).toBeCloseTo(full.x + full.w / 2);
    expect(zoomTreeView(centerZoom, 0, 0.5, 0.5, full).w)
      .toBeCloseTo(full.w * 0.02);
    expect(zoomTreeView(full, full.w * 2, 0.5, 0.5, full)).toEqual(full);
  });

  it('bounds pans and ignores drags before the SVG has a measurable scale', () => {
    const zoomed = zoomTreeView(full, full.w / 3, 0.5, 0.5, full);
    expect(panTreeView(zoomed, 0, 0, 0, full)).toBe(zoomed);
    expect(panTreeView(zoomed, 100000, 100000, 1, full)).toMatchObject({
      x: full.x,
      y: full.y,
    });
  });

  it('accounts for the SVG letterboxing when mapping a pointer to a focal point', () => {
    expect(treeFocalPoint(
      { x: 0, y: 0, w: 100, h: 100 },
      { left: 0, top: 0, width: 200, height: 100 },
      0,
      50,
    )).toEqual({ fx: 0, fy: 0.5 });
  });

  it('centres the current zoom on one node and keeps its size', () => {
    const zoomed = zoomTreeView(full, full.w / 4, 0.5, 0.5, full);
    const centered = centerTreeView({ x: 40, y: 10 }, zoomed, full);
    expect(centered.w).toBe(zoomed.w);
    expect(centered.h).toBe(zoomed.h);
    expect(centered.x + centered.w / 2).toBeCloseTo(40);
    expect(centered.y + centered.h / 2).toBeCloseTo(10);
  });
});

describe('passiveNodeClassification', () => {
  it('uses positive pinned geometry flags for keystones and notables without guessing small passives', () => {
    expect(passiveNodeClassification({ keystone: true, notable: false })).toBe('Keystone');
    expect(passiveNodeClassification({ keystone: false, notable: true })).toBe('Notable');
    expect(passiveNodeClassification({ keystone: false, notable: false })).toBe('Passive node');
  });

  it('does not call unclassified special nodes small passives', () => {
    const specialNodes = positioned.filter((node) =>
      (node.name.toLowerCase().includes('mastery') ||
        (node.classesStart?.length ?? 0) > 0 ||
        Boolean(node.ascendancyName)) &&
      !node.keystone && !node.notable);

    expect(specialNodes.length).toBeGreaterThan(0);
    for (const node of specialNodes) {
      expect(passiveNodeClassification(node)).toBe('Passive node');
    }
  });

  it('matches classified tooltips to nodes carrying the corresponding pinned flags', () => {
    const keystone = positioned.find((node) => node.keystone);
    const notable = positioned.find((node) => node.notable && !node.keystone);

    expect(keystone).toBeDefined();
    expect(notable).toBeDefined();
    expect(passiveNodeClassification(keystone!)).toBe('Keystone');
    expect(passiveNodeClassification(notable!)).toBe('Notable');
  });
});

describe('PoE 2 rendered passive tree interaction', () => {
  it('filters ascendancy nodes, incident edges and their outlying bounds from passive topology', () => {
    const ascendancy = geometry.nodes.find((node) =>
      node.x !== null && node.y !== null && node.ascendancyName)!;
    const ordinary = positioned[0]!;
    const fixture = {
      bounds: {
        minX: Math.min(ordinary.x!, ascendancy.x!),
        minY: Math.min(ordinary.y!, ascendancy.y!),
        maxX: Math.max(ordinary.x!, ascendancy.x!),
        maxY: Math.max(ordinary.y!, ascendancy.y!),
      },
      nodes: [...geometry.nodes],
      edges: [...geometry.edges, [ordinary.id, ascendancy.id] as const],
      unpositionedNodes: [],
    };
    const filtered = passiveTreeGeometry(fixture);

    expect(filtered.nodes.some((node) => node.id === ascendancy.id)).toBe(false);
    expect(filtered.edges.some(([from, to]) => from === ascendancy.id || to === ascendancy.id)).toBe(false);
    expect(filtered.bounds).toEqual({
      minX: Math.min(...positioned.map((node) => node.x!)),
      minY: Math.min(...positioned.map((node) => node.y!)),
      maxX: Math.max(...positioned.map((node) => node.x!)),
      maxY: Math.max(...positioned.map((node) => node.y!)),
    });
  });

  it('derives and renders Spark’s ordered ordinary-tree extension from the pinned geometry', async () => {
    const previous = sparkReport.checkpoints.find((step) => step.id === 'endgame-level-90')!;
    const current = sparkReport.checkpoints.find((step) => step.id === 'endgame-level-100')!;
    const ordinaryIds = (ids: number[]) => ids
      .map(String)
      .filter((id) => !geometry.nodes.find((node) => node.id === id)?.ascendancyName);
    const host = await mountTree({
      nodes: ordinaryIds(current.allocatedNodeIds),
      previousNodes: ordinaryIds(previous.allocatedNodeIds),
    });

    expect(host.textContent).toContain('10 points this step · spend them in this order');
    expect(host.querySelectorAll('[aria-label^="Allocation order "]').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('Attribute');
  });

  it('keeps the zoomed viewport when the selected checkpoint allocation changes', async () => {
    const host = await mountTree({ nodes: [first!.id] });
    const root = mounted.at(-1)!.root;
    const beforeZoom = host.querySelector('svg[role="group"]')?.getAttribute('viewBox');
    expect(beforeZoom).toBeTruthy();
    act(() => {
      (host.querySelector('button[aria-label="Zoom in"]') as HTMLButtonElement).click();
    });
    const zoomed = host.querySelector('svg[role="group"]')?.getAttribute('viewBox');
    expect(zoomed).not.toBe(beforeZoom);

    await act(async () => {
      root.render(createElement(Poe2TreeThumbnail, {
        label: 'tree fixture',
        nodes: [first!.id, second!.id, third!.id],
        previousNodes: [first!.id],
      }));
    });
    expect(host.querySelector('svg[role="group"]')?.getAttribute('viewBox')).toBe(zoomed);
    expect(host.querySelector('svg[role="group"]')?.getAttribute('aria-label'))
      .toContain('3 allocated passive nodes');
  });

  it('shifts the zoomed viewport to a numbered route payoff without reallocating it', async () => {
    const [previousId, notableId] = (() => {
      const byId = new Map(positioned.map((node) => [node.id, node]));
      for (const [from, to] of geometry.edges) {
        const toNode = byId.get(to);
        const fromNode = byId.get(from);
        if (
          toNode?.notable && !toNode.keystone && (toNode.classesStart?.length ?? 0) === 0 &&
          fromNode && (fromNode.classesStart?.length ?? 0) === 0
        ) {
          return [from, to];
        }
      }
      throw new Error('No positioned notable edge in the pinned PoE 2 geometry');
    })();

    const host = await mountTree({ nodes: [previousId, notableId], previousNodes: [previousId] });
    for (let attempt = 0; attempt < 40 && !host.querySelector('ol button'); attempt += 1) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
    }
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    const marker = () => host.querySelector(`[data-node-id="${notableId}"] > circle`)!;
    const markerFill = marker().getAttribute('fill');
    const scroll = vi.fn();
    svg.scrollIntoView = scroll as unknown as typeof svg.scrollIntoView;

    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!.click());
    const before = svg.getAttribute('viewBox')!;
    const entry = host.querySelector<HTMLButtonElement>('ol button');
    expect(entry).not.toBeNull();

    act(() => entry!.click());

    expect(svg.getAttribute('viewBox')).not.toBe(before);
    expect(svg.querySelector(`[data-focus-node="${notableId}"]`)).not.toBeNull();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(marker().getAttribute('fill')).toBe(markerFill);
  });

  it('renders pinned Chronomancer nodes and marks the checkpoint selection', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2AscendancyPanel, {
        ascendancy: 'Chronomancer',
        selectedNodeIds: [1579],
      }));
    });
    for (let attempt = 0; attempt < 20 && !host.querySelector('[data-ascendancy="Chronomancer"]'); attempt += 1) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
    }

    expect(host.textContent).toContain('Chronomancer');
    expect(host.textContent).toContain('Cooldown Recovery Rate');
    expect(host.querySelector('svg[aria-label="Chronomancer ascendancy node connections"]')).not.toBeNull();
    expect(host.querySelectorAll('svg[aria-label="Chronomancer ascendancy node connections"] line').length).toBeGreaterThan(0);
    expect(host.querySelector('[data-node-id="1579"]')?.getAttribute('data-selected')).toBe('true');
    expect(host.querySelector('circle[aria-label^="Cooldown Recovery Rate, allocated at this checkpoint"]')?.getAttribute('tabindex')).toBe('0');
    expect(host.querySelector('circle[aria-label*="not allocated at this checkpoint"]')?.getAttribute('tabindex')).toBe('0');
    expect(host.textContent).toContain('1 / 8 ascendancy points allocated');
  });

  it('colors the connected allocation path and distinguishes newly allocated links', async () => {
    const edge = geometry.edges.find(([from, to]) =>
      positioned.some((node) => node.id === from) &&
      positioned.some((node) => node.id === to),
    )!;
    const host = await mountTree({ nodes: edge, previousNodes: [] });
    const linked = [...host.querySelectorAll('svg line')].find((line) =>
      line.getAttribute('stroke') === '#4ade80',
    );

    expect(linked).toBeDefined();
    expect(linked?.getAttribute('stroke-width')).toBe('2.4');
    expect(linked?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  });

  it('exposes zoom, Fit and All controls that update the accessible tree view', async () => {
    const host = await mountTree({ nodes: [first!.id, second!.id] });
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    const initial = svg.getAttribute('viewBox');

    expect(host.querySelector('[aria-label="Passive tree view controls"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Zoom out"]')).not.toBeNull();
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!.click());
    const zoomed = svg.getAttribute('viewBox')!;
    expect(Number(zoomed.split(' ')[2])).toBeLessThan(Number(initial!.split(' ')[2]));

    act(() => host.querySelector<HTMLButtonElement>('button:not([aria-label])')!.click());
    const fitted = svg.getAttribute('viewBox');
    expect(fitted).not.toBe(initial);
    expect(fitted).not.toBe(zoomed);

    act(() => host.querySelector<HTMLButtonElement>('button:last-of-type')!.click());
    expect(svg.getAttribute('viewBox')).toBe(initial);
  });

  it('zooms with the wheel without changing keyboard node inspection', async () => {
    const host = await mountTree({ nodes: [first!.id] });
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    Object.defineProperty(svg, 'getBoundingClientRect', {
      value: () => ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300 }),
    });
    const initial = svg.getAttribute('viewBox')!;
    await act(async () => {
      svg.dispatchEvent(new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: -120,
        clientX: 200,
        clientY: 150,
      }));
    });
    const zoomed = svg.getAttribute('viewBox')!;
    expect(Number(zoomed.split(' ')[2])).toBeLessThan(Number(initial.split(' ')[2]));

    act(() => svg.focus());
    arrow(svg, 'ArrowRight');
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(first!.name);
  });

  it('navigates the compared allocation union before arbitrary nodes and keeps pointer inspection global', async () => {
    const currentAllocation = positioned[1200]!;
    const previousAllocation = positioned[3000]!;
    const unrelatedNode = positioned[0]!;
    const host = await mountTree({
      nodes: [currentAllocation.id],
      previousNodes: [previousAllocation.id],
    });
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;

    act(() => svg.focus());
    arrow(svg, 'ArrowRight');
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(currentAllocation.name);
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('New allocation');

    arrow(svg, 'ArrowRight');
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(previousAllocation.name);
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Refunded');

    arrow(svg, 'ArrowRight');
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(currentAllocation.name);

    act(() => {
      host.querySelector(`[data-node-id="${unrelatedNode.id}"]`)!
        .dispatchEvent(new Event('pointerover', { bubbles: true }));
    });
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(unrelatedNode.name);
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Not allocated at either stage');
  });

  it('navigates nodes with one focus stop and updates the shared tooltip', async () => {
    const host = await mountTree({
      nodes: [first!.id, second!.id],
      previousNodes: [second!.id, third!.id],
      weaponSetAssignments: [
        { weaponSet: 1, nodeIds: [Number(second!.id)] },
        { weaponSet: 2, nodeIds: [Number(second!.id), Number(third!.id)] },
      ],
    });
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;

    expect(svg).not.toBeNull();
    expect(svg.tabIndex).toBe(0);
    expect(host.querySelectorAll('[tabindex]').length).toBe(1);
    expect(host.querySelector('[aria-label="Allocation stage legend"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Weapon set assignment legend"]')).not.toBeNull();

    act(() => svg.focus());
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Focus the tree');

    arrow(svg, 'ArrowRight');
    let tooltip = document.querySelector('[role="tooltip"]')!;
    expect(tooltip.textContent).toContain(first!.name);
    expect(tooltip.textContent).toContain('New allocation');
    expect(svg.querySelector('[stroke="#ffffff"]')).not.toBeNull();

    arrow(svg, 'ArrowRight');
    tooltip = document.querySelector('[role="tooltip"]')!;
    expect(tooltip.textContent).toContain(second!.name);
    expect(tooltip.textContent).toContain('Allocated at both stages');
    expect(tooltip.textContent).toContain('Weapon set: 1 and 2');

    arrow(svg, 'ArrowRight');
    tooltip = document.querySelector('[role="tooltip"]')!;
    expect(tooltip.textContent).toContain(third!.name);
    expect(tooltip.textContent).toContain('Refunded');
    expect(tooltip.textContent).toContain('Weapon set: 2');
  });

  it('shows only classifications supported by pinned geometry in the interactive tooltip', async () => {
    const nodes = [
      positioned.find((node) => node.keystone)!,
      positioned.find((node) => node.notable && !node.keystone)!,
      positioned.find((node) =>
        !node.notable && !node.keystone &&
        (node.name.toLowerCase().includes('mastery') ||
          (node.classesStart?.length ?? 0) > 0) &&
        !node.ascendancyName)!,
    ];
    const host = await mountTree({ nodes: nodes.map((node) => node.id) });

    for (const [node, classification] of nodes.map((node, index) => [
      node,
      ['Keystone', 'Notable', 'Passive node'][index],
    ] as const)) {
      act(() => {
        host.querySelector(`[data-node-id="${node.id}"]`)!
          .dispatchEvent(new Event('pointerover', { bubbles: true }));
      });
      expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(classification);
    }
  });

  it('describes a normal single-checkpoint allocation as allocated, not new', async () => {
    const host = await mountTree({ nodes: [first!.id] });
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    act(() => svg.focus());
    arrow(svg, 'ArrowRight');

    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Allocated at this checkpoint');
    expect(document.querySelector('[aria-label="Allocation stage legend"]')?.textContent).toContain('Allocated');
    expect(document.querySelector('[aria-label="Allocation stage legend"]')?.textContent).not.toContain('New');
  });

  it('preserves stage fill colors while weapon-set membership uses outline patterns', async () => {
    const host = await mountTree({
      nodes: [first!.id, second!.id],
      previousNodes: [second!.id, third!.id],
      weaponSetAssignments: [
        { weaponSet: 1, nodeIds: [Number(first!.id)] },
        { weaponSet: 2, nodeIds: [Number(second!.id)] },
      ],
    });
    const marker = (id: string) => host.querySelector(`[data-node-id="${id}"] > circle, [data-node-id="${id}"] > rect`)!;

    expect(marker(first!.id).getAttribute('fill')).toBe('#34d399');
    expect(marker(first!.id).getAttribute('stroke')).toBe('#38bdf8');
    expect(marker(second!.id).getAttribute('fill')).toBe('#f59e0b');
    expect(marker(second!.id).getAttribute('stroke')).toBe('#c084fc');
    expect(marker(second!.id).getAttribute('stroke-dasharray')).toBe('3 2');
    expect(marker(third!.id).getAttribute('fill')).toBe('#ef6b73');
  });

  it('omits ascendancy-owned nodes from the passive tree; they have their own panel', async () => {
    const ascendancy = geometry.nodes.find((node) => node.x !== null && node.y !== null && node.ascendancyName);
    expect(ascendancy).toBeDefined();
    const host = await mountTree({ nodes: [ascendancy!.id] });

    expect(host.querySelector(`[data-node-id="${ascendancy!.id}"]`)).toBeNull();
    expect(host.querySelector('[aria-label="Tree node marker legend"]')?.textContent)
      .toContain('Ascendancy · separate tree');
  });
});

describe('stage and ascendancy legends', () => {
  it('uses the single-checkpoint legend without labeling allocations as new', () => {
    const markup = renderToStaticMarkup(createElement(StageLegend, { comparison: false }));
    expect(markup).toContain('Allocated');
    expect(markup).not.toContain('New');
  });

  it('renders text labels for each stage color', () => {
    const markup = renderToStaticMarkup(createElement(StageLegend, { comparison: true }));
    expect(markup).toContain('New');
    expect(markup).toContain('Retained');
    expect(markup).toContain('Refunded');
  });

  it('uses only generated ascendancy metadata and labels the diamond marker', () => {
    expect(isAscendancyNode({ ascendancyName: 'Pathfinder' })).toBe(true);
    expect(isAscendancyNode({ ascendancyName: null })).toBe(false);
    expect(isAscendancyNode({ ascendancyName: undefined })).toBe(false);

    const markup = renderToStaticMarkup(createElement(AscendancyLegendMarker));
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('Ascendancy node');
  });
});
