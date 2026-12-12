import { describe, expect, it } from 'vitest';
import { mechanicsOf } from './seed-hash.ts';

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
    notice: 'Being re-authored for the next patch.',
    changelog: [{ season: 'covens', date: '2026-11-01', notes: ['first'] }],
    leveling: { swaps: [{ gem: 'Frostblink', fromLevel: 4 }], brackets: [{ until: 100, skills: ['Arc'] }] },
    gearProfile: 'caster',
  };
}

describe('mechanics hash input', () => {
  it('leaves every editorial field out', () => {
    const mechanics = mechanicsOf(seed());
    for (const key of ['guide', 'season', 'changelog', 'ratings', 'notice']) {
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

describe('step prose in the mechanics hash', () => {
  function stepSeed(overrides: Record<string, unknown> = {}) {
    return {
      schemaVersion: 1,
      game: 'poe1',
      id: 'sample-build',
      name: 'Sample Build',
      steps: {
        leveling: {
          sub: [
            {
              id: 'leveling-28-38',
              level: 38,
              points: 42,
              enemyLevel: 28,
              main: 'Arc',
              band: 'until-38',
              goals: ['Switch to Arc and add Faster Casting.'],
              lookFor: [
                { slot: 'Weapon', mods: ['Spell damage'], note: 'A magic wand is enough.' },
              ],
              watch: 'Nothing changes at 38.',
              gems: [{ slot: 'Body Armour', gems: [{ name: 'Clarity', maxLevel: 5, note: 'Low.' }] }],
              ...overrides,
            },
          ],
        },
      },
    };
  }

  it('leaves step advice, the checkpoint label and gem notes out of the hash', () => {
    const step = mechanicsOf(stepSeed()).steps as {
      leveling: { sub: Record<string, unknown>[] };
    };
    for (const key of ['goals', 'lookFor', 'watch', 'band']) {
      expect(step.leveling.sub[0], key).not.toHaveProperty(key);
    }
    const gems = step.leveling.sub[0]!.gems as { gems: Record<string, unknown>[] }[];
    expect(gems[0]!.gems[0]).not.toHaveProperty('note');
  });

  it('does not move when only step advice changes', () => {
    const before = mechanicsOf(stepSeed());
    const after = mechanicsOf(
      stepSeed({
        goals: ['Level with Spark instead.'],
        watch: 'Rewritten advice.',
        band: 'until-38',
        lookFor: [{ slot: 'Weapon', mods: ['Spell damage'] }],
      }),
    );
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });

  it('still moves when a step mechanics field changes', () => {
    const before = mechanicsOf(stepSeed());
    const after = mechanicsOf(stepSeed({ points: 44 }));
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });
});
