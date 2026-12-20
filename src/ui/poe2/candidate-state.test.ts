import { describe, expect, it } from 'vitest';
import { decodeShare } from '../../core/share/codec.ts';
import {
  encodePoe2CandidateHash,
  encodePoe2CandidateShare,
  isPoe2OpaqueRules,
  poe2SelectionKey,
  validatePoe2CandidateState,
  validatePoe2SharePayload,
  type Poe2CatalogueIds,
} from './candidate-state.ts';

const catalogue: Poe2CatalogueIds = {
  families: ['spear-shield', 'crossbow', 'wand-focus'],
  ascendancies: ['amazon', 'witchhunter', 'stormweaver'],
};

describe('PoE 2 candidate state', () => {
  it('validates scratch, family and ascendancy states against the supplied catalogue', () => {
    expect(validatePoe2CandidateState({
      mode: 'from-scratch',
      phase: 'leveling',
      strictness: 'soft',
    }, catalogue)).toEqual({
      mode: 'from-scratch',
      phase: 'campaign',
      strictness: 'soft',
    });
    expect(validatePoe2CandidateState({
      mode: 'family',
      familyId: 'crossbow',
      phase: 'endgame',
      strictness: 'uber',
    }, catalogue)).toMatchObject({ familyId: 'crossbow', strictness: 'uber' });
    expect(validatePoe2CandidateState({
      mode: 'ascendancy',
      ascendancyId: 'amazon',
      familyId: 'spear-shield',
      phase: 'campaign',
      strictness: 'strict',
    }, catalogue)).toMatchObject({ ascendancyId: 'amazon', familyId: 'spear-shield' });
    expect(validatePoe2CandidateState({
      mode: 'family',
      familyId: 'poe1-minion',
      phase: 'campaign',
      strictness: 'soft',
    }, catalogue)).toBeNull();
  });

  it('rejects unsupported state rather than coercing it', () => {
    for (const unsupported of [
      null,
      { mode: 'meta', phase: 'endgame', strictness: 'soft' },
       { mode: 'from-scratch', phase: 'unknown', strictness: 'soft' },
      { mode: 'family', familyId: 'crossbow', phase: 'endgame', strictness: 'extreme' },
      {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'soft',
        skillId: 'unreleased-skill',
      },
    ]) expect(validatePoe2CandidateState(unsupported, catalogue)).toBeNull();
  });

  it('preserves registry-valid My Rules in a validated v2 share', async () => {
    const rules = [
      { action: 'Show' as const, Class: 'Waystones' },
      { action: 'Show' as const, BaseType: 'Gold' },
    ];
    const state = {
      mode: 'family' as const,
      familyId: 'wand-focus',
      phase: 'endgame' as const,
      strictness: 'strict' as const,
    };
    const { code } = await encodePoe2CandidateShare({
      label: 'Wand focus',
      presetVersion: 'test',
      state,
      customRules: rules,
    }, catalogue);
    const decoded = await decodeShare(code);
    expect(decoded).toMatchObject({
      v: 2,
      game: 'poe2',
      state,
      customRules: rules,
    });
    expect(validatePoe2SharePayload(
      decoded as Extract<typeof decoded, { v: 2; game: 'poe2' }>,
      catalogue,
    )).toMatchObject({ state, customRules: rules });
  });

  it('rejects registry-invalid rules on encode', async () => {
    const rules = [
      { action: 'Show' as const, Class: 'Waystones' },
      { action: 'Hide' as const, Class: 'NotAClass' },
    ];
    const state = {
      mode: 'family' as const,
      familyId: 'wand-focus',
      phase: 'endgame' as const,
      strictness: 'strict' as const,
    };
    await expect(encodePoe2CandidateShare({
      label: 'Invalid',
      presetVersion: 'test',
      state,
      customRules: rules,
    }, catalogue)).rejects.toThrow('Invalid My rules in share');
  });

  it('rejects malformed or non-JSON opaque rules without dropping them', () => {
    expect(isPoe2OpaqueRules([{ condition: { future: true } }])).toBe(true);
    expect(isPoe2OpaqueRules([null])).toBe(false);
    expect(isPoe2OpaqueRules([{ condition: undefined }])).toBe(false);
    expect(isPoe2OpaqueRules([{ condition: Number.NaN }])).toBe(false);
  });

  it('serialises a canonical hash and a game-scoped selection key', () => {
    const family = {
      mode: 'family' as const,
      familyId: 'crossbow',
      phase: 'endgame' as const,
      strictness: 'uber' as const,
    };
    expect(encodePoe2CandidateHash(family)).toBe(
      '#game=poe2&mode=family&family=crossbow&phase=endgame&strictness=uber',
    );
    expect(poe2SelectionKey(family)).toBe('poe2:family:crossbow');
    expect(poe2SelectionKey({ ...family, phase: 'campaign', strictness: 'soft' }))
      .toBe(poe2SelectionKey(family));

    const ascendancy = {
      mode: 'ascendancy' as const,
      ascendancyId: 'amazon',
      familyId: 'spear-shield',
       phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    expect(encodePoe2CandidateHash(ascendancy)).toContain(
      'ascendancy=amazon&family=spear-shield',
    );
    expect(poe2SelectionKey(ascendancy)).toBe(
      'poe2:ascendancy:amazon@spear-shield',
    );
    expect(poe2SelectionKey({ mode: 'from-scratch', phase: 'campaign', strictness: 'soft' }))
      .toBe('poe2:from-scratch:from-scratch');
  });

  it('round-trips explicit league and theme choices in local share state', () => {
    const state = {
      mode: 'family' as const,
      familyId: 'crossbow',
      phase: 'maps' as const,
      strictness: 'strict' as const,
      league: 'standard' as const,
      theme: 'tokyo-night' as const,
    };
    const hash = encodePoe2CandidateHash(state);
    expect(hash).toContain('league=standard&theme=tokyo-night');
    expect(validatePoe2CandidateState(state, catalogue)).toEqual(state);
    expect(validatePoe2CandidateState({ ...state, theme: 'violet' }, catalogue)).toBeNull();
  });
});
