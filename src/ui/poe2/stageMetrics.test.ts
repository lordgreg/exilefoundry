import { describe, expect, it } from 'vitest';
import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import { measuredPoe2Stages, poe2StageLabel, poe2StepLabel } from './stageMetrics.ts';

function build(overrides: Partial<Poe2BuildArtifact> = {}): Poe2BuildArtifact {
  return {
    schemaVersion: 1,
    game: 'poe2',
    gameVersion: '0.5.0',
    lifecycle: 'draft',
    id: 'fixture',
    name: 'Fixture',
    class: 'Sorceress',
    ascendancy: null,
    spirit: { enabled: false },
    charms: [],
    weaponSets: [],
    requirements: { attributes: [], resources: [] },
    skills: [],
    equipment: [],
    progression: [
      {
        id: 'campaign-level-42',
        order: 2,
        kind: 'campaign',
        trigger: 'Level 42 modeled checkpoint',
        description: 'Campaign.',
        pobCode: 'campaign-code',
      },
      {
        id: 'endgame-level-90',
        order: 1,
        kind: 'endgame',
        trigger: 'Level 90 modeled checkpoint',
        description: 'Endgame.',
        pobCode: 'endgame-code',
      },
    ],
    evidence: {
      gameVersion: '0.5.0',
      pobVersion: 'v0.23.1',
      pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
      patchHash: 'a'.repeat(64),
      seedSha256: 'b'.repeat(64),
      status: 'draft',
      checkpoints: [
        {
          id: 'campaign-level-42',
          passed: false,
          measurements: { hitDps: 120 },
          allocatedNodeIds: [],
          codeSha256: 'c'.repeat(64),
          pobCode: 'campaign-code',
        },
        {
          id: 'endgame-level-90',
          passed: false,
          measurements: { hitDps: 2500 },
          allocatedNodeIds: [],
          codeSha256: 'd'.repeat(64),
          pobCode: 'endgame-code',
        },
      ],
    },
    ...overrides,
  } as Poe2BuildArtifact;
}

describe('PoE 2 measured stage DPS', () => {
  it('uses the exact modeled character level before the milestone label', () => {
    const artifact = build({
      presentation: { steps: { 'campaign-level-42': { label: 'Spark gem-level breakpoint · level 10' } } },
    } as Partial<Poe2BuildArtifact>);
    const step = {
      id: 'campaign-level-42',
      trigger: 'Character level 42 modeled checkpoint',
      state: { fields: { characterLevel: 42, mainSkill: 'Spark' } },
    };
    expect(poe2StepLabel(artifact, step)).toBe('Lv 42 — Spark');
  });

  it('cleans level-range wording and names the level-100 optimization milestone', () => {
    const artifact = build({
      presentation: { steps: {
        'campaign-level-42': { label: 'Start · through level 9' },
        'endgame-level-90': { label: 'Level 100 optimization' },
      } },
    } as Partial<Poe2BuildArtifact>);
    expect(poe2StepLabel(artifact, {
      id: 'campaign-level-42',
      trigger: 'Character level 9',
      state: { fields: { characterLevel: 9 } },
    })).toBe('Lv 9 — Start');
    expect(poe2StepLabel(artifact, {
      id: 'endgame-level-90',
      trigger: 'Character level 100',
      state: { fields: { characterLevel: 100 } },
    })).toBe('Lv 100 — Min-max');
  });

  it('formats the authored checkpoint trigger as a PoE 1-style stage label', () => {
    expect(poe2StageLabel('Level 42 modeled checkpoint')).toBe('Lv 42');
    expect(poe2StageLabel('Act 3 — Ogham')).toBe('Act 3 — Ogham');
  });

  it('returns every code-matched measured stage in authored order', () => {
    expect(measuredPoe2Stages(build())).toEqual([
      { id: 'endgame-level-90', label: 'Lv 90', dps: 2500 },
      { id: 'campaign-level-42', label: 'Lv 42', dps: 120 },
    ]);
  });

  it('omits a stage whose authored code differs from the measured code', () => {
    const artifact = build();
    const progression = artifact.progression.map((step) =>
      step.id === 'endgame-level-90' ? { ...step, pobCode: 'different-code' } : step);
    expect(measuredPoe2Stages({ ...artifact, progression })).toEqual([
      { id: 'campaign-level-42', label: 'Lv 42', dps: 120 },
    ]);
  });

  it('never invents a DPS value when the checkpoint did not measure one', () => {
    const artifact = build();
    const checkpoints = artifact.evidence.checkpoints.map((checkpoint) =>
      checkpoint.id === 'campaign-level-42'
        ? { ...checkpoint, measurements: {} }
        : checkpoint);
    expect(measuredPoe2Stages({
      ...artifact,
      evidence: { ...artifact.evidence, checkpoints },
    }).map((stage) => stage.id)).toEqual(['endgame-level-90']);
  });
});
