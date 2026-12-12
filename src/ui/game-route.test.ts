import { describe, expect, it } from 'vitest';
import { encodeShare } from '../core/share/codec.ts';
import { encodePoe2CandidateHash } from './poe2/candidate-state.ts';
import {
  classifyHashRoute,
  gameFromHash,
  isPoe1SelectionHash,
} from './GameRoute.tsx';

const poe2Catalogue = {
  families: ['spear-shield', 'crossbow', 'wand-focus'],
  ascendancies: ['amazon', 'witchhunter', 'stormweaver'],
};

describe('game hash routing', () => {
  it('defaults only an absent identity to PoE 1', () => {
    expect(gameFromHash('')).toBe('poe1');
    expect(gameFromHash('#mode=start')).toBe('poe1');
    expect(gameFromHash('#game=poe1')).toBe('poe1');
  });

  it('retains a valid PoE 2 identity', () => {
    expect(gameFromHash('#game=poe2&mode=family')).toBe('poe2');
  });

  it('fails closed for malformed, unknown, duplicate, or conflicting identities', () => {
    for (const hash of [
      '#game=',
      '#game=poe3',
      '#game=poe1&game=poe1',
      '#game=poe1&gameId=poe2',
    ]) expect(gameFromHash(hash)).toBe('invalid');
  });

  it('accepts only PoE 1 connected-file selections', () => {
    expect(isPoe1SelectionHash('mode=family&family=bow')).toBe(true);
    expect(isPoe1SelectionHash('game=poe1&mode=family&family=bow')).toBe(true);
    expect(isPoe1SelectionHash('game=poe2&mode=family')).toBe(false);
    expect(isPoe1SelectionHash('game=unknown&mode=family')).toBe(false);
    expect(isPoe1SelectionHash('code=r2.payload')).toBe(false);
  });

  it('classifies code-only PoE 2 links before the PoE 1 route can mount', async () => {
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'PoE 2',
      presetVersion: 'x',
      rules: [{ unsafe: true }],
    });
    await expect(
      classifyHashRoute(`#code=${code}`, { catalogue: poe2Catalogue }),
    ).resolves.toMatchObject({
      status: 'unavailable',
      game: 'invalid',
    });
    await expect(
      classifyHashRoute(`#game=poe1&code=${code}`),
    ).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });
  });

  it('routes PoE 2 links without an availability opt-in', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe2' as const,
      label: 'PoE 2',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      },
      customRules: [{ opaque: { futureCondition: 'preserved' } }],
    };
    const { code } = await encodeShare(payload);

    await expect(classifyHashRoute('#game=poe2', { catalogue: poe2Catalogue })).resolves.toMatchObject({ status: 'candidate', game: 'poe2' });
    await expect(classifyHashRoute(
      '#game=poe2&mode=family&family=crossbow&phase=endgame&strictness=uber',
      { catalogue: poe2Catalogue },
    )).resolves.toMatchObject({
      status: 'candidate',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'uber',
      },
    });
    const candidate = await classifyHashRoute(`#code=${code}`, { catalogue: poe2Catalogue });
    expect(candidate).toMatchObject({
      status: 'candidate',
      game: 'poe2',
      payload: {
        v: 2,
        game: 'poe2',
        state: payload.state,
        customRules: payload.customRules,
      },
    });
    if (candidate.status !== 'candidate') throw new Error('Expected candidate route');
    expect(candidate.payload?.customRules).toEqual(payload.customRules);
  });

  it('rejects invalid and unsupported PoE 2 share state instead of falling back', async () => {
    const unsupported = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'Unknown family',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'poe1-minion',
        phase: 'campaign',
        strictness: 'soft',
      },
      customRules: [{ condition: { future: true } }],
    });
    await expect(classifyHashRoute(`#code=${unsupported.code}`, { catalogue: poe2Catalogue })).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });
    await expect(classifyHashRoute(
      '#game=poe2&mode=family&family=unknown&phase=campaign&strictness=soft',
      { catalogue: poe2Catalogue },
    )).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });
    await expect(classifyHashRoute('#game=poe2', {})).resolves.toMatchObject({ status: 'candidate', game: 'poe2' });
  });

  it('rejects explicit and embedded game identity conflicts', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe1' as const,
      label: 'PoE 1',
      presetVersion: 'x',
      state: { mode: 'family', familyId: 'bow' },
    };
    const { code } = await encodeShare(payload);
    await expect(
      classifyHashRoute(`#game=poe2&code=${code}`),
    ).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });

    const legacy = await encodeShare({
      v: 1,
      label: 'Legacy rules',
      presetVersion: 'x',
      rules: [],
    });
    await expect(classifyHashRoute(
      `#game=poe2&code=${legacy.code}`,
      { catalogue: poe2Catalogue },
    )).resolves.toMatchObject({ status: 'unavailable', game: 'invalid' });
  });

  it('uses the page game only when the hash has no explicit identity', async () => {
    await expect(classifyHashRoute(
      '#mode=family&family=crossbow&phase=campaign&strictness=soft',
      { catalogue: poe2Catalogue, fallbackGame: 'poe2' },
    )).resolves.toMatchObject({
      status: 'candidate',
      game: 'poe2',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      },
    });
    await expect(classifyHashRoute(
      '#game=poe1&mode=start',
      { catalogue: poe2Catalogue, fallbackGame: 'poe2' },
    )).resolves.toMatchObject({ status: 'ready', game: 'poe1' });
  });

  it('opens a PoE 2 start hash as an empty candidate', async () => {
    await expect(
      classifyHashRoute('#game=poe2&mode=start', { catalogue: poe2Catalogue }),
    ).resolves.toMatchObject({ status: 'candidate', game: 'poe2' });
  });

  it('round-trips the builder hash through the preflight', async () => {
    const state = {
      mode: 'ascendancy' as const,
      ascendancyId: 'amazon',
      familyId: 'spear-shield',
      phase: 'endgame' as const,
      strictness: 'strict' as const,
    };
    const hash = encodePoe2CandidateHash(state);
    expect(gameFromHash(hash)).toBe('poe2');
    await expect(
      classifyHashRoute(hash, { catalogue: poe2Catalogue }),
    ).resolves.toMatchObject({ status: 'candidate', game: 'poe2', state });
    expect(hash).toContain('game=poe2');
  });

  it('preloads valid PoE 1 code and retains ordinary fallback routes', async () => {
    const payload = {
      v: 2 as const,
      game: 'poe1' as const,
      label: 'Bow',
      presetVersion: 'x',
      state: { mode: 'family', familyId: 'bow' },
      customRules: [],
    };
    const { code } = await encodeShare(payload);
    await expect(classifyHashRoute(`#code=${code}`)).resolves.toMatchObject({
      status: 'ready',
      payload,
    });
    await expect(classifyHashRoute('#mode=start')).resolves.toMatchObject({
      status: 'ready',
      game: 'poe1',
    });
  });

  it.each([
    [
      'raw duplicate game',
      'r2.eyJ2IjoyLCJnYW1lIjoicG9lMiIsImdcdTAwNjFtZSI6InBvZTEiLCJsYWJlbCI6IkJ1aWxkIiwicHJlc2V0VmVyc2lvbiI6IngiLCJzdGF0ZSI6e319',
    ],
    [
      'compressed duplicate state gameId',
      'd2.NczNCkBAFEDhdznrWRhJuUs7L2BlQ3OTGj-ZISXvLmR9Ot_JjqSGvh0VYZnVYvBtpx6h3AbvMCyrBo21rmGYJ4QDQ4jNliS5jYqc71-5T0j5vKdnhfvZ67oB',
    ],
    [
      'legacy non-array rules',
      'r1.eyJ2IjoxLCJsYWJlbCI6IkJ1aWxkIiwicHJlc2V0VmVyc2lvbiI6IngiLCJjdXN0b21SdWxlcyI6e319',
    ],
  ])('does not open the PoE 1 storage/import route for %s', async (_label, code) => {
    for (const game of ['', 'game=poe1&']) {
      await expect(classifyHashRoute(`#${game}code=${code}`)).resolves.toMatchObject({
        status: 'unavailable',
        game: 'invalid',
      });
    }
  });
});
