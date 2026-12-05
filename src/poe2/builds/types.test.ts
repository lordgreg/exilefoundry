import { describe, expect, it } from 'vitest';
import type { Poe2BuildSeed, Poe2ProgressionStep, Poe2ProgressionTransition } from './types.ts';

const core = {
  schemaVersion: 1 as const,
  game: 'poe2' as const,
  gameVersion: '0.5.0' as const,
  id: 'typed-seed',
  name: 'Typed seed',
  class: 'Sorceress' as const,
  ascendancy: 'Chronomancer' as const,
  spirit: { enabled: false as const },
  charms: [],
  weaponSets: [{ set: 1 as const, mainHand: null, offHand: null }],
  skills: [],
  equipment: [],
  requirements: { attributes: [], resources: [] },
};

const step = {
  id: 'snapshot',
  order: 1,
  kind: 'campaign' as const,
  trigger: 'event',
  description: 'State',
};

const transition: Poe2ProgressionTransition = {
  id: 'one-route',
  from: 'snapshot',
  to: 'end',
  required: true,
  actions: [{
    id: 'change',
    changes: ['skill'],
    preconditions: [],
    postconditions: [],
    evidence: 'supported',
    availability: {
      classification: 'A',
      source: 'source',
      gameVersion: '0.5.0',
      mode: 'league-start',
      claim: 'claim',
      prerequisites: [],
    },
    atomicity: 'playable',
  }],
};

describe('Poe2 progression types', () => {
  it('accepts schema-consistent gem, equipment and respec fields', () => {
    const authoredStep = {
      ...step,
      expectedGemNames: ['Spark'],
      expectedEquipmentNames: ['Sapphire Ring'],
      respecEvidence: [
        { nodeId: '123', reviewed: true, evidence: 'https://example.test/respec' },
      ],
    } satisfies Poe2ProgressionStep;

    expect(authoredStep.expectedGemNames).toEqual(['Spark']);
    expect(authoredStep.expectedEquipmentNames).toEqual(['Sapphire Ring']);
    expect(authoredStep.respecEvidence?.[0]).toMatchObject({ nodeId: '123', reviewed: true });
  });

  it('aligns seed types with single-state and transition schema branches', () => {
    const state = { fields: { playable: true } };
    const singleState = {
      ...core,
      lifecycle: 'production',
      scope: 'single-state',
      acquisitionMode: 'league-start',
      progression: [{ ...step, phase: 'snapshot', state }],
    } satisfies Poe2BuildSeed;

    const transitionSeed = {
      ...core,
      lifecycle: 'draft',
      scope: 'campaign',
      acquisitionMode: 'league-start',
      progression: [
        { ...step, phase: 'campaign', state },
        { ...step, id: 'end', order: 2, phase: 'endgame', state },
      ],
      transitions: [transition],
    } satisfies Poe2BuildSeed;

    expect(singleState.scope).toBe('single-state');
    expect(transitionSeed.transitions).toHaveLength(1);

    // @ts-expect-error Multi-state scopes require at least one transition.
    const noRoute: Poe2BuildSeed = { ...transitionSeed, transitions: [] };
    // @ts-expect-error Single-state seeds must not introduce artificial paths.
    const artificialRoute: Poe2BuildSeed = { ...singleState, transitions: [transition] };
    expect(noRoute).toBeDefined();
    expect(artificialRoute).toBeDefined();
  });
});
