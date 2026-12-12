import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { StepViewRoot } from '../../core/builds/step-view.ts';
import GuideSectionNav from './GuideSectionNav.tsx';

const roots: StepViewRoot[] = [
  {
    id: 'leveling',
    label: 'Leveling',
    steps: [
      { id: 'leveling-12', root: 'leveling', level: 12, from: 1, measured: true, milestone: 'Rolling Magma' },
    ],
  },
  {
    id: 'maps',
    label: 'Maps',
    steps: [
      { id: 'maps-90', root: 'maps', level: 90, from: 69, measured: true, milestone: 'Red maps' },
    ],
  },
];

const sections = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'guide', label: 'Guide' },
];

describe('GuideSectionNav', () => {
  it('names the selected step in both the desktop rail and the mobile bar', () => {
    const markup = renderToStaticMarkup(createElement(GuideSectionNav, {
      sections,
      roots,
      step: 'leveling-12',
      onSelect: () => {},
    }));

    expect(markup).toContain('Lv 12 — Rolling Magma');
    expect(markup).toContain('aria-label="Contents"');
    expect(markup).toContain('Steps');
    // The mobile sheet is a fixed, collapsible control, not a trailing block.
    expect(markup).toContain('fixed inset-x-0 bottom-0');
    expect(markup).toContain('<details');
  });
});
