import { describe, expect, it } from 'vitest';
import { poe2CanonicalCheckpoint } from '../core/poe2/guide-checkpoints.ts';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2-guides.ts';

describe('PoE 2 guide flasks', () => {
  it('shows a life and mana flask at every step', () => {
    for (const guide of POE2_GUIDES) {
      for (const step of poe2OrderedSteps(guide)) {
        const flasks = poe2CanonicalCheckpoint(guide, step.id).flasks;
        expect(
          flasks.some((flask) => flask.slot === 'life'),
          `${guide.id} ${step.id} has a life flask`,
        ).toBe(true);
        expect(
          flasks.some((flask) => flask.slot === 'mana'),
          `${guide.id} ${step.id} has a mana flask`,
        ).toBe(true);
      }
    }
  });
});
