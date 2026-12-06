// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TreeView } from '../../core/builds/types.ts';
import type { StepRoute } from '../../core/builds/tree-route.ts';

vi.mock('../../generated/poe1/tree-geometry.json', () => ({
  default: {
    version: 'focus-test',
    nodes: [
      { id: 11, x: 0, y: 0, notable: false, keystone: false, socket: false, name: 'Origin Node', stats: ['+10 to Strength'] },
      { id: 22, x: 100, y: 0, notable: true, keystone: false, socket: false, name: 'First Notable', stats: ['+10 to Dexterity'] },
      { id: 33, x: 200, y: 0, notable: true, keystone: false, socket: false, name: 'Second Notable', stats: ['+10 to Intelligence'] },
    ],
    edges: [[11, 22], [22, 33]],
  },
}));

import PassiveTreePoe1 from './PassiveTreePoe1.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

const tree: TreeView = {
  nodes: [
    { id: 11, x: 0, y: 0, notable: false, name: 'Origin Node' },
    { id: 22, x: 100, y: 0, notable: true, name: 'First Notable' },
  ],
  edges: [[11, 22]],
  notables: [],
};

const route: StepRoute = {
  limbs: [
    {
      rank: 1,
      nodes: [22],
      entry: 22,
      payoff: { id: 22, name: 'First Notable' },
      points: 1,
      cost: 1,
      direction: null,
    },
    {
      rank: 2,
      nodes: [33],
      entry: 33,
      payoff: { id: 33, name: 'Second Notable' },
      points: 1,
      cost: 1,
      direction: null,
    },
  ],
};

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
  window.location.hash = '';
});

async function mountTree() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(PassiveTreePoe1, {
      tree,
      label: 'Focus fixture',
      route,
    }));
  });
  for (let attempt = 0; attempt < 200 && !host.querySelector('svg[role="group"]'); attempt += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  for (let attempt = 0; attempt < 200 && !host.querySelector('ol button'); attempt += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return host;
}

function viewBoxWidth(host: HTMLElement): number {
  const parts = host.querySelector('svg[role="group"]')!
    .getAttribute('viewBox')!
    .split(' ')
    .map(Number);
  return Math.min(parts[2]!, parts[3]!);
}

describe('PassiveTreePoe1 click-to-focus', () => {
  it('centres the payoff node without changing the zoom or the selected step', async () => {
    window.location.hash = '#step-two';
    const host = await mountTree();
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    const scroll = vi.fn();
    svg.scrollIntoView = scroll as unknown as typeof svg.scrollIntoView;

    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!.click());
    const zoomed = svg.getAttribute('viewBox')!;
    const zoomedWidth = viewBoxWidth(host);

    act(() => host.querySelectorAll<HTMLButtonElement>('ol button')[0]!.click());

    const focused = svg.getAttribute('viewBox')!;
    expect(focused).not.toBe(zoomed);
    expect(viewBoxWidth(host)).toBeCloseTo(zoomedWidth);
    expect(svg.querySelector('[data-focus-node="22"]')).not.toBeNull();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#step-two');
  });

  it('keeps the numbered progression rows and their rank markers intact', async () => {
    const host = await mountTree();
    const rows = host.querySelectorAll('ol li');
    const before = [...rows].map((row) => row.textContent);

    act(() => host.querySelectorAll<HTMLButtonElement>('ol button')[1]!.click());

    expect([...host.querySelectorAll('ol li')].map((row) => row.textContent)).toEqual(before);
    expect(host.querySelectorAll('ol li .rounded-full')).toHaveLength(2);
  });
});
