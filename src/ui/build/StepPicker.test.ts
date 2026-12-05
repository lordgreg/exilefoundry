import { createElement } from 'react';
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
};

describe('StepPicker labels', () => {
  it('keeps the PoE 1 level-range label for measured build steps', () => {
    const markup = renderToStaticMarkup(createElement(StepPicker, {
      roots: [{ id: 'leveling', label: 'Leveling', steps: [levelingStep] }],
      step: 'until-12',
      onSelect: () => {},
    }));
    expect(markup).toContain('Lv 7–12');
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
