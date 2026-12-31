import { describe, expect, it } from 'vitest';
import {
  POE2_LOCAL_BUILDS,
  compileLocalPoe2Filter,
} from './local-candidate.ts';
import { themeColors } from '../../core/filter/themes.ts';
import { parsePoe2FilterMetadata } from './filter-metadata.ts';
import { POE2_LOCAL_CATALOGUE_IDS } from './local-catalogue.ts';
import { encodePoe2CandidateHash } from './candidate-state.ts';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { poe2CanonicalCheckpoint } from '../../core/poe2/guide-checkpoints.ts';
import { poe2BaseItem } from '../../core/data/poe2-items.ts';
import { parsePoe2ClipboardText } from '../../core/demo/poe2/parse-clipboard.ts';
import pathfinderGuide from '../../builds-poe2/poisonburst-arrow-pathfinder.json';

const state = { mode: 'from-scratch', phase: 'campaign', strictness: 'soft' } as const;
const pathfinderBuild = POE2_LOCAL_BUILDS.find(({ id }) => id === pathfinderGuide.id)!;

function classValues(
  rules: readonly {
    action: string;
    conditions: readonly { condition: string; value: string | number }[];
  }[],
  action?: 'Show' | 'Hide',
) {
  return rules
    .filter((rule) => action === undefined || rule.action === action)
    .flatMap((rule) =>
      rule.conditions
        .filter(({ condition }) => condition === 'Class')
        .map(({ value }) => String(value)),
    );
}

const CAMPAIGN_STAGES =
  '# Campaign stages: quest items and uncut gems always shown - gear gates rise with strictness';

/** The leading comment block, before the first blank line. */
function headerLines(text: string): string[] {
  return text.split('\n\n')[0]!.split('\n');
}

describe('local PoE 2 filter candidate', () => {
  it('exposes every authored guide as a filter build profile', () => {
    expect(POE2_LOCAL_BUILDS.map(({ id }) => id).sort()).toEqual(
      POE2_GUIDES.map(({ id }) => id).sort(),
    );
  });

  it('derives the gear focus of each build from its authored Inventory', () => {
    expect(pathfinderBuild.name).toBe(pathfinderGuide.name);

    const bow = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: pathfinderGuide.id,
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(bow.ok, bow.ok ? '' : JSON.stringify(bow.diagnostics)).toBe(true);
    if (!bow.ok) return;
    expect(bow.evaluate({
      className: 'Bows', baseType: 'Crude Bow', rarity: 'Magic',
      itemLevel: 5, areaLevel: 5,
    })).toMatchObject({ status: 'matched', action: 'Show' });
    expect(bow.evaluate({
      className: 'Quivers', baseType: 'Broadhead Quiver', rarity: 'Magic',
      itemLevel: 5, areaLevel: 5,
    })).toMatchObject({ status: 'matched', action: 'Show' });
    // Inventory selects bows, not every bow-family class or base.
    expect(bow.evaluate({
      className: 'Crossbows', baseType: 'Makeshift Crossbow', rarity: 'Magic',
      itemLevel: 5, areaLevel: 5,
    })).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(bow.evaluate({
      className: 'Bows', baseType: 'Artillery Bow', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(classValues(bow.rules ?? [], 'Hide')).toEqual(
      expect.arrayContaining(['Wands', 'Staves', 'Sceptres', 'Foci']),
    );

    const minion = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'minion-army-infernalist',
        phase: 'maps',
        strictness: 'strict',
      },
      rules: [],
    });
    expect(minion.ok, minion.ok ? '' : JSON.stringify(minion.diagnostics)).toBe(true);
    if (!minion.ok) return;
    expect(minion.evaluate({
      className: 'Sceptres', baseType: 'Omen Sceptre', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Show' });
    expect(minion.evaluate({
      className: 'Tower Shields', baseType: 'Stone Tower Shield', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Show' });
    expect(minion.evaluate({
      className: 'Crest Shields', baseType: 'Crest Shield', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(classValues(minion.rules ?? [], 'Hide')).toEqual(
      expect.arrayContaining(['Bows', 'Crossbows']),
    );
  });

  it('narrows the Charged Slash filter to the authored endgame swords', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'charged-slash-master-of-arms',
        phase: 'endgame',
        strictness: 'strict',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.evaluate({
      className: 'Two Hand Swords', baseType: 'Regalia Longsword', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Show' });
    expect(compiled.evaluate({
      className: 'One Hand Swords', baseType: 'Shortsword', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(compiled.evaluate({
      className: 'Two Hand Maces', baseType: 'Giant Maul', rarity: 'Rare',
      itemLevel: 90, areaLevel: 90,
    })).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(classValues(compiled.rules ?? [], 'Hide')).toEqual(
      expect.arrayContaining(['Two Hand Maces', 'Tower Shields']),
    );
  });

  it('keeps the Orb of Storms Stormweaver filter on staves', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'orb-of-storms-stormweaver',
        phase: 'maps',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(classValues(compiled.rules ?? [], 'Show')).toContain('Staves');
    expect(classValues(compiled.rules ?? [], 'Show')).not.toContain('Wands');
    expect(classValues(compiled.rules ?? [], 'Show')).not.toContain('Foci');
    expect(classValues(compiled.rules ?? [], 'Hide')).toEqual(
      expect.arrayContaining(['Wands', 'Foci']),
    );
  });

  it('derives each phase focus from its authored Inventory instead of family overrides', () => {
    const compile = (buildId: string, phase: 'campaign' | 'maps' | 'endgame') =>
      compileLocalPoe2Filter({
        state: { mode: 'build', buildId, phase, strictness: 'maps' === phase ? 'strict' : 'soft' },
        rules: [],
      });
    const ravenous = compile('ravenous-swarm-infernalist', 'maps');
    expect(ravenous.ok).toBe(true);
    if (ravenous.ok) {
      expect(ravenous.evaluate({
        className: 'Sceptres', baseType: 'Hallowed Sceptre', rarity: 'Rare',
        itemLevel: 90, areaLevel: 90,
      })).toMatchObject({ status: 'matched', action: 'Show' });
      expect(ravenous.evaluate({
        className: 'Tower Shields', baseType: 'Crucible Tower Shield', rarity: 'Rare',
        itemLevel: 90, areaLevel: 90,
      })).toMatchObject({ status: 'matched', action: 'Show' });
      expect(ravenous.evaluate({
        className: 'Crest Shields', baseType: 'Crest Shield', rarity: 'Rare',
        itemLevel: 90, areaLevel: 90,
      })).toMatchObject({ status: 'matched', action: 'Hide' });
      expect(classValues(ravenous.rules ?? [], 'Show')).not.toContain('Wands');
    }
    const herald = compile('herald-of-chayula-acolyte-of-chayula', 'maps');
    expect(herald.ok).toBe(true);
    if (herald.ok) {
      expect(classValues(herald.rules ?? [], 'Show')).toEqual(
        expect.arrayContaining(['Daggers']),
      );
      expect(classValues(herald.rules ?? [], 'Show')).not.toContain('Spears');
      expect(herald.evaluate({
        className: 'Daggers', baseType: 'Phantom Kris', rarity: 'Rare',
        itemLevel: 90, areaLevel: 90,
      })).toMatchObject({ status: 'matched', action: 'Show' });
    }
    const assassinCampaign = compile('assassin-shroud', 'campaign');
    const assassinMaps = compile('assassin-shroud', 'maps');
    expect(assassinCampaign.ok).toBe(true);
    expect(assassinMaps.ok).toBe(true);
    if (assassinCampaign.ok && assassinMaps.ok) {
      expect(classValues(assassinCampaign.rules ?? [], 'Show')).toEqual(
        expect.arrayContaining(['Daggers', 'Traps']),
      );
      expect(classValues(assassinMaps.rules ?? [], 'Show')).toContain('Daggers');
      expect(classValues(assassinMaps.rules ?? [], 'Show')).not.toContain('Traps');
      expect(
        assassinMaps.evaluate({
          className: 'Helmets', baseType: 'Chain Tiara', rarity: 'Rare',
          itemLevel: 80, areaLevel: 80,
        }),
      ).toMatchObject({ action: 'Show' });
      expect(
        assassinMaps.evaluate({
          className: 'Body Armours', baseType: 'Anchorite Garb', rarity: 'Rare',
          itemLevel: 80, areaLevel: 80,
        }),
      ).toMatchObject({ action: 'Show' });
      expect(
        assassinMaps.evaluate({
          className: 'Traps', baseType: 'Basket Trap', rarity: 'Rare',
          itemLevel: 80, areaLevel: 80,
        }),
      ).toMatchObject({ action: 'Hide' });
      expect(
        assassinCampaign.evaluate({
          className: 'Traps', baseType: 'Basket Trap', rarity: 'Rare',
          itemLevel: 20, areaLevel: 20,
        }),
      ).toMatchObject({ action: 'Show' });
    }
  });

  it('shows only authored bases and hides off-focus weapons in the bow build filter', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: pathfinderBuild.id,
        phase: 'endgame',
        strictness: 'strict',
      },
      rules: [],
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;
    expect(
      compiled.evaluate({
        className: 'Wands', baseType: 'Runic Fork', rarity: 'Magic',
        itemLevel: 77, areaLevel: 77,
      }),
    ).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(
      compiled.evaluate({
        className: 'Staves', baseType: 'Voltaic Staff', rarity: 'Rare',
        itemLevel: 86, areaLevel: 86,
      }),
    ).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(
      compiled.evaluate({
        className: 'Two Hand Maces', baseType: 'Giant Maul', rarity: 'Rare',
        itemLevel: 86, areaLevel: 86,
      }),
    ).toMatchObject({ status: 'matched', action: 'Hide' });
    expect(
      compiled.evaluate({
        className: 'Bows', baseType: 'Warmonger Bow', rarity: 'Magic',
        itemLevel: 90, areaLevel: 90,
      }),
    ).toMatchObject({ status: 'matched', action: 'Show' });
    expect(
      compiled.evaluate({
        className: 'Bows', baseType: 'Crude Bow', rarity: 'Rare',
        itemLevel: 90, areaLevel: 90,
      }),
    ).toMatchObject({ status: 'matched', action: 'Hide' });
  });

  it('compiles every authored build selection', () => {
    for (const build of POE2_LOCAL_BUILDS) {
      const compiled = compileLocalPoe2Filter({
        state: {
          mode: 'build',
          buildId: build.id,
          phase: 'maps',
          strictness: 'strict',
        },
        rules: [],
      });
      expect(compiled.ok, `${build.id}: ${compiled.ok ? '' : JSON.stringify(compiled.diagnostics)}`)
        .toBe(true);
    }
  });

  it('shows every authored Inventory base in every build phase', () => {
    const phaseRoots = {
      campaign: 'leveling',
      maps: 'maps',
      endgame: 'endgame',
    } as const;
    const title = (value: string) =>
      `${value[0]?.toUpperCase() ?? ''}${value.slice(1).toLowerCase()}`;
    for (const guide of POE2_GUIDES) {
      for (const [phase, root] of Object.entries(phaseRoots) as [
        keyof typeof phaseRoots,
        (typeof phaseRoots)[keyof typeof phaseRoots],
      ][]) {
        const compiled = compileLocalPoe2Filter({
          state: { mode: 'build', buildId: guide.id, phase, strictness: 'soft' },
          rules: [],
        });
        expect(compiled.ok, `${guide.id}/${phase}`).toBe(true);
        if (!compiled.ok) continue;
        for (const step of guide.steps[root]?.sub ?? []) {
          const snapshot = poe2CanonicalCheckpoint(guide, step.id);
          for (const item of snapshot.gear) {
            const rarity = title(item.rarity ?? 'RARE');
            if (rarity === 'Unique') {
              expect(compiled.evaluate({
                baseType: item.base,
                rarity: 'Unique',
                itemLevel: 90,
                areaLevel: 90,
              }).status, `${guide.id}/${step.id}/${item.base}`).toBe('matched');
              continue;
            }
            const baseType = item.base.replace(/^(Rare|Magic|Normal)\s+/i, '');
            const fact = poe2BaseItem(baseType);
            if (!fact) continue;
            expect(compiled.evaluate({
              className: fact.itemClass ?? '',
              baseType,
              rarity,
              itemLevel: 90,
              areaLevel: 90,
            }), `${guide.id}/${phase}/${step.id}/${item.base}`).toMatchObject({
              status: 'matched',
              action: 'Show',
            });
          }
        }
      }
    }
  }, 60_000);

  it('uses placeholder class fallback for unresolved Inventory bases', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'djinn-minion-disciple-of-varashta',
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.evaluate({
      className: 'Helmets',
      rarity: 'Magic',
      itemLevel: 3,
      areaLevel: 3,
      baseArmour: 0,
      baseEvasion: 0,
      baseEnergyShield: 20,
    })).toMatchObject({ status: 'matched', action: 'Show' });
  });

  it('compiles the authored build selection', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: pathfinderBuild.id,
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.artifact.fileName).toContain('poisonburst-arrow-pathfinder');
  });

  it('exports the build, phase and campaign note lines for a build selection', () => {
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: pathfinderBuild.id,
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
      '# Build: Poisonburst Arrow Pathfinder - Ranger / Pathfinder',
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

  it('shows the reported Rattling Sceptre in the Spirit Walker maps filter', () => {
    const [parsed] = parsePoe2ClipboardText(`Item Class: Sceptres
Rarity: Rare
Rattling Sceptre
--------
Spirit: 100
--------
Item Level: 68
--------
Grants Skill: Level 15 Skeletal Warrior Minion
--------
Unidentified`);
    expect(parsed?.usable).toBe(true);
    if (!parsed) return;
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'minion-army-spirit-walker',
        phase: 'maps',
        strictness: 'soft',
      },
      rules: [],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.evaluate(parsed.item)).toMatchObject({
      status: 'matched',
      action: 'Show',
    });
    for (const baseType of ['Omen Sceptre', 'Shrine Sceptre']) {
      expect(compiled.evaluate({
        className: 'Sceptres', baseType, rarity: 'Rare',
        itemLevel: 68, areaLevel: 68,
      })).toMatchObject({ status: 'matched', action: 'Show' });
    }
  });

  it('shows a parsed unidentified ES glove through an ES My rule in maps', () => {
    const [parsed] = parsePoe2ClipboardText(`Item Class: Gloves
Rarity: Rare
Adorned Gloves
--------
Energy Shield: 43
--------
Requires: 76 Intelligence
--------
Item Level: 67
--------
Unidentified`);
    expect(parsed?.usable).toBe(true);
    if (!parsed) return;
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'build',
        buildId: 'minion-army-spirit-walker',
        phase: 'maps',
        strictness: 'soft',
      },
      rules: [{
        action: 'Show',
        Class: 'Gloves',
        defence: 'int_armour',
        rarity: 'Rare',
        comment: 'ES Gloves Rare',
      }],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.evaluate(parsed.item)).toMatchObject({
      status: 'matched',
      action: 'Show',
    });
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
    // The from-scratch matrix has one Hide: the Gold-only stack fallback.
    expect(compiled.presetRules?.filter((rule) => rule.action === 'Hide')).toEqual([
      {
        action: 'Hide',
        conditions: [{ condition: 'BaseType', operator: '==', value: 'Gold' }],
        styles: [],
      },
    ]);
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
        textColor: themeColors('rarity', 'gold').textColor,
        borderColor: themeColors('rarity', 'gold').borderColor,
        backgroundColor: themeColors('rarity', 'gold').backgroundColor,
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

  it('hides low-stack Gold with a StackSize max condition', () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{
        action: 'Hide',
        BaseType: 'Gold',
        stackSize: { max: 999 },
        comment: 'Hide small Gold',
      }],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.rules?.[0]).toMatchObject({
      action: 'Hide',
      conditions: [
        { condition: 'BaseType', operator: '==', value: 'Gold' },
        { condition: 'StackSize', operator: '<=', value: 999 },
      ],
    });
    expect(compiled.artifact.text).toContain(
      'Hide\n    BaseType == "Gold"\n    StackSize <= 999',
    );
    expect(compiled.evaluate({ className: 'Stackable Currency', baseType: 'Gold', stackSize: 999 }))
      .toMatchObject({ status: 'matched', index: 0, action: 'Hide' });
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

  it('emits arbitrary custom rule styles and returns them in evaluation', () => {
    const style = {
      textColor: [255, 255, 119, 255] as [number, number, number, number],
      borderColor: [255, 255, 119, 255] as [number, number, number, number],
      backgroundColor: [0, 0, 0, 255] as [number, number, number, number],
      fontSize: 44,
    };
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{
        action: 'Show',
        BaseType: 'Gold',
        style,
      }],
    });
    expect(compiled.ok, compiled.ok ? '' : JSON.stringify(compiled.diagnostics)).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.artifact.text).toContain('SetFontSize 44');
    expect(compiled.artifact.text).toContain('SetBorderColor 255 255 119 255');
    expect(compiled.evaluate({
      className: 'Stackable Currency',
      baseType: 'Gold',
      stackSize: 1,
      areaLevel: 1,
    })).toMatchObject({
      status: 'matched',
      action: 'Show',
      style: {
        textColor: style.textColor,
        borderColor: style.borderColor,
        backgroundColor: style.backgroundColor,
        fontSize: 44,
      },
    });
  });

  it('refuses an entire filter when an imported rule is unsupported', () => {
    expect(compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Show', BaseType: 'Synthetic orb' }],
    }).ok).toBe(false);
  });
});
