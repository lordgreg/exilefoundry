import { describe, expect, it } from 'vitest';
import { isValidPoe2Loadout } from './loadout-validation.ts';
import draft from './seeds/spark-sorceress-chronomancer-draft.json';

const legacyDraft = (() => {
  const { scope: _scope, acquisitionMode: _mode, transitions: _transitions, ...seed } =
    draft as typeof draft & { scope?: unknown; acquisitionMode?: unknown; transitions?: unknown };
  return seed;
})();

describe('PoE 2 transition schema compatibility', () => {
  it('continues to accept the legacy draft without authored transitions', () => {
    expect(isValidPoe2Loadout({ ...legacyDraft, lifecycle: 'draft' })).toBe(true);
  });

  it('accepts a scoped single-state guide without any route', () => {
    const seed = {
      ...legacyDraft,
      lifecycle: 'draft',
      scope: 'single-state',
      acquisitionMode: 'league-start',
      progression: [{
        ...draft.progression[0],
        phase: 'snapshot',
        state: { fields: { playable: true } },
      }],
    };
    expect(isValidPoe2Loadout(seed)).toBe(true);
  });

  it('rejects multiple authored checkpoints in a single-state guide', () => {
    const checkpoint = {
      ...draft.progression[0],
      phase: 'snapshot',
      state: { fields: { playable: true } },
    };
    expect(isValidPoe2Loadout({
      ...legacyDraft,
      lifecycle: 'draft',
      scope: 'single-state',
      acquisitionMode: 'league-start',
      progression: [checkpoint, { ...checkpoint, id: 'another-snapshot', order: 2 }],
    })).toBe(false);
  });

  it('rejects a progression scope without transitions and a single-state self-loop', () => {
    expect(isValidPoe2Loadout({
      ...legacyDraft,
      lifecycle: 'draft',
      scope: 'campaign-to-endgame',
      acquisitionMode: 'league-start',
    })).toBe(false);

    expect(isValidPoe2Loadout({
      ...legacyDraft,
      lifecycle: 'draft',
      scope: 'single-state',
      acquisitionMode: 'league-start',
      progression: [{
        ...draft.progression[0],
        phase: 'snapshot',
        state: { fields: { playable: true } },
      }],
      transitions: [{
        id: 'fake-loop',
        from: draft.progression[0].id,
        to: draft.progression[0].id,
        required: true,
        actions: [{
          id: 'fake-action',
          changes: ['skill'],
          preconditions: [],
          postconditions: [],
          evidence: 'supported',
          availability: {
            classification: 'A',
            source: 'test',
            gameVersion: '0.5.0',
            mode: 'league-start',
            claim: 'test',
            prerequisites: [],
          },
          atomicity: 'playable',
        }],
      }],
    })).toBe(false);
  });

  it('rejects authored transitions with no endpoint state', () => {
    const seed = {
      ...legacyDraft,
      lifecycle: 'draft',
      scope: 'campaign',
      acquisitionMode: 'league-start',
      progression: [
        (({ state: _state, ...checkpoint }) => ({ ...checkpoint, id: 'campaign-level-42', order: 1 }))(legacyDraft.progression[0] as typeof legacyDraft.progression[number] & { state?: unknown }),
        (({ state: _state, ...checkpoint }) => ({ ...checkpoint, id: 'campaign-level-43', order: 2 }))(legacyDraft.progression[0] as typeof legacyDraft.progression[number] & { state?: unknown }),
      ],
      transitions: [{
        id: 'route',
        from: 'campaign-level-42',
        to: 'campaign-level-43',
        required: true,
        actions: [{
          id: 'change',
          changes: ['gear'],
          preconditions: [],
          postconditions: [],
          evidence: 'supported',
          availability: {
            classification: 'A',
            source: 'review',
            gameVersion: '0.5.0',
            mode: 'league-start',
            claim: 'claim',
            prerequisites: [],
          },
          atomicity: 'playable',
        }],
      }],
    };
    expect(isValidPoe2Loadout(seed)).toBe(false);
  });
});
