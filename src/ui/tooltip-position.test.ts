import { describe, expect, it } from 'vitest';
import { positionTooltip, type TooltipPositionInput } from './tooltip-position.ts';

const base: TooltipPositionInput = {
  trigger: { left: 100, top: 200, right: 140, bottom: 240, width: 40, height: 40 },
  tooltip: { width: 120, height: 80 },
  viewport: { width: 400, height: 500 },
};

describe('positionTooltip', () => {
  it('centres above the trigger when space allows', () => {
    expect(positionTooltip(base)).toEqual({ left: 60, top: 112, side: 'above' });
  });

  it('flips below when the preferred side does not fit', () => {
    expect(
      positionTooltip({
        ...base,
        trigger: { ...base.trigger, top: 20, bottom: 60 },
      }),
    ).toEqual({ left: 60, top: 68, side: 'below' });
  });

  it('uses the side with more room when neither side fully fits', () => {
    expect(
      positionTooltip({
        ...base,
        trigger: { ...base.trigger, top: 110, bottom: 150 },
        tooltip: { width: 120, height: 130 },
      }).side,
    ).toBe('below');
  });

  it('honours the preferred side when both sides fit', () => {
    expect(positionTooltip({ ...base, preferredSide: 'below' }).side).toBe('below');
  });

  it('clamps to viewport edges, including oversized tooltips', () => {
    expect(
      positionTooltip({
        ...base,
        trigger: { left: 370, top: 2, right: 400, bottom: 32, width: 30, height: 30 },
        tooltip: { width: 500, height: 600 },
        viewport: { width: 400, height: 500 },
      }),
    ).toEqual({ left: 8, top: 8, side: 'below' });
  });
});
