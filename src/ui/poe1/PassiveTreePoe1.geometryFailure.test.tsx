// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TreeView } from '../../core/builds/types.ts';

vi.mock('../../generated/poe1/tree-geometry.json', () => {
  throw new Error('geometry unavailable');
});

import PassiveTreePoe1 from './PassiveTreePoe1.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

describe('PassiveTreePoe1 rejected geometry import', () => {
  it('renders the allocation fallback with authored node names and IDs', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    const tree: TreeView = {
      nodes: [
        { id: 101, x: 0, y: 0, notable: false, name: 'Path of the Warrior' },
        { id: 202, x: 1, y: 1, notable: true, name: 'Heart of the Warrior' },
      ],
      edges: [[101, 202]],
      notables: ['Heart of the Warrior'],
    };

    await act(async () => {
      root.render(createElement(PassiveTreePoe1, { tree, label: 'Act 10' }));
    });
    await vi.waitFor(() => {
      expect(host.querySelector('[role="alert"]')).not.toBeNull();
    });

    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      'Passive tree preview unavailable',
    );
    expect(host.textContent).toContain('2 allocated nodes.');
    expect(host.textContent).toContain('Path of the Warrior (ID 101)');
    expect(host.textContent).toContain('Heart of the Warrior (ID 202)');
  });
});
