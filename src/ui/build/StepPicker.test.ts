// @vitest-environment happy-dom

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { StepViewStep } from '../../core/builds/step-view.ts';
import StepPicker from './StepPicker.tsx';

const levelingStep: StepViewStep = {
  id: 'until-12',
  root: 'leveling',
  level: 12,
  from: 7,
  measured: true,
  milestone: 'Cleave',
};

const mapsWhite: StepViewStep = {
  id: 'maps-white',
  root: 'maps',
  level: 80,
  from: 29,
  measured: true,
  milestone: 'White maps',
};

const mapsRed: StepViewStep = {
  id: 'maps-red',
  root: 'maps',
  level: 90,
  from: 81,
  measured: true,
  milestone: 'Red maps',
};

const endgameStep: StepViewStep = {
  id: 'endgame-100',
  root: 'endgame',
  level: 100,
  from: 91,
  measured: true,
  milestone: 'Min-max',
};

describe('StepPicker labels', () => {
  it('shows the level first and the authored milestone for measured build steps', () => {
    const markup = renderToStaticMarkup(createElement(StepPicker, {
      roots: [{ id: 'leveling', label: 'Leveling', steps: [levelingStep] }],
      step: 'until-12',
      onSelect: () => {},
    }));
    expect(markup).toContain('Lv 12 — Cleave');
    expect(markup).toContain('aria-current="step"');
  });

  it('renders authored PoE 2 labels verbatim without touching PoE 1 step data', () => {
    const markup = renderToStaticMarkup(createElement(StepPicker, {
      roots: [{
        id: 'campaign',
        label: 'Campaign',
        steps: [{ id: 'campaign-level-42', label: 'Lv 42' }],
      }],
      step: 'campaign-level-42',
      onSelect: () => {},
    }));
    expect(markup).toContain('Lv 42');
    expect(markup).toContain('aria-current="step"');
  });
});

describe('StepPicker phase switching', () => {
  it('switches to an inactive phase first step and keeps its siblings directly selectable', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    const selected: string[] = [];
    const roots = [
      { id: 'leveling', label: 'Leveling', steps: [levelingStep] },
      { id: 'maps', label: 'Maps', steps: [mapsWhite, mapsRed] },
      { id: 'endgame', label: 'Endgame', steps: [endgameStep] },
    ];
    const render = (step: string) => root.render(createElement(StepPicker, {
      roots,
      step,
      onSelect: (id) => selected.push(id),
      variant: 'menu',
    }));

    await act(async () => render('until-12'));
    await act(async () => {
      [...container.querySelectorAll('button')]
        .find((button) => button.textContent?.includes('Maps'))
        ?.click();
    });
    expect(selected).toEqual(['maps-white']);
    expect(container.textContent).toContain('Lv 80 — White maps');
    expect(container.textContent).toContain('Lv 90 — Red maps');

    await act(async () => render('maps-red'));
    expect(container.querySelector('[aria-current="step"]')?.textContent)
      .toContain('Lv 90 — Red maps');
    await act(async () => root.unmount());
  });

  it('reveals the selected row inside the bounded list without scrolling ancestors', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    const rect = (top: number, bottom: number) => ({
      top,
      bottom,
      left: 0,
      right: 0,
      width: 0,
      height: bottom - top,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
    const roots = [
      { id: 'leveling', label: 'Leveling', steps: [levelingStep] },
      { id: 'maps', label: 'Maps', steps: [mapsWhite, mapsRed] },
    ];
    const render = (step: string) => root.render(createElement(StepPicker, {
      roots,
      step,
      onSelect: () => {},
      variant: 'menu',
    }));

    try {
      await act(async () => render('maps-white'));
      const list = container.querySelector('[aria-current="step"]')!.parentElement!;
      const redRow = [...container.querySelectorAll('button')]
        .find((button) => button.textContent?.includes('Lv 90 — Red maps'))!;
      // The selected row sits beyond the 192px bound of the list box.
      list.getBoundingClientRect = () => rect(0, 192);
      redRow.getBoundingClientRect = () => rect(300, 324);

      await act(async () => render('maps-red'));

      expect(redRow.getAttribute('aria-current')).toBe('step');
      expect(list.scrollTop).toBe(132);
      // Scrolling ancestors would drag the rail and hide the root headers.
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
      await act(async () => root.unmount());
      container.remove();
    }
  });
});
