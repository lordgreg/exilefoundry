import { describe, expect, it } from 'vitest';
import { formatMeasuredShare } from './format.ts';

describe('formatMeasuredShare', () => {
  it('shows the metric capture date', () => {
    expect(formatMeasuredShare(7, '2026-12-03T12:00:00Z')).toBe(
      '7% measured (captured 2026-12-03)',
    );
  });

  it('does not imply an unknown metric capture date', () => {
    expect(formatMeasuredShare(7)).toBe('7% measured');
  });
});
