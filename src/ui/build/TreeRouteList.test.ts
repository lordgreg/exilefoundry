// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import TreeRouteList from './TreeRouteList.tsx';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';
import type { RouteLimb } from '../../core/builds/tree-route.ts';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

const limbs: RouteLimb[] = [
  {
    rank: 1,
    nodes: [42],
    entry: 42,
    payoff: { id: 42, name: 'Exact Notable' },
    points: 1,
    cost: 1,
    direction: null,
  },
  {
    rank: 2,
    nodes: [77],
    entry: 77,
    payoff: { id: 77, name: 'Second Notable' },
    points: 2,
    cost: 2,
    direction: 'east',
  },
];

function mountList(props: {
  onHover?: (index: number | null) => void;
  onPin?: (index: number) => void;
  onFocusNode?: (nodeId: number) => void;
}) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  act(() => {
    root.render(createElement(TreeRouteList, {
      limbs,
      added: 3,
      hovered: null,
      pinned: null,
      onHover: props.onHover ?? (() => {}),
      onPin: props.onPin ?? (() => {}),
      onFocusNode: props.onFocusNode,
    }));
  });
  return host;
}

describe('TreeRouteList payoff artwork', () => {
  it('resolves the payoff icon using its exact node ID', () => {
    const frame: TreeSpriteFrame = {
      href: '/__official-assets/poe1-passive/assets/skills.webp',
      sheetWidth: 64,
      sheetHeight: 64,
      x: 2,
      y: 3,
      width: 12,
      height: 13,
    };
    const markup = renderToStaticMarkup(createElement(TreeRouteList, {
      limbs: [{
        rank: 1,
        nodes: [42],
        entry: 42,
        payoff: { id: 42, name: 'Exact Notable' },
        points: 1,
        cost: 1,
        direction: null,
      }],
      added: 1,
      hovered: null,
      pinned: null,
      onHover: () => {},
      onPin: () => {},
      showSingle: true,
      treeArt: (nodeId) => nodeId === 42 ? frame : undefined,
    }));

    expect(markup).toContain('Exact Notable');
    expect(markup).toContain('href="/__official-assets/poe1-passive/assets/skills.webp"');
  });
});

describe('TreeRouteList click-to-focus', () => {
  it('exposes each numbered entry as a semantic button', () => {
    const host = mountList({});
    const buttons = [...host.querySelectorAll('button')];

    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.type).toBe('button');
    expect(buttons[0]!.textContent).toContain('Exact Notable');
  });

  it('focuses the payoff’s exact node id and still pins the limb', () => {
    const pinned: number[] = [];
    const focused: number[] = [];
    const host = mountList({
      onPin: (index) => pinned.push(index),
      onFocusNode: (nodeId) => focused.push(nodeId),
    });

    act(() => host.querySelectorAll<HTMLButtonElement>('button')[1]!.click());

    expect(focused).toEqual([77]);
    expect(pinned).toEqual([1]);
    // The numbered marker only changes when the tree changes, never on focus.
    expect(host.querySelectorAll('ol li')).toHaveLength(2);
    expect(host.querySelectorAll('ol li .rounded-full')).toHaveLength(2);
  });
});
