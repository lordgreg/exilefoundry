import { describe, expect, it } from 'vitest';
import {
  directionForKey,
  nextNodeInDirection,
  type PositionedNode,
} from './tree-keyboard.ts';

const at = (id: number, x: number, y: number): PositionedNode => ({ id, x, y });
const origin = at(1, 0, 0);

describe('directionForKey', () => {
  it('maps the four arrow keys and rejects everything else', () => {
    expect(directionForKey('ArrowUp')).toBe('up');
    expect(directionForKey('ArrowRight')).toBe('right');
    expect(directionForKey('ArrowDown')).toBe('down');
    expect(directionForKey('ArrowLeft')).toBe('left');
    expect(directionForKey('Enter')).toBeNull();
    expect(directionForKey('Escape')).toBeNull();
    expect(directionForKey('ArrowUpLeft')).toBeNull();
  });
});

describe('nextNodeInDirection entry point', () => {
  const nodes = [at(4, 10, 0), at(2, 0, -10)];

  it('starts at the first node in geometry order when nothing is active', () => {
    expect(nextNodeInDirection(nodes, null, 'right')?.id).toBe(4);
    expect(nextNodeInDirection(nodes, null, 'up')?.id).toBe(4);
  });

  it('treats an id that is not in this geometry as no active node', () => {
    expect(nextNodeInDirection(nodes, 999, 'down')?.id).toBe(4);
  });

  it('returns null when there is nothing to move to', () => {
    expect(nextNodeInDirection([], null, 'right')).toBeNull();
    expect(nextNodeInDirection([], 999, 'left')).toBeNull();
    expect(nextNodeInDirection([origin], origin.id, 'right')).toBeNull();
  });
});

describe('nextNodeInDirection directional preference', () => {
  const nodes = [
    origin,
    at(2, 10, 0), // right
    at(3, 0, -10), // up
    at(4, -10, 0), // left
    at(5, 0, 10), // down
  ];

  it('moves along the arrow axis and never backwards', () => {
    expect(nextNodeInDirection(nodes, origin.id, 'right')?.id).toBe(2);
    expect(nextNodeInDirection(nodes, origin.id, 'up')?.id).toBe(3);
    expect(nextNodeInDirection(nodes, origin.id, 'left')?.id).toBe(4);
    expect(nextNodeInDirection(nodes, origin.id, 'down')?.id).toBe(5);
  });

  it('prefers a node in the 45° cone over a nearer node off to the side', () => {
    const diagonal = [origin, at(20, 0.5, -3), at(21, 12, 0)];

    // The diagonal node is much closer, but pressing right must go right.
    expect(nextNodeInDirection(diagonal, origin.id, 'right')?.id).toBe(21);
  });

  it('falls back to the most aligned node when the cone is empty', () => {
    const wide = [origin, at(30, 1, -3), at(31, 1, -2)];

    expect(nextNodeInDirection(wide, origin.id, 'right')?.id).toBe(31);
  });

  it('ignores nodes behind the arrow and nodes level with the active one', () => {
    const behind = [origin, at(40, -5, 0), at(41, 0, -5)];

    expect(nextNodeInDirection(behind, origin.id, 'right')).toBeNull();
  });
});

describe('nextNodeInDirection deterministic ties', () => {
  it('breaks an exact distance and angle tie by the lower node id regardless of input order', () => {
    const lower = at(7, 10, -1);
    const higher = at(9, 10, 1);

    expect(nextNodeInDirection([origin, higher, lower], origin.id, 'right')?.id).toBe(7);
    expect(nextNodeInDirection([origin, lower, higher], origin.id, 'right')?.id).toBe(7);
  });

  it('prefers the nearest candidate inside the cone', () => {
    const nodes = [origin, at(50, 12, 1), at(51, 6, -2)];

    expect(nextNodeInDirection(nodes, origin.id, 'right')?.id).toBe(51);
  });

  it('keeps the active node out of its own candidates', () => {
    expect(nextNodeInDirection([origin, at(60, 4, 0)], origin.id, 'right')?.id).toBe(60);
  });
});
