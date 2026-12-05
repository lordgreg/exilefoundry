import { describe, expect, it } from 'vitest';
import { shouldDismissOnBlur } from './tooltipState.ts';

describe('tooltip touch state', () => {
  it('dismisses when focus leaves the trigger', () => {
    expect(shouldDismissOnBlur(false)).toBe(true);
  });

  it('preserves when focus stays within the trigger', () => {
    expect(shouldDismissOnBlur(true)).toBe(false);
  });
});
