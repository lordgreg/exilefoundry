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

vi.mock('./assets/officialTreeArtwork.ts', () => ({
  useOfficialAscendancyPortrait: () => undefined,
  useOfficialPoe1AscendancyTopology: () => topology,
  useOfficialTreeArtwork: () => undefined,
}));

import AscendancyPanel from './AscendancyPanel.tsx';

describe('AscendancyPanel official topology', () => {
  it('renders the local group background and exact selected path IDs', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyPanel, {
      ascendancyId: 'elementalist',
      selected: [{ node: 'shaper-of-storms', lab: 1 }],
      selectedNodeIds: [27038, 58998],
    }));

    expect(markup).toContain('href="/__official-assets/poe1-passive/assets/group.webp"');
    expect(markup).toContain('opacity="0.18"');
    expect(markup.match(/fill="#e5be68"/g)).toHaveLength(2);
    expect(markup).toContain('stroke="#e5be68"');
    expect(markup).toContain('fill="#25232a"');
    expect(markup).toContain('data-node-id="27038"');
    expect(markup).toContain('data-node-id="58998"');
    expect(markup).toContain('data-node-id="90000"');
    expect(markup).toContain('aria-label="Shaper of Storms, allocated at this checkpoint — Shocks always increase damage taken by at least 15%."');
    expect(markup).toContain('aria-label="Unallocated Passive, not allocated at this checkpoint — Unallocated"');
    expect(markup.match(/tabindex="0"/g)).toHaveLength(3);
    expect(markup).toContain('Shaper of Storms');
    expect(markup).toContain('Attack and Cast Speed');
  });
});
