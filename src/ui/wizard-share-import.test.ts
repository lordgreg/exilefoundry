import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rule } from '../core/filter/types.ts';
import { shapeRules } from '../core/rules/sanitize.ts';
import { decodeShare, encodeShare } from '../core/share/codec.ts';
import { classifyHashRoute } from './GameRoute.tsx';
import { saveCustomRules } from './rules/storage.ts';
import { chooseImportedRules } from './wizard-share-import.ts';
import {
  coerceWizardState,
  isRetiredPresetState,
  parseWizardHash,
  ruleKey,
  wizardHash,
  type WizardState,
} from './wizard-state.ts';

const existing: Rule[] = [{ action: 'Show', baseTypes: ['Leather Belt'] }];
const imported: Rule[] = [{ action: 'Hide', baseTypes: ['Iron Hat'] }];

afterEach(() => vi.unstubAllGlobals());

describe('choosing My rules for a share import', () => {
  it.each([
    ['missing', {}],
    ['empty', { customRules: [] }],
    ['fully rejected', { customRules: ['bad rule', null] }],
  ])('keeps saved rules when the incoming rules are %s', async (_label, fields) => {
    const json = JSON.stringify({ v: 1, state: { mode: 'scratch' }, ...fields });
    const code = `r1.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    const payload = await decodeShare(code);
    const { rules } = shapeRules(payload.customRules ?? payload.rules ?? []);
    const confirm = vi.fn(() => true);

    expect(rules).toEqual([]);
    expect(chooseImportedRules(rules, existing, confirm)).toBe(existing);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('only replaces saved rules after explicit confirmation', () => {
    const reject = vi.fn(() => false);
    const confirm = vi.fn(() => true);
    expect(chooseImportedRules(imported, existing, reject)).toBe(existing);
    expect(chooseImportedRules(imported, existing, confirm)).toBe(imported);
    expect(reject).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('uses incoming rules without confirmation when nothing is saved', () => {
    const confirm = vi.fn(() => false);
    expect(chooseImportedRules(imported, [], confirm)).toBe(imported);
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each(['__proto__', 'constructor', 'a', 'covens'])(
    'leaves My rules and storage untouched for a retired meta share (league %s)',
    async (leagueId) => {
      const data = new Map<string, string>();
      const setItem = vi.fn((key: string, value: string) => data.set(key, value));
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => data.get(key) ?? null,
        setItem,
      });
      saveCustomRules('start', existing);
      const before = [...data];
      setItem.mockClear();

      const { code } = await encodeShare({
        v: 2,
        game: 'poe1',
        label: 'Imported build',
        presetVersion: 'x',
        state: {
          mode: 'meta',
          leagueId,
          familyId: 'minion',
          skillId: 'summon-skeletons',
          ascendancyId: 'necromancer',
        } as never,
        customRules: [],
      });
      const route = await classifyHashRoute(`#code=${code}`);
      expect(route.status).toBe('ready');
      if (route.status !== 'ready' || !route.payload) throw new Error('Expected a ready share route');
      expect(isRetiredPresetState(route.payload.state)).toBe(true);
      expect(setItem.mock.calls).toEqual([]);
      expect([...data]).toEqual(before);
    },
  );

  it.each([
    ['canonical', 'strict', 'contrast', 'strict', 'contrast'],
    ['legacy normal', 'normal', 'classic', 'soft', 'rarity'],
    ['legacy very-strict', 'very-strict', 'classic', 'uber', 'rarity'],
    ['constructor', 'constructor', 'constructor', 'soft', 'rarity'],
    ['__proto__', '__proto__', '__proto__', 'soft', 'rarity'],
    ['toString', 'toString', 'toString', 'soft', 'rarity'],
    ['boolean and number', true, 7, 'soft', 'rarity'],
    ['null', null, null, 'soft', 'rarity'],
    ['arrays', ['very-strict'], ['contrast'], 'soft', 'rarity'],
    ['objects', { toString: null, valueOf: null }, { toString: null }, 'soft', 'rarity'],
  ])('normalizes decoded share options for %s values', async (_label, strictness, theme, expectedStrictness, expectedTheme) => {
    const { code } = await encodeShare({
      v: 2,
      game: 'poe1',
      label: 'Imported build',
      presetVersion: 'x',
      state: { mode: 'family', familyId: 'bow', strictness, theme },
    });
    const { state } = await decodeShare(code);
    const importedState = coerceWizardState(state as Partial<WizardState>);
    expect(importedState).toMatchObject({
      strictness: expectedStrictness,
      theme: expectedTheme,
    });
    expect(ruleKey(importedState)).toBe('family:bow');
    expect(parseWizardHash(`#${wizardHash(importedState)}`)).toMatchObject({
      strictness: expectedStrictness,
      theme: expectedTheme,
    });
  });
});
