import { describe, expect, it } from 'vitest';
import { BUILDS } from '../compiled-data/builds.ts';
import {
  coerceWizardState,
  DEFAULT_STATE,
  isRetiredPresetHash,
  isRetiredPresetState,
  parseWizardHash,
  ruleKey,
  wizardHash,
  type WizardState,
} from './wizard-state.ts';

describe('wizard hash', () => {
  it('parses family mode', () => {
    const state = parseWizardHash('#mode=family&family=bow');
    expect(state.mode).toBe('family');
    expect(state.familyId).toBe('bow');
  });

  it('parses ascendancy mode', () => {
    const state = parseWizardHash('#mode=ascendancy&ascendancy=juggernaut');
    expect(state.mode).toBe('ascendancy');
    expect(state.ascendancyId).toBe('juggernaut');
    expect(state.familyId).toBe('melee');
  });

  it('round-trips a verified build selection', () => {
    const state = coerceWizardState({
      mode: 'build',
      buildId: 'summon-raging-spirit-necromancer',
    });
    expect(state.mode).toBe('build');
    expect(state.buildId).toBe('summon-raging-spirit-necromancer');
    expect(state.ascendancyId).toBe('necromancer');
    expect(state.familyId).toBe('minion');
    expect(ruleKey(state)).toBe('build:summon-raging-spirit-necromancer');

    const hash = wizardHash(state);
    expect(hash).toContain('mode=build');
    expect(hash).toContain('build=summon-raging-spirit-necromancer');
    expect(parseWizardHash(`#${hash}`)).toEqual(state);
  });

  it('falls back to the first seed for an unknown build id', () => {
    const state = coerceWizardState({ mode: 'build', buildId: 'nope' });
    expect(state.mode).toBe('build');
    expect(state.buildId).toBe(BUILDS[0]!.id);
  });

  it('parses the filter theme', () => {
    const state = parseWizardHash('#mode=family&family=minion&theme=contrast');
    expect(state.theme).toBe('contrast');
  });

  it('defaults to rarity and maps the legacy classic id', () => {
    expect(parseWizardHash('#mode=family&family=minion').theme).toBe('rarity');
    expect(parseWizardHash('#mode=family&family=minion&theme=classic').theme).toBe(
      'rarity',
    );
  });

  it.each([
    ['strict', 'contrast', 'strict', 'contrast'],
    ['uber', 'muted', 'uber', 'muted'],
    ['normal', 'classic', 'soft', 'rarity'],
    ['very-strict', 'classic', 'uber', 'rarity'],
    ['constructor', 'constructor', 'soft', 'rarity'],
    ['__proto__', '__proto__', 'soft', 'rarity'],
    ['toString', 'toString', 'soft', 'rarity'],
    ['true', '0', 'soft', 'rarity'],
    ['{"toString":null}', '["contrast"]', 'soft', 'rarity'],
  ])(
    'normalizes URL strictness %s and theme %s',
    (strictness, theme, expectedStrictness, expectedTheme) => {
      const params = new URLSearchParams({ mode: 'family', strictness, theme });
      expect(parseWizardHash(`#${params}`)).toMatchObject({
        strictness: expectedStrictness,
        theme: expectedTheme,
      });
    },
  );

  it('carries the build name through the hash', () => {
    const state = parseWizardHash(
      '#mode=scratch&scratchStart=show&name=My%20Vortex',
    );
    expect(state.name).toBe('My Vortex');
    expect(wizardHash(state)).toContain('name=My+Vortex');
    expect(parseWizardHash(`#${wizardHash(state)}`)).toEqual(state);
  });

  it('parses from-scratch mode', () => {
    const state = parseWizardHash(
      '#mode=scratch&scratchStart=show&theme=contrast',
    );
    expect(state.mode).toBe('scratch');
    expect(state.scratchStart).toBe('show');
    expect(state.theme).toBe('contrast');
    expect(wizardHash(state)).toContain('mode=scratch');
    expect(wizardHash(state)).toContain('scratchStart=show');
  });

  it('round-trips every remaining mode through the hash', () => {
    for (const input of [
      DEFAULT_STATE,
      {
        ...DEFAULT_STATE,
        mode: 'ascendancy' as const,
        ascendancyId: 'deadeye',
        familyId: 'bow' as const,
      },
      {
        ...DEFAULT_STATE,
        mode: 'build' as const,
        buildId: BUILDS[0]!.id,
        ascendancyId: 'deadeye',
        familyId: 'bow' as const,
      },
    ]) {
      const state = coerceWizardState(input);
      expect(parseWizardHash(`#${wizardHash(state)}`)).toEqual(state);
    }
  });
});

describe('retired meta presets', () => {
  it.each([
    '#mode=meta&league=covens&family=bow&skill=lightning-arrow&ascendancy=deadeye',
    '#league=covens&family=bow&skill=lightning-arrow&ascendancy=deadeye',
    '#archetype=necro-minions',
    '#skill=lightning-arrow',
  ])('opens an empty filter instead of substituting a preset: %s', (hash) => {
    expect(isRetiredPresetHash(hash)).toBe(true);
    const state = parseWizardHash(hash);
    expect(state.mode).toBe('start');
    expect(state).toMatchObject({ name: '', phase: 'leveling' });
  });

  it.each([
    '#mode=family&family=bow',
    '#mode=ascendancy&ascendancy=deadeye',
    '#mode=build&build=penance-brand-elementalist',
    '#mode=scratch&scratchStart=show',
    '#mode=start',
    '#build=penance-brand-elementalist',
  ])('leaves supported filters alone: %s', (hash) => {
    expect(isRetiredPresetHash(hash)).toBe(false);
    expect(parseWizardHash(hash).mode).not.toBe('meta');
  });

  it('coerces a retired meta state to the empty filter', () => {
    const state = coerceWizardState({
      mode: 'meta',
      leagueId: 'covens',
      familyId: 'bow',
      skillId: 'toxic-rain',
      ascendancyId: 'pathfinder',
      phase: 'endgame',
      strictness: 'strict',
    } as unknown as Partial<WizardState>);
    expect(state).toEqual({ ...DEFAULT_STATE, phase: 'endgame', strictness: 'strict' });
  });

  it('detects a retired stored state', () => {
    expect(isRetiredPresetState({ mode: 'meta', skillId: 'toxic-rain' })).toBe(true);
    expect(isRetiredPresetState({ mode: 'family', familyId: 'bow' })).toBe(false);
    expect(isRetiredPresetState(null)).toBe(false);
  });
});

describe('empty start state', () => {
  it('opens an empty hash with nothing selected', () => {
    expect(parseWizardHash('').mode).toBe('start');
    expect(parseWizardHash('#').mode).toBe('start');
    expect(parseWizardHash('#mode=start').mode).toBe('start');
    expect(parseWizardHash('#mode=start')).toEqual(DEFAULT_STATE);
  });

  it('round-trips the empty state through the hash', () => {
    expect(wizardHash(DEFAULT_STATE)).toBe('mode=start');
    expect(parseWizardHash(`#${wizardHash(DEFAULT_STATE)}`)).toEqual(
      DEFAULT_STATE,
    );
  });

  it('coerces a missing or unknown mode to the empty state', () => {
    expect(coerceWizardState({}).mode).toBe('start');
    expect(coerceWizardState({ name: 'X' }).name).toBe('X');
  });

  it('keeps a family hash out of the empty state', () => {
    expect(parseWizardHash('#family=bow').mode).toBe('family');
  });

  it('uses a stand-in rule key for the empty state', () => {
    expect(ruleKey(DEFAULT_STATE)).toBe('start');
    expect(ruleKey(parseWizardHash('#mode=family&family=bow'))).toBe(
      'family:bow',
    );
  });
});

describe('coerceWizardState', () => {
  it('normalizes an imported full build', () => {
    const state = coerceWizardState({
      mode: 'build',
      buildId: 'penance-brand-elementalist',
      phase: 'endgame',
      strictness: 'strict',
      theme: 'contrast',
    });
    expect(state).toMatchObject({
      mode: 'build',
      buildId: 'penance-brand-elementalist',
      phase: 'endgame',
      strictness: 'strict',
      theme: 'contrast',
    });
    expect(Object.values(state.sections).every(Boolean)).toBe(true);
  });

  it('trims the imported build name', () => {
    const state = coerceWizardState({ name: '  My Vortex  ' });
    expect(state.name).toBe('My Vortex');
  });

  it.each([
    { value: null },
    { value: true },
    { value: 7 },
    { value: ['standard'] },
    { value: { toString: null, valueOf: null } },
    { value: 'constructor' },
    { value: '__proto__' },
    { value: 'toString' },
  ])('safely defaults malformed adjacent state fields: $value', ({ value }) => {
    const state = {
      name: value,
      phase: value,
      familyId: value,
      ascendancyId: value,
      buildId: value,
      scratchStart: value,
      sections: value,
    };
    const name = typeof value === 'string' ? value : undefined;
    for (const mode of [
      'family',
      'ascendancy',
      'build',
      'scratch',
      'meta',
      value,
    ]) {
      const raw: unknown = { ...state, mode };
      const coerced = coerceWizardState(raw as Partial<WizardState>);
      const defaults = coerceWizardState({ mode, name } as Partial<WizardState>);
      expect(coerced).toEqual(defaults);
      expect(ruleKey(parseWizardHash(`#${wizardHash(coerced)}`))).toBe(
        ruleKey(defaults),
      );
    }
  });
});
