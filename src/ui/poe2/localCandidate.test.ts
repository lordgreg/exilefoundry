import { describe, expect, it } from 'vitest';
import { compileLocalPoe2Filter } from './localCandidate.ts';

const state = { mode: 'from-scratch', phase: 'campaign', strictness: 'soft' } as const;

describe('local PoE 2 filter candidate', () => {
  it('creates an owned filter and previews the same rules using supplied item fields', () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Show', BaseType: 'Gold' }],
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics));
    expect(compiled.artifact.fileName).toBe('exilefoundry2-from-scratch-campaign-soft.filter');
    expect(compiled.artifact.text).toContain('# Game: poe2\n# Presets: ');
    expect(compiled.artifact.text).not.toContain('Hide');
    expect(compiled.presetRules?.at(-1)?.conditions).toEqual([]);
    expect(compiled.rules?.[0]?.conditions[0]).toMatchObject({
      condition: 'BaseType',
      value: 'Gold',
    });
    expect(compiled.rules?.length).toBeGreaterThan(compiled.presetRules?.length ?? 0);
    expect(compiled.evaluate({ baseType: 'Gold' })).toMatchObject({
      status: 'matched',
      index: 0,
      action: 'Show',
      style: { borderColor: [0, 240, 190, 255] },
    });
    expect(compiled.evaluate({ className: 'Waystones' }).status).toBe('incomplete');
  });

  it('exposes read-only preset order separately from user rules', () => {
    const compiled = compileLocalPoe2Filter({ state, rules: [] });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.rules).toEqual(compiled.presetRules);
    expect(compiled.presetRules?.at(-1)?.conditions).toEqual([]);
  });

  it('refuses an entire filter when an imported rule is unsupported', () => {
    expect(compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Show', BaseType: 'Synthetic orb' }],
    }).ok).toBe(false);
  });
});
