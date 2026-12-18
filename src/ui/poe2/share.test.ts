import { describe, expect, it } from 'vitest';
import { encodeShare } from '../../core/share/codec.ts';
import { decodePoe2Share } from './share.ts';
import { testCatalogue } from './catalogue-fixture.ts';
import { poe2CatalogueIds } from './catalogue.ts';
import { THEMES } from '../../core/filter/themes.ts';

const ids = poe2CatalogueIds(testCatalogue);

describe('PoE 2 share decoding', () => {
  it('round-trips every shared theme in a game-isolated v2 share', async () => {
    for (const { id: theme } of THEMES) {
      const { code } = await encodeShare({
        v: 2,
        game: 'poe2',
        label: `Crossbow ${theme}`,
        presetVersion: 'x',
        state: {
          mode: 'family',
          familyId: 'crossbow',
          phase: 'maps',
          strictness: 'strict',
          theme,
        },
        customRules: [],
      });
      await expect(decodePoe2Share(code, ids)).resolves.toMatchObject({
        ok: true,
        payload: { state: { theme } },
      });
    }
  });

  it('accepts a valid v2 PoE 2 code with registry-valid rules', async () => {
    const customRules = [
      { action: 'Show' as const, Class: 'Crossbows' },
      { action: 'Show' as const, BaseType: 'Gold' },
    ];
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'Crossbow',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'strict',
      },
      customRules,
    });
    await expect(decodePoe2Share(code, ids)).resolves.toMatchObject({
      ok: true,
      payload: { state: { familyId: 'crossbow' }, customRules },
    });
  });

  it('rejects a code with registry-invalid customRules', async () => {
    const customRules = [
      { action: 'Show' as const, Class: 'Crossbows' },
      { action: 'Hide' as const, Class: 'NotAClass' },
    ];
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'Invalid',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'strict',
      },
      customRules,
    });
    await expect(decodePoe2Share(code, ids)).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      message: expect.stringContaining('NotAClass'),
    });
  });

  it('rejects a code with registry-invalid rules in any rule field', async () => {
    const { code } = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'Invalid baseRules',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'strict',
      },
      customRules: [],
      baseRules: [{ action: 'Show' as const, BaseType: 'NotABase' }],
    });
    await expect(decodePoe2Share(code, ids)).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
      message: expect.stringContaining('NotABase'),
    });
  });

  it('names legacy and PoE 1 codes instead of importing them', async () => {
    const legacy = await encodeShare({
      v: 1,
      label: 'Legacy',
      presetVersion: 'x',
      rules: [],
    });
    await expect(decodePoe2Share(legacy.code, ids)).resolves.toMatchObject({
      ok: false,
      reason: 'legacy',
    });

    const poe1 = await encodeShare({
      v: 2,
      game: 'poe1',
      label: 'PoE 1',
      presetVersion: 'x',
      state: { mode: 'family', familyId: 'bow' },
      customRules: [],
    });
    await expect(decodePoe2Share(poe1.code, ids)).resolves.toMatchObject({
      ok: false,
      reason: 'other-game',
    });
  });

  it('rejects unsupported selections and unreadable codes', async () => {
    const unsupported = await encodeShare({
      v: 2,
      game: 'poe2',
      label: 'Unknown',
      presetVersion: 'x',
      state: {
        mode: 'family',
        familyId: 'poe1-minion',
        phase: 'campaign',
        strictness: 'soft',
      },
      customRules: [],
    });
    await expect(decodePoe2Share(unsupported.code, ids)).resolves.toMatchObject({
      ok: false,
      reason: 'invalid',
    });
    await expect(decodePoe2Share('not a share code', ids)).resolves.toMatchObject({
      ok: false,
      reason: 'unreadable',
    });
  });
});
