import { describe, expect, it } from 'vitest';
import { poe2BaseItem, poe2UniqueItem } from '../core/data/poe2-items.ts';
import { poe2CanonicalCheckpoint } from '../core/poe2/guide-checkpoints.ts';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2-guides.ts';

const ONE_HAND_CLASSES = new Set([
  'One Hand Axe',
  'One Hand Mace',
  'One Hand Sword',
  'Thrusting One Hand Sword',
  'Wand',
  'Sceptre',
  'Spear',
  'Dagger',
  'Rune Dagger',
  'Claw',
  'Flail',
  'Bow',
]);

function needsOffhand(item: { base: string }): boolean {
  const base = item.base.replace(/^(Rare|Magic|Normal)\s+/i, '');
  const itemClass = poe2BaseItem(base)?.itemClass ?? poe2UniqueItem(base)?.itemClass ?? base;
  return ONE_HAND_CLASSES.has(itemClass);
}

describe('PoE 2 guide gear', () => {
  it('authors an off-hand for every one-handed or bow main-hand set', () => {
    for (const guide of POE2_GUIDES) {
      for (const step of poe2OrderedSteps(guide)) {
        const gear = poe2CanonicalCheckpoint(guide, step.id).gear;
        const bySlot = new Map(gear.map((item) => [item.slot, item]));
        for (const [mainSlot, offhandSlot] of [
          ['Weapon 1', 'Weapon 2'],
          ['Weapon 1 Swap', 'Weapon 2 Swap'],
        ] as const) {
          const main = bySlot.get(mainSlot);
          if (!main || !needsOffhand(main)) continue;
          expect(
            bySlot.get(offhandSlot),
            `${guide.id} ${step.id}: ${main.base} in ${mainSlot} needs ${offhandSlot}`,
          ).toBeDefined();
        }
      }
    }
  });
});
