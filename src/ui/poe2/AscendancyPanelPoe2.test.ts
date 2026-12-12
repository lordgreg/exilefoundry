import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
  const frame = {
    href: '/__official-assets/poe2-passive/assets/frame.webp',
    sheetWidth: 583,
    sheetHeight: 542,
    x: 0,
    y: 0,
    width: 51,
    height: 51,
  };
  const icon = {
    href: '/__official-assets/poe2-passive/assets/skills.webp',
    sheetWidth: 1029,
    sheetHeight: 1508,
    x: 0,
    y: 0,
    width: 34,
    height: 34,
    overlay: frame,
  };
  const geometry = {
    game: 'poe2' as const,
    gameVersion: 'test',
    bounds: { minX: -100, minY: -100, maxX: 100, maxY: 100 },
    nodes: [
      {
        id: '100',
        x: 0,
        y: 0,
        name: 'Chronomancer',
        stats: [],
        classesStart: [],
        ascendancyName: 'Chronomancer',
        notable: false,
        keystone: false,
        connections: ['101', '102'],
      },
      {
        id: '101',
        x: 100,
        y: 0,
        name: 'Time Manipulation',
        stats: ['A measured effect'],
        classesStart: [],
        ascendancyName: 'Chronomancer',
        notable: true,
        keystone: false,
        connections: ['100'],
      },
      {
        id: '102',
        x: -100,
        y: 0,
        name: 'Path Passive',
        stats: ['6% increased Cast Speed'],
        classesStart: [],
        ascendancyName: 'Chronomancer',
        notable: false,
        keystone: false,
        connections: ['100'],
      },
    ],
    edges: [['100', '101'], ['100', '102']] as [string, string][],
  };
  const background = {
    width: 3000,
    height: 3000,
    offsetX: 0,
    offsetY: 0,
    frame: {
      href: '/__official-assets/poe2-passive/assets/background-sorceress.webp',
      sheetWidth: 3000,
      sheetHeight: 3000,
      x: 1500,
      y: 1500,
      width: 1500,
      height: 1500,
    },
  };
  const state: {
    failed: boolean;
    geometry: typeof geometry | null;
    background: typeof background | undefined;
    art: (nodeId: string | number, allocated: boolean) => typeof icon | undefined;
  } = {
    failed: false,
    geometry,
    background,
    // The normal path node misses on purpose so the neutral fallback is covered.
    art: (nodeId) => (nodeId === '102' ? undefined : icon),
  };
  return state;
});

vi.mock('./poe2-tree-geometry.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('./poe2-tree-geometry.ts')>(),
  usePoe2TreeGeometry: () => ({ geometry: state.geometry, failed: state.failed }),
}));

vi.mock('../assets/official-tree-artwork.ts', () => ({
  useOfficialTreeArtwork: () => state.art,
  useOfficialPoe2AscendancyBackground: () => state.background,
}));

import AscendancyPanelPoe2 from './AscendancyPanelPoe2.tsx';

const originalGeometry = state.geometry;

afterEach(() => {
  state.failed = false;
  state.geometry = originalGeometry;
});

describe('AscendancyPanelPoe2', () => {
  it('draws the official class background, node frames and shared connection styling', () => {
    const markup = renderToStaticMarkup(createElement(AscendancyPanelPoe2, {
      ascendancyName: 'Chronomancer',
      selectedNodeIds: [101],
    }));

    expect(markup).toContain('data-ascendancy-background="true"');
    expect(markup).toContain('opacity="0.3"');
    expect(markup).toContain('href="/__official-assets/poe2-passive/assets/background-sorceress.webp"');
    expect(markup).toContain('href="/__official-assets/poe2-passive/assets/skills.webp"');
    expect(markup).toContain('href="/__official-assets/poe2-passive/assets/frame.webp"');
    expect(markup).toContain('stroke="#111318"');
    expect(markup).toContain('stroke="#e5be68"');
    expect(markup).toContain('data-node-id="100"');
    expect(markup).toContain('data-node-id="101"');
    expect(markup).toContain('data-node-id="102"');
    expect(markup).toContain('data-node-id="100" data-node-type="small" data-selected="true"');
    expect(markup).toContain('data-node-id="101" data-node-type="notable" data-selected="true"');
    expect(markup).toContain('data-node-id="102" data-node-type="small" data-selected="false"');
    expect(markup).toContain('data-node-frame="small"');
    // Every node keeps an invisible, larger hit target for the tooltip.
    expect(markup.match(/data-node-hit="true"/g)).toHaveLength(3);
    expect(markup).toContain('aria-label="Time Manipulation, allocated at this step — A measured effect"');
    expect(markup).toContain('2 ascendancy nodes at this step');
    // The graph fits its panel at a bounded height; no inner scrollbar hides
    // nodes on narrow screens and no tall topology dominates the guide.
    expect(markup).not.toContain('overflow-auto');
    expect(markup).not.toContain('min-w-');
    expect(markup).toContain(
      'class="block h-auto max-h-[22rem] w-full sm:max-h-[26rem] lg:max-h-[34rem]"',
    );
    expect(markup).not.toContain('<text');
  });

  it('keeps the loading and failure states', () => {
    try {
      state.geometry = null;
      expect(renderToStaticMarkup(createElement(AscendancyPanelPoe2, {
        ascendancyName: 'Chronomancer',
        selectedNodeIds: [],
      }))).toContain('Loading the Chronomancer ascendancy');

      state.failed = true;
      expect(renderToStaticMarkup(createElement(AscendancyPanelPoe2, {
        ascendancyName: 'Chronomancer',
        selectedNodeIds: [],
      }))).toContain('PoE 2 ascendancy topology could not be loaded.');
    } finally {
      state.failed = false;
      state.geometry = null;
    }
  });
});
