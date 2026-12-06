import { describe, expect, it } from 'vitest';
import {
  POE2_LOCAL_BUILD_FOCUS,
  POE2_LOCAL_BUILDS,
  compileLocalPoe2Filter,
} from './localCandidate.ts';
import { themeColors } from '../../core/filter/themes.ts';
import { parsePoe2FilterMetadata } from './filterMetadata.ts';
import { POE2_LOCAL_CATALOGUE_IDS } from './localCatalogue.ts';
import { encodePoe2CandidateHash } from './candidateState.ts';
import oracleGuide from '../../builds-poe2/grim-pillars-spell-totem-oracle.json';

const state = { mode: 'from-scratch', phase: 'campaign', strictness: 'soft' } as const;

const CAMPAIGN_STAGES =
  '# Campaign stages: quest items and uncut gems always shown - gear gates rise with strictness';

/** The leading comment block, before the first blank line. */
function headerLines(text: string): string[] {
  return text.split('\n\n')[0]!.split('\n');
}

describe('local PoE 2 filter candidate', () => {
  it('keeps the build profile tied to the authored Oracle guide', () => {
    expect(POE2_LOCAL_BUILDS).toHaveLength(1);
    expect(POE2_LOCAL_BUILDS[0].id).toBe(oracleGuide.id);
    expect(POE2_LOCAL_BUILDS[0].name).toBe(oracleGuide.name);
    expect(POE2_LOCAL_BUILD_FOCUS.id).toBe(oracleGuide.id);
    expect(POE2_LOCAL_BUILD_FOCUS.classesByPhase.campaign).toEqual(
      expect.arrayContaining(['Wands', 'Sceptres', 'Foci']),
    );
  });

  it('compiles the authored build selection', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: POE2_LOCAL_BUILDS[0].id,
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.artifact.fileName).toContain('grim-pillars-spell-totem-oracle');
  });

  it('exports the build, phase and campaign note lines for a build selection', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: POE2_LOCAL_BUILDS[0].id,
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    const header = headerLines(compiled.artifact.text);
    expect(header).toEqual(expect.arrayContaining([
      '# Build-specific loot filter - local candidate',
      '# Build: Grim Pillars Spell Totem Oracle - Druid / Oracle',
      '# Phase: Campaign - Soft',
      CAMPAIGN_STAGES,
      '# Generated at https://exilefoundry.app/',
      '# Not affiliated with or endorsed by Grinding Gear Games.',
    ]));
    // Metadata stays last so a restore reads the same single comment.
    expect(header.at(-1)).toMatch(/^# EF Candidate: [A-Za-z0-9_-]+$/);
    expect(header.length).toBeLessThanOrEqual(16);
  });

  it('exports a selection title and phase for non-build modes', () => {
    const compiled = compileLocalPoe2Filter({
      state: { ...state, phase: 'maps', strictness: 'strict' },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    const header = headerLines(compiled.artifact.text);
    expect(header).toEqual(expect.arrayContaining([
      '# Build: From Scratch - Custom filter',
      '# Phase: Maps - Strict',
    ]));
    // The campaign note only describes the campaign preset.
    expect(header).not.toContain(CAMPAIGN_STAGES);
    expect(header.length).toBeLessThanOrEqual(16);
  });

  it('creates an owned filter and previews the same rules using supplied item fields', () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Show', BaseType: 'Gold' }],
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics));
    expect(compiled.artifact.fileName).toBe('exilefoundry2-from-scratch-campaign-soft.filter');
    expect(compiled.artifact.text).toContain('# Game: poe2\n# Build-specific loot filter - local candidate\n');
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
      style: {
        textColor: themeColors('rarity', 'fallback').textColor,
        borderColor: themeColors('rarity', 'fallback').borderColor,
        backgroundColor: themeColors('rarity', 'fallback').backgroundColor,
      },
    });
    expect(compiled.evaluate({ className: 'Waystones' })).toMatchObject({ status: 'matched', action: 'Show' });
  });

  it('exposes read-only preset order separately from user rules', () => {
    const compiled = compileLocalPoe2Filter({ state, rules: [] });
    expect(compiled.ok, JSON.stringify(compiled)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.rules).toEqual(compiled.presetRules);
    expect(compiled.presetRules?.at(-1)?.conditions).toEqual([]);
  });

  it('compiles and previews only the exact offline Hide Waystones variant', () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Hide', Class: 'Waystones' }],
    });
    expect(compiled.ok, JSON.stringify(compiled)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.artifact.text).toContain('Hide');
    expect(compiled.evaluate({ className: 'Waystones', waystoneTier: 1 })).toMatchObject({
      status: 'matched',
      index: 0,
      action: 'Hide',
    });
    expect(compiled.evaluate({ className: 'Stackable Currency', baseType: 'Divine Orb' }))
      .toMatchObject({ status: 'matched', action: 'Show' });
    expect(POE2_LOCAL_CATALOGUE_IDS).toBeDefined();
    const restored = parsePoe2FilterMetadata(
      compiled.artifact.text,
      POE2_LOCAL_CATALOGUE_IDS!,
    );
    expect(restored).toEqual({
      state,
      rules: [{ action: 'Hide', Class: 'Waystones' }],
    });
    expect(compiled.artifact.text).toContain(
      `# Selection: ${encodePoe2CandidateHash(state).slice(1)}`,
    );
  });

  it('sanitizes an edited filename while preserving PoE 2 artifact ownership', () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [],
      fileName: 'My Favorite Filter',
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.artifact.fileName).toBe(
      'exilefoundry2-my-favorite-filter.filter',
    );
    expect(compiled.artifact.text).toContain('# Game: poe2');
  });

  it('updates preset colors per theme while retaining explicit My rule appearance', () => {
    const outputs = new Set<string>();
    for (const theme of ['rarity', 'contrast', 'muted', 'catppuccin', 'dracula', 'nord', 'solarized-dark', 'tokyo-night'] as const) {
      const compiled = compileLocalPoe2Filter({
        state: { ...state, theme },
        rules: [{ action: 'Show', BaseType: 'Gold', appearance: 'green-background' }],
      });
      expect(compiled.ok, theme).toBe(true);
      if (!compiled.ok) continue;
      outputs.add(compiled.artifact.text);
      expect(compiled.artifact.text).toContain('SetBackgroundColor 0 75 30 255');
      expect(compiled.artifact.text).toContain('# Game: poe2');
    }
    expect(outputs.size).toBe(8);
  });

  it('refuses an entire filter when an imported rule is unsupported', () => {
    expect(compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Show', BaseType: 'Synthetic orb' }],
    }).ok).toBe(false);
  });
});
