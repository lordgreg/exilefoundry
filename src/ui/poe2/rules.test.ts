import { beforeEach, describe, expect, it } from 'vitest';
import { loadCustomRules, saveCustomRules } from '../rules/storage.ts';
import { poe2SelectionKey, type Poe2CandidateState } from './candidate-state.ts';
import { clearPoe2Rules, loadPoe2Rules, savePoe2Rules } from './rules.ts';

function installStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

let data: Map<string, string>;

beforeEach(() => {
  data = installStorage();
});

const crossbow: Poe2CandidateState = {
  mode: 'family',
  familyId: 'crossbow',
  phase: 'endgame',
  strictness: 'strict',
};

describe('PoE 2 My rules', () => {
  it('round-trips valid registry rules under the game-scoped selection key', () => {
    const rules = [
      { action: 'Show' as const, Class: 'Crossbows' },
      { action: 'Show' as const, BaseType: 'Gold' },
    ];
    expect(savePoe2Rules(crossbow, rules)).toEqual({ ok: true });
    expect(loadPoe2Rules(crossbow)).toEqual({ rules, notices: [] });
    expect(
      JSON.parse(data.get('exilefoundry.custom-rules.v2.poe2') ?? '{}'),
    ).toEqual({ [poe2SelectionKey(crossbow)]: rules });
    expect(data.has('exilefoundry.custom-rules.v2')).toBe(false);
  });

  it('keeps My rules when only phase or strictness changes', () => {
    const rules = [
      { action: 'Show' as const, Class: 'Crossbows' },
      { action: 'Show' as const, BaseType: 'Gold' },
    ];
    expect(savePoe2Rules(crossbow, rules)).toEqual({ ok: true });
    for (const phase of ['campaign', 'maps', 'endgame'] as const) {
      for (const strictness of ['soft', 'strict', 'uber'] as const) {
        expect(
          loadPoe2Rules({ ...crossbow, phase, strictness }).rules,
          `${phase}/${strictness}`,
        ).toEqual(rules);
      }
    }
  });

  it('migrates legacy phase/strictness-scoped rules to the selection key', () => {
    const rules = [{ action: 'Show' as const, Class: 'Crossbows' }];
    const legacyKey = 'poe2:family:crossbow:endgame:soft';
    data.set(
      'exilefoundry.custom-rules.v2.poe2',
      JSON.stringify({ [legacyKey]: rules }),
    );
    const loaded = loadPoe2Rules({ ...crossbow, strictness: 'strict' });
    expect(loaded.rules).toEqual(rules);
    expect(
      JSON.parse(data.get('exilefoundry.custom-rules.v2.poe2') ?? '{}'),
    ).toEqual({ 'poe2:family:crossbow': rules });
  });

  it('keeps PoE 1 rules separate even for the same human-readable selection', () => {
    saveCustomRules(poe2SelectionKey(crossbow), [
      { action: 'Show', id: 'poe1-rule' },
    ]);
    savePoe2Rules(crossbow, [{ action: 'Show' as const, Class: 'Crossbows' }]);
    expect(loadPoe2Rules(crossbow).rules).toEqual([
      { action: 'Show', Class: 'Crossbows' },
    ]);
    expect(loadCustomRules(poe2SelectionKey(crossbow))).toEqual([
      { action: 'Show', id: 'poe1-rule' },
    ]);
  });

  it('rejects non-JSON rules without overwriting the stored record', () => {
    const rules = [{ action: 'Show' as const, Class: 'Crossbows' }];
    savePoe2Rules(crossbow, rules);
    const result = savePoe2Rules(crossbow, [
      { futureRule: undefined } as unknown as Record<string, unknown>,
    ]);
    expect(result.ok).toBe(false);
    expect(loadPoe2Rules(crossbow).rules).toEqual(rules);
  });

  it('rejects registry-invalid rules on save with clear diagnostics', () => {
    const rules = [
      { action: 'Show' as const, Class: 'Waystones' },
      { action: 'Hide' as const, Class: 'NotAClass' },
      { action: 'Show' as const, BaseType: 'NotABase' },
    ];
    const result = savePoe2Rules(crossbow, rules);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain('Rule 2:');
      expect(result.message).toContain('Rule 3:');
      expect(result.message).toContain('NotAClass');
      expect(result.message).toContain('NotABase');
    }
    // Storage unchanged
    expect(loadPoe2Rules(crossbow).rules).toEqual([]);
  });

  it('reports malformed stored rules and leaves them untouched', () => {
    const key = poe2SelectionKey(crossbow);
    data.set(
      'exilefoundry.custom-rules.v2.poe2',
      JSON.stringify({ [key]: [null] }),
    );
    const loaded = loadPoe2Rules(crossbow);
    expect(loaded.rules).toEqual([]);
    expect(loaded.notices[0]).toContain('could not be read safely');
    expect(data.get('exilefoundry.custom-rules.v2.poe2')).toContain(key);
  });

  it('loads stored rules but reports registry-invalid ones and leaves storage untouched', () => {
    const key = poe2SelectionKey(crossbow);
    const storedRules = [
      { action: 'Show', Class: 'Waystones' },
      { action: 'Hide', Class: 'NotAClass' },
      { action: 'Show', BaseType: 'NotABase' },
    ];
    data.set(
      'exilefoundry.custom-rules.v2.poe2',
      JSON.stringify({ [key]: storedRules }),
    );
    const loaded = loadPoe2Rules(crossbow);
    expect(loaded.rules).toEqual([{ action: 'Show', Class: 'Waystones' }]);
    expect(loaded.notices.some((n) => n.includes('Rule 2:'))).toBe(true);
    expect(loaded.notices.some((n) => n.includes('Rule 3:'))).toBe(true);
    expect(loaded.notices.some((n) => n.includes('left in storage'))).toBe(true);
    // Storage unchanged
    expect(data.get('exilefoundry.custom-rules.v2.poe2')).toContain('NotAClass');
  });

  it('migrates legacy PoE 2 custom rules to the new key', () => {
    const key = poe2SelectionKey(crossbow);
    const rules = [{ action: 'Show' as const, Class: 'Crossbows' }];
    data.set('filterpath.custom-rules.v2.poe2', JSON.stringify({ [key]: rules }));
    expect(loadPoe2Rules(crossbow)).toEqual({ rules, notices: [] });
    expect(data.get('exilefoundry.custom-rules.v2.poe2')).toBe(JSON.stringify({ [key]: rules }));
    expect(data.has('filterpath.custom-rules.v2.poe2')).toBe(false);
  });

  it('clears only the current selection and does not touch PoE 1', () => {
    savePoe2Rules(crossbow, [{ action: 'Show' as const, Class: 'Crossbows' }]);
    savePoe2Rules(
      { mode: 'from-scratch', phase: 'campaign', strictness: 'soft' },
      [{ action: 'Show' as const, BaseType: 'Gold' }],
    );
    saveCustomRules('same', [{ action: 'Show', id: 'poe1' }]);

    clearPoe2Rules(crossbow);
    expect(loadPoe2Rules(crossbow).rules).toEqual([]);
    expect(
      loadPoe2Rules({ mode: 'from-scratch', phase: 'campaign', strictness: 'soft' })
        .rules,
    ).toHaveLength(1);
    expect(loadCustomRules('same')).toHaveLength(1);
  });
});
