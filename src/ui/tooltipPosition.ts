export interface TooltipRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface TooltipPositionInput {
  trigger: TooltipRect;
  tooltip: Pick<TooltipRect, 'width' | 'height'>;
  viewport: { width: number; height: number };
  preferredSide?: 'above' | 'below';
  gap?: number;
  margin?: number;
}

export interface TooltipPosition {
  left: number;
  top: number;
  side: 'above' | 'below';
}

/** Place a fixed-position tooltip, flipping vertically and clamping both axes. */
export function positionTooltip({
  trigger,
  tooltip,
  viewport,
  preferredSide = 'above',
  gap = 8,
  margin = 8,
}: TooltipPositionInput): TooltipPosition {
  const spaceAbove = trigger.top - margin;
  const spaceBelow = viewport.height - trigger.bottom - margin;
  const preferredSpace = preferredSide === 'above' ? spaceAbove : spaceBelow;
  const oppositeSpace = preferredSide === 'above' ? spaceBelow : spaceAbove;
  const side =
    preferredSpace >= tooltip.height + gap
      ? preferredSide
      : oppositeSpace >= tooltip.height + gap
        ? preferredSide === 'above'
          ? 'below'
          : 'above'
        : spaceAbove >= spaceBelow
          ? 'above'
          : 'below';
  const maxLeft = Math.max(margin, viewport.width - tooltip.width - margin);
  const left = Math.min(
    Math.max(trigger.left + trigger.width / 2 - tooltip.width / 2, margin),
    maxLeft,
  );
  const requestedTop =
    side === 'above' ? trigger.top - tooltip.height - gap : trigger.bottom + gap;
  const maxTop = Math.max(margin, viewport.height - tooltip.height - margin);
  return {
    left,
    top: Math.min(Math.max(requestedTop, margin), maxTop),
    side,
  };
}
