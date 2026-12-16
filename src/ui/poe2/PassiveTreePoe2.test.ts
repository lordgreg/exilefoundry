// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
  const frame = {
    href: '/__official-assets/poe2-passive/assets/skills.webp',
    sheetWidth: 1029,
    sheetHeight: 1508,
    x: 0,
    y: 0,
    width: 34,
    height: 34,
  };
  const lookup = Object.assign(
    (_nodeId: string | number, _allocated: boolean) =>
      (state.artAvailable ? frame : undefined),
    { ready: true, available: false },
  );
  return {
    failed: false,
    artAvailable: false,
    lookup,
    center: {} as Record<string, unknown>,
    geometry: {
      game: 'poe2' as const,
      gameVersion: 'test',
      bounds: { minX: 0, minY: 0, maxX: 100, maxY: 0 },
      nodes: [
        {
          id: '1',
          x: 0,
          y: 0,
          name: 'Origin Node',
          stats: ['+5 to Strength'],
          classesStart: ['Witch'],
          ascendancyName: null,
          notable: false,
          keystone: false,
          connections: ['2'],
        },
        {
          id: '2',
          x: 100,
          y: 0,
          name: 'Measured Notable',
          stats: ['+10 to Strength'],
          classesStart: [],
          ascendancyName: null,
          notable: true,
          keystone: false,
          connections: ['1'],
        },
      ],
      edges: [['1', '2']] as [string, string][],
    },
  };
});

vi.mock('./poe2-tree-geometry.ts', () => ({
  usePoe2TreeGeometry: () => (state.failed
    ? { geometry: null, failed: true }
    : { geometry: state.geometry, failed: false }),
}));

vi.mock('../assets/official-tree-artwork.ts', () => ({
  useOfficialTreeArtwork: () => {
    state.lookup.available = state.artAvailable;
    return state.lookup;
  },
  useOfficialPoe2CenterBackground: () => state.center,
}));

import PassiveTreePoe2 from './PassiveTreePoe2.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

async function mount(
  allocated: readonly number[],
  className?: string,
  previousAllocated?: readonly number[],
) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(PassiveTreePoe2, {
      allocated,
      label: 'Test guide',
      className,
      previousAllocated,
    }));
  });
  for (let attempt = 0; attempt < 200 && !host.querySelector('svg[role="group"]'); attempt += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return host;
}

describe('PassiveTreePoe2', () => {
  it('renders the neutral SVG fallback with the shared overlay, controls and allocation list', async () => {
    state.failed = false;
    state.artAvailable = false;
    const host = await mount([2]);

    expect(host.querySelector('canvas')).toBeNull();
    const svg = host.querySelector('svg[role="group"]');
    expect(svg).not.toBeNull();
    expect(host.textContent).toContain('1 passive points');
    expect(host.textContent).toContain('1 notables');
    expect(host.textContent).toContain('1 nodes at this step');
    expect(host.textContent).toContain('Measured Notable');
    expect(host.textContent).toContain('fit frames the points you took');
    expect(host.textContent).not.toContain('all shows the whole tree');

    for (const label of ['Zoom out', 'Zoom in', 'Full screen']) {
      expect(host.querySelector(`button[aria-label="${label}"]`)).not.toBeNull();
    }
    expect(host.querySelectorAll('button')).toHaveLength(5);
    expect(host.textContent).not.toContain('changes');
    expect(host.textContent).toContain('Notable progression');
    expect(svg!.querySelector('circle[fill="#e0c070"]')).not.toBeNull();
    expect(svg!.querySelector('[data-tree-surface]')).not.toBeNull();
    // The opening view frames the taken point, not the whole constellation.
    const [, , width] = svg!.getAttribute('viewBox')!.split(' ').map(Number);
    expect(width).toBeLessThan(100);
  });

  it('draws removed connections in red when a checkpoint refunds a node', async () => {
    state.failed = false;
    state.artAvailable = false;
    const host = await mount([2], undefined, [1, 2]);
    const svg = host.querySelector('svg[role="group"]');
    expect(svg).not.toBeNull();
    expect(svg!.querySelector('g[stroke="#ff8b8b"] line')).not.toBeNull();
  });

  it('draws the class art and its rings at the tree root', async () => {
    state.failed = false;
    state.artAvailable = false;
    const centerFrame = (href: string, sheetSize: number, rect: readonly number[]) => ({
      href,
      sheetWidth: sheetSize,
      sheetHeight: sheetSize,
      x: rect[0]!,
      y: rect[1]!,
      width: rect[2]!,
      height: rect[3]!,
    });
    state.center = {
      art: {
        width: 3000,
        height: 3000,
        frame: centerFrame('/__official-assets/poe2-passive/assets/background-warrior.webp', 3000, [0, 0, 1500, 1500]),
      },
      highlight: {
        width: 4000,
        height: 4000,
        rotation: 240,
        frame: centerFrame('/__official-assets/poe2-passive/assets/group-background.webp', 4000, [0, 0, 2000, 2000]),
      },
      ring: {
        width: 4000,
        height: 4000,
        frame: centerFrame('/__official-assets/poe2-passive/assets/group-background.webp', 4000, [2000, 0, 2000, 2000]),
      },
    };
    try {
      const host = await mount([2], 'Warrior');
      const svg = host.querySelector('svg[role="group"]');
      expect(svg!.querySelector('image[href="/__official-assets/poe2-passive/assets/background-warrior.webp"]'))
        .not.toBeNull();
      expect(svg!.querySelector('g[transform="rotate(240 0 0)"]')).not.toBeNull();
    } finally {
      state.center = {};
    }
  });

  it('switches to the canvas artwork pass when the pinned node frames resolve', async () => {
    state.failed = false;
    state.artAvailable = true;
    try {
      const host = await mount([2]);
      expect(host.querySelector('canvas')).not.toBeNull();
      expect(host.querySelector('svg[role="group"]')?.getAttribute('class'))
        .toContain('bg-transparent');
    } finally {
      state.artAvailable = false;
    }
  });

  it('keeps the existing geometry failure message', async () => {
    state.failed = true;
    try {
      const host = await mount([2]);
      expect(host.textContent).toContain('PoE 2 tree geometry could not be loaded.');
    } finally {
      state.failed = false;
    }
  });

  it('moves the tooltip with the arrow keys without changing the allocation', async () => {
    state.failed = false;
    state.artAvailable = false;
    const host = await mount([2]);
    const svg = host.querySelector('svg[role="group"]') as SVGSVGElement;
    expect(svg).not.toBeNull();

    act(() => {
      svg.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      }));
    });
    expect(host.textContent).toContain('Origin Node');

    act(() => {
      svg.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      }));
    });
    expect(host.textContent).toContain('Measured Notable');
    expect(host.textContent).toContain('1 passive points');
  });
});
