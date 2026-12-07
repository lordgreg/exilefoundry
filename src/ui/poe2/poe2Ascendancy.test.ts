import { describe, expect, it } from 'vitest';
import { allocatedAscendancyAwards } from './poe2Ascendancy.ts';
import { ascendancySlug } from './poe2TreeGeometry.ts';

const order = [
  { node: 'the-unseen-path', award: 1 },
  { node: 'the-lesser-harm', award: 2 },
  { node: 'forced-outcome', award: 3 },
  { node: 'unnamed-heartwood', award: 4 },
];
const slugIds = {
  'the-unseen-path': '5571',
  'the-lesser-harm': '34313',
  'forced-outcome': '55135',
  'unnamed-heartwood': '52374',
};

describe('PoE 2 ascendancy awards', () => {
  it('shows only notables the step has already allocated', () => {
    // Four points are spent, but two of them are small passives, so only the
    // first two authored notables are enabled at this checkpoint.
    expect(allocatedAscendancyAwards(order, slugIds, [11335, 5571, 25092, 34313]))
      .toEqual([order[0], order[1]]);
    expect(allocatedAscendancyAwards(order, slugIds, [5571, 34313, 55135, 52374]))
      .toHaveLength(4);
    expect(allocatedAscendancyAwards(order, slugIds, [])).toEqual([]);
  });

  it('waits for the geometry slug map instead of guessing', () => {
    expect(allocatedAscendancyAwards(order, undefined, [5571])).toEqual([]);
  });

  it('resolves authored award slugs from tree node names', () => {
    expect(ascendancySlug('The Unseen Path')).toBe('the-unseen-path');
    expect(ascendancySlug('The Lesser Harm')).toBe('the-lesser-harm');
    expect(ascendancySlug('Unnamed Heartwood')).toBe('unnamed-heartwood');
  });
});
