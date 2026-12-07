import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const { topology } = vi.hoisted(() => ({
  topology: {
    nodes: [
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
    edges: [[27038, 58998] as const, [58998, 90000] as const],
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
  },
}));
const originalTopologyNodes = [...topology.nodes];

vi.mock('../assets/officialTreeArtwork.ts', () => ({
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
  useOfficialTreeArtwork: () => undefined,
}));

import AscendancyPanelPoe1 from './AscendancyPanelPoe1.tsx';

describe('AscendancyPanelPoe1 official topology', () => {
  it('renders the official group background and exact selected path IDs', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyPanelPoe1, {
      ascendancyId: 'elementalist',
      selected: [{ node: 'shaper-of-storms', lab: 1 }],
      selectedNodeIds: [27038, 58998],
    }));

    expect(markup).toContain('href="/__official-assets/poe1-passive/assets/group.webp"');
    // The half frame is drawn twice: the original top half plus its mirror
    // about the group centre, both inside a circular clip.
    expect(markup).toContain('data-group-background="half"');
    expect(markup).toContain('opacity="0.6"');
    // The official group frame is additive art: blending it keeps the dark
    // stone backdrop from turning into an opaque rectangle behind the nodes.
    expect(markup).toContain('style="mix-blend-mode:screen"');
    expect(markup).not.toContain('overflow-auto');
    expect(markup).not.toContain('min-w-');
    expect(markup).toContain('class="block h-auto w-full"');
    expect(markup).toMatch(/id="[^"]*-0"/);
    expect(markup).toMatch(/clip-path="url\(#[^)]*-0\)"/);
    expect(markup).toContain('<circle cx="110" cy="200" r="12"></circle>');
    expect(markup).toContain('transform="translate(0 400) scale(1 -1)"');
    // The group frame is centred on its origin at twice the 0.5-scale crop.
    expect(markup).toContain('width="24" height="16"');
    expect(markup).toContain('viewBox="0 0 12 8"');
    // The viewBox covers the mirrored background extents, not just the nodes.
    expect(markup).toContain('viewBox="96.32 182.32 45.36 35.36"');
    expect(markup.match(/fill="#e5be68"/g)).toHaveLength(1);
    expect(markup).toContain('stroke="#e5be68"');
    expect(markup).toContain('fill="#252d37"');
    expect(markup).toContain('data-node-id="27038"');
    expect(markup).toContain('data-node-id="58998"');
    expect(markup).toContain('data-node-id="90000"');
    expect(markup).toContain('data-node-type="notable"');
    expect(markup).toContain('data-node-type="small"');
    expect(markup).toContain('data-selected="true"');
    expect(markup).toContain('opacity="0.72"');
    expect(markup).toContain('data-node-frame="notable"');
    expect(markup).toContain('data-node-frame="small"');
    expect(markup).toContain('aria-label="Shaper of Storms, allocated at this checkpoint — Shocks always increase damage taken by at least 15%."');
    expect(markup).toContain('aria-label="Unallocated Passive, not allocated at this checkpoint — Unallocated"');
    expect(markup.match(/tabindex="0"/g)).toHaveLength(3);
    expect(markup).toContain('stroke="#111318"');
    expect(markup).toContain('stroke-opacity="1"');
    expect(markup).toContain('Shaper of Storms');
    expect(markup).toContain('Attack and Cast Speed');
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
