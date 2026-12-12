import { describe, expect, it } from 'vitest';
import { pickBoard } from './pick-board.ts';

describe('loot preview board', () => {
  it('fills nine spots with roughly 80% shown and 20% hidden items', () => {
    const items = Array.from({ length: 20 }, (_, index) => ({
      id: `item-${index}`,
      shown: index % 2 === 0,
    }));
    const rows = pickBoard(items, (item) => ({
      shown: item.shown,
      rule: null,
      index: 0,
      reason: 'test',
    }));
    expect(rows).toHaveLength(9);
    expect(rows.filter(({ result }) => result.shown)).toHaveLength(7);
    expect(rows.filter(({ result }) => !result.shown)).toHaveLength(2);
    expect(new Set(rows.map(({ item }) => item.id)).size).toBe(9);
    expect(new Set(rows.map(({ spot }) => `${spot.x},${spot.y}`)).size).toBe(9);
  });

  it('still fills the board when the filter shows every sample', () => {
    const items = Array.from({ length: 9 }, (_, index) => ({ id: `item-${index}` }));
    const rows = pickBoard(items, () => ({
      shown: true,
      rule: null,
      index: 0,
      reason: 'test',
    }));
    expect(rows).toHaveLength(9);
    expect(rows.every(({ result }) => result.shown)).toBe(true);
  });
});
