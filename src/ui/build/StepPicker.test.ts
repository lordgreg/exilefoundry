// @vitest-environment happy-dom

import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { StepViewStep } from '../../core/builds/stepView.ts';
import StepPicker from './StepPicker.tsx';

const levelingStep: StepViewStep = {
  id: 'until-12',
  root: 'leveling',
  level: 12,
  from: 7,
  measured: true,
  milestone: 'Cleave',
};

describe('StepPicker labels', () => {
  it('shows the modeled level first and the authored main-skill milestone', () => {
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

  it('switches to a phase first step and keeps its siblings directly selectable', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    const selected: string[] = [];
    const roots = [
      { id: 'leveling', label: 'Leveling / Campaign', steps: [levelingStep] },
      { id: 'maps', label: 'Maps', steps: [{ id: 'maps-white', label: 'Lv 80 — White maps' }, { id: 'maps-red', label: 'Lv 90 — Red maps' }] },
      { id: 'endgame', label: 'Endgame', steps: [{ id: 'endgame-100', label: 'Lv 100 — Min-max' }] },
    ];
    const render = (step: string) => root.render(createElement(StepPicker, {
      roots,
      step,
      onSelect: (id) => selected.push(id),
      variant: 'menu',
    }));

    await act(async () => render('until-12'));
    await act(async () => {
      [...container.querySelectorAll('button')].find((button) => button.textContent?.includes('Maps'))?.click();
    });
    expect(selected).toEqual(['maps-white']);
    expect(container.textContent).toContain('Lv 80 — White maps');
    expect(container.textContent).toContain('Lv 90 — Red maps');

    await act(async () => render('maps-red'));
    expect(container.querySelector('[aria-current="step"]')?.textContent).toContain('Lv 90 — Red maps');
    await act(async () => root.unmount());
  });
});
