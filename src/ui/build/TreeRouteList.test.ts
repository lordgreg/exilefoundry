import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TreeRouteList from './TreeRouteList.tsx';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';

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
