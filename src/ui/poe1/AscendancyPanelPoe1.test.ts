import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const { topology } = vi.hoisted(() => ({
  topology: {
    nodes: [
      {
        id: 1,
        x: 110,
        y: 200,
        name: 'Elementalist',
        stats: [],
        notable: false,
        keystone: false,
      },
      {
        id: 27038,
        x: 100,
        y: 200,
        name: 'Shaper of Storms',
        stats: ['Shocks always increase damage taken by at least 15%.'],
        notable: true,
        keystone: false,
      },
      {
        id: 58998,
        x: 120,
        y: 200,
        name: 'Attack and Cast Speed',
        stats: ['4% increased Cast Speed'],
        notable: false,
        keystone: false,
      },
      {
        id: 90000,
        x: 140,
        y: 200,
        name: 'Unallocated Passive',
        stats: ['Unallocated'],
        notable: false,
        keystone: false,
      },
    ],
    edges: [[1, 58998] as const, [58998, 27038] as const, [58998, 90000] as const],
    backgrounds: [{
      x: 110,
      y: 200,
      frame: {
        href: '/__official-assets/poe1-passive/assets/group.webp',
        sheetWidth: 32,
        sheetHeight: 32,
        x: 0,
        y: 0,
        width: 12,
        height: 8,
      },
      half: true,
    }],
    center: { x: 120, y: 200 },
    startId: 1,
  },
}));
const originalTopologyNodes = [...topology.nodes];

vi.mock('../assets/official-tree-artwork.ts', () => ({
  useOfficialAscendancyPortrait: () => ({
    href: '/__official-assets/poe1-passive/assets/ascendancy-0.webp',
    sheetWidth: 190,
    sheetHeight: 190,
    x: 0,
    y: 0,
    width: 190,
    height: 190,
  }),
  useOfficialPoe1AscendancyTopology: () => topology,
  useOfficialPoe1AscendancyArt: () => undefined,
}));

import AscendancyPanelPoe1 from './AscendancyPanelPoe1.tsx';

describe('AscendancyPanelPoe1 official topology', () => {
  it('draws the class portrait backdrop, not the passive group frame', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyPanelPoe1, {
      ascendancyId: 'elementalist',
      selected: [{ node: 'shaper-of-storms', lab: 1 }],
      selectedNodeIds: [27038, 58998],
    }));

    // The ascendancy class art is the correct backdrop; the passive-tree group
    // frame must not appear on top of it.
    expect(markup).toContain('data-ascendancy-background="portrait"');
    expect(markup).toContain('href="/__official-assets/poe1-passive/assets/ascendancy-0.webp"');
    expect(markup).toContain('<circle cx="120" cy="200" r="190"></circle>');
    expect(markup).toContain('width="380" height="380"');
    expect(markup).not.toContain('data-group-background');
    expect(markup).not.toContain('overflow-auto');
    expect(markup).not.toContain('min-w-');
    expect(markup).toContain('class="block h-auto w-full"');
    expect(markup).toContain('data-node-id="1"');
    expect(markup).toContain('data-node-id="27038"');
    expect(markup).toContain('data-node-id="58998"');
    expect(markup).toContain('data-node-id="90000"');
    expect(markup).toContain('data-node-type="notable"');
    expect(markup).toContain('data-node-type="small"');
    expect(markup).toContain('data-selected="true"');
    expect(markup).toContain('data-selected="false"');
    // Selected nodes stay lit while unselected nodes recede.
    expect(markup).toContain('opacity="0.5"');
    expect(markup).toContain('data-node-frame="notable"');
    expect(markup).toContain('data-node-frame="small"');
    // Every node carries a transparent hit target, so the tooltip opens on
    // unallocated points too.
    expect(markup.match(/data-node-hit="true"/g)).toHaveLength(4);
    // The allocated notable carries its lab badge.
    expect(markup).toContain('>L1</text>');
    expect(markup).toContain('aria-label="Shaper of Storms, allocated at this checkpoint — Shocks always increase damage taken by at least 15%."');
    expect(markup).toContain('aria-label="Unallocated Passive, not allocated at this checkpoint — Unallocated"');
    expect(markup.match(/tabindex="0"/g)).toHaveLength(4);
    expect(markup).toContain('stroke="#111318"');
    expect(markup).toContain('stroke-opacity="1"');
    expect(markup).toContain('Shaper of Storms');
    expect(markup).toContain('Attack and Cast Speed');
  });

  it('connects the start node to an authored notable without measured path IDs', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyPanelPoe1, {
      ascendancyId: 'elementalist',
      selected: [{ node: 'shaper-of-storms', lab: 1 }],
      selectedNodeIds: [],
    }));

    // The start, the intermediate path node and the notable are lit; the
    // sibling branch that leads nowhere stays dark.
    expect(markup).toMatch(/data-node-id="1"[^>]*data-selected="true"/);
    expect(markup).toMatch(/data-node-id="58998"[^>]*data-selected="true"/);
    expect(markup).toMatch(/data-node-id="27038"[^>]*data-selected="true"/);
    expect(markup).toMatch(/data-node-id="90000"[^>]*data-selected="false"/);
  });

  it('keeps the public fallback honest and keyboard-readable without topology or artwork', () => {
    topology.nodes.length = 0;
    try {
      const markup = renderToStaticMarkup(createElement(AscendancyPanelPoe1, {
        ascendancyId: 'elementalist',
        selected: [{ node: 'shaper-of-storms', lab: 1 }],
      }));

      expect(markup).toContain('Neutral node overview only');
      expect(markup).toContain('canonical positions and connections are not included in the public fallback');
      expect(markup).toContain('data-node-type="notable"');
      expect(markup).toContain('data-selected="true"');
      expect(markup).toContain('aria-label="Shaper of Storms, allocated at lab 1');
      expect(markup).toContain('not allocated at this checkpoint');
      expect(markup).toContain('rounded-xl');
      expect(markup).toContain('opacity-65');
    } finally {
      topology.nodes.push(...originalTopologyNodes);
    }
  });
});
