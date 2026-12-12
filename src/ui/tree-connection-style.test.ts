import { describe, expect, it } from 'vitest';
import { trimConnectionToNodes, TREE_CONNECTION } from './tree-connection-style.ts';

describe('shared tree connection rendering', () => {
  it('uses the same screen-space thickness and subdued inactive color for both games', () => {
    expect(TREE_CONNECTION.inactive).toEqual({
      color: '#25303d',
      opacity: 1,
      width: 1,
    });
    expect(TREE_CONNECTION.active.coreWidth).toBe(2.4);
    expect(TREE_CONNECTION.active.casingWidth).toBe(4.25);
  });

  it('trims lines to node boundaries without dropping short connections', () => {
    expect(trimConnectionToNodes(
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      20,
      20,
    )).toEqual({
      from: { x: 20, y: 0 },
      to: { x: 80, y: 0 },
    });

    const short = trimConnectionToNodes(
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      20,
      20,
    );
    expect(short).toEqual({
      from: { x: 3.5, y: 0 },
      to: { x: 6.5, y: 0 },
    });
  });

  it('returns no segment for coincident nodes', () => {
    expect(trimConnectionToNodes(
      { x: 1, y: 2 },
      { x: 1, y: 2 },
      3,
      3,
    )).toBeNull();
  });
});
