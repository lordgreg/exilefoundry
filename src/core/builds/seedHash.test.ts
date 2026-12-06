import { describe, expect, it } from 'vitest';
import { mechanicsOf } from './seedHash.ts';

/** A seed with the key order the compiler sees. */
function seed(ratings: Record<string, unknown> = { tankiness: 7, singleTarget: 8, clear: 6, cost: 8 }) {
  return {
    schemaVersion: 1,
    game: 'poe1',
    id: 'sample-build',
    name: 'Sample Build',
    ratings,
    guide: { summary: { text: 'prose' } },
    season: 'covens',
    changelog: [{ season: 'covens', date: '2026-11-01', notes: ['first'] }],
    leveling: { swaps: [{ gem: 'Frostblink', fromLevel: 4 }], brackets: [{ until: 100, skills: ['Arc'] }] },
    gearProfile: 'caster',
  };
}

describe('mechanics hash input', () => {
  it('leaves every editorial field out', () => {
    const mechanics = mechanicsOf(seed());
    for (const key of ['guide', 'season', 'changelog', 'ratings']) {
      expect(mechanics, key).not.toHaveProperty(key);
    }
    expect(mechanics.leveling).not.toHaveProperty('swaps');
  });

  it('does not move when only a rating changes', () => {
    const before = mechanicsOf(seed());
    const after = mechanicsOf(seed({ tankiness: 9, singleTarget: 9, clear: 9, cost: 9, leveling: 8 }));
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });

  it('still moves when a mechanics field changes', () => {
    const before = mechanicsOf(seed());
    const after = mechanicsOf({
      ...seed(),
      leveling: { brackets: [{ until: 100, skills: ['Spark'] }] },
    });
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });
});
