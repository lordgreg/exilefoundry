// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TreeView } from '../../core/builds/types.ts';

/**
 * A three-node line gives every arrow key a deterministic neighbour, so the
 * test can prove which node the next keypress moved from without depending on
 * the generated tree.
 */
vi.mock('../../generated/poe1/tree-geometry.json', () => ({
  default: {
    version: 'keyboard-test',
    nodes: [
      { id: 11, x: 0, y: 0, notable: false, keystone: false, socket: false, name: 'Origin Node', stats: ['+10 to Strength'] },
      { id: 22, x: 100, y: 0, notable: false, keystone: false, socket: false, name: 'Middle Node', stats: ['+10 to Dexterity'] },
      { id: 33, x: 200, y: 0, notable: false, keystone: false, socket: false, name: 'Far Node', stats: ['+10 to Intelligence'] },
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
    { id: 22, x: 100, y: 0, notable: false, name: 'Middle Node' },
  ],
  edges: [[11, 22]],
  notables: [],
};

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

async function mountTree() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(PassiveTreePoe1, { tree, label: 'Keyboard fixture' }));
  });
  // The geometry is loaded through a lazy dynamic import. CI can take longer
  // than the old 200 ms polling window when the worker is under load.
  for (let attempt = 0; attempt < 200 && !host.querySelector('svg[role="group"]'); attempt += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return host;
}

function arrow(svg: SVGSVGElement) {
  act(() => {
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  });
}

function escapeOn(target: EventTarget) {
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });
}

function tooltip(host: HTMLElement) {
  return host.querySelector<HTMLElement>('div.fixed');
}

function status(host: HTMLElement) {
  return host.querySelector<HTMLElement>('[role="status"]')!;
}

describe('PassiveTreePoe1 keyboard dismissal', () => {
  it('keeps the arrow origin after Escape dismisses the visible details', async () => {
    const host = await mountTree();
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    expect(svg).not.toBeNull();

    act(() => svg.focus());
    expect(document.activeElement).toBe(svg);

    // The first arrow enters at the first node in geometry order.
    arrow(svg);
    expect(status(host).textContent).toContain('Origin Node');
    expect(tooltip(host)?.textContent).toContain('Origin Node');

    arrow(svg);
    expect(status(host).textContent).toContain('Middle Node');
    expect(tooltip(host)?.textContent).toContain('Middle Node');

    escapeOn(svg);
    expect(tooltip(host)).toBeNull();
    expect(status(host).textContent).toContain('Node details dismissed');
    expect(status(host).textContent).toContain('Keyboard position preserved');
    expect(status(host).textContent).not.toContain('Middle Node');

    // A reset origin would announce the entry node again; the preserved one
    // continues from Middle Node to Far Node.
    arrow(svg);
    expect(status(host).textContent).toContain('Far Node');
    expect(status(host).textContent).not.toContain('Origin Node');
    expect(tooltip(host)?.textContent).toContain('Far Node');
    expect(document.activeElement).toBe(svg);
  });

  it('dismisses and resets the origin when focus leaves the tree', async () => {
    const host = await mountTree();
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    act(() => svg.focus());
    arrow(svg);
    arrow(svg);
    expect(status(host).textContent).toContain('Middle Node');
    expect(tooltip(host)).not.toBeNull();

    const other = document.createElement('button');
    other.type = 'button';
    document.body.append(other);
    act(() => other.focus());

    expect(tooltip(host)).toBeNull();
    expect(status(host).textContent).toBe('');

    act(() => svg.focus());
    arrow(svg);
    expect(status(host).textContent).toContain('Origin Node');
    expect(status(host).textContent).not.toContain('Middle Node');
    other.remove();
  });

  it('still dismisses a pointer-pinned tooltip through the global Escape', async () => {
    // The component measures the SVG to turn tree units into CSS pixels.
    // happy-dom has no layout, so give SVG elements a box for this test.
    const measured = (value: number) => ({
      configurable: true,
      get(this: Element) {
        return this.tagName.toLowerCase() === 'svg' ? value : 0;
      },
    });
    Object.defineProperty(Element.prototype, 'clientWidth', measured(300));
    Object.defineProperty(Element.prototype, 'clientHeight', measured(300));
    const host = await mountTree();
    const svg = host.querySelector<SVGSVGElement>('svg[role="group"]')!;
    // Picking maps client pixels to tree units, so give the element a box;
    // happy-dom has no layout and reports zeroes otherwise.
    const rect = { left: 0, top: 0, width: 300, height: 300 };
    svg.getBoundingClientRect = () => ({
      ...rect,
      x: 0,
      y: 0,
      right: 300,
      bottom: 300,
      toJSON: () => rect,
    }) as DOMRect;
    const [vx, vy, vw, vh] = svg.getAttribute('viewBox')!.split(' ').map(Number);
    const pixelsPerUnit = Math.min(rect.width / vw, rect.height / vh);
    const offsetX = (rect.width - vw * pixelsPerUnit) / 2;
    const offsetY = (rect.height - vh * pixelsPerUnit) / 2;
    const point = {
      x: offsetX + (100 - vx) * pixelsPerUnit,
      y: offsetY + (0 - vy) * pixelsPerUnit,
    };

    const event = new MouseEvent('click', { bubbles: true });
    // happy-dom drops clientX/clientY from the constructor, and the pick reads
    // them to find the node under the pointer.
    Object.defineProperty(event, 'clientX', { value: point.x });
    Object.defineProperty(event, 'clientY', { value: point.y });
    act(() => {
      svg.dispatchEvent(event);
    });
    expect(tooltip(host)?.textContent).toContain('Middle Node');

    // Focus is not on the tree, so the window-level dismissal still applies.
    escapeOn(document);
    expect(tooltip(host)).toBeNull();
    expect(status(host).textContent).toBe('');
    expect(svg).not.toBeNull();
    delete (Element.prototype as { clientWidth?: number }).clientWidth;
    delete (Element.prototype as { clientHeight?: number }).clientHeight;
  });
});
