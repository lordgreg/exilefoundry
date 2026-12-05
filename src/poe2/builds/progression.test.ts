import { describe, expect, it } from 'vitest';
import { validatePoe2Progression } from './progression.ts';
import type { Poe2BuildSeed } from './types.ts';
import type { ProgressionAdapter, ScopeObligationRegistry } from '../../core/builds/progression.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { POE2_SCOPE_OBLIGATIONS } from './scope-obligations.ts';
import { createPoe2ProgressionAdapter } from './progression-provider.ts';

const legacyDraft = {
  schemaVersion: 1,
  game: 'poe2',
  gameVersion: '0.5.0',
  lifecycle: 'draft',
  id: 'legacy-draft',
  name: 'Legacy draft',
  class: 'Sorceress',
  ascendancy: 'Chronomancer',
  spirit: { enabled: false },
  charms: [],
  weaponSets: [{ set: 1, mainHand: null, offHand: null }],
  skills: [],
  equipment: [],
  requirements: { attributes: [], resources: [] },
  progression: [{ id: 'campaign', order: 1, kind: 'campaign', trigger: 'level', description: 'Draft' }],
} as Poe2BuildSeed;

const singleRegistry: ScopeObligationRegistry = {
  version: 1,
  game: 'poe2',
  dataVersion: '0.5.0',
  scopes: {
    'single-state': [{
      key: 'snapshot',
      phase: 'snapshot',
      required: true,
      source: 'reviewed registry',
      applicability: 'always',
    }],
  },
};

const specialist: ProgressionAdapter = {
  bindCheckpoint: (checkpoint, context) => ({
    buildId: context.buildId,
    checkpointId: checkpoint.id,
    game: 'poe2',
    dataVersion: '0.5.0',
    source: 'test checkpoint binder',
    phase: checkpoint.phase,
    phaseEvidence: {
      status: 'supported',
      source: 'test phase specialist',
      reference: `phase:${checkpoint.id}`,
      gameVersion: '0.5.0',
      buildId: context.buildId,
      checkpointId: checkpoint.id,
      game: context.game,
      dataVersion: context.dataVersion,
      scope: context.scope,
    },
    state: checkpoint.state,
    references: { tree: `tree:${checkpoint.id}`, loadout: `loadout:${checkpoint.id}` },
  }),
  verifyScopeObligation: (checkpoint, obligation, context) => ({
    status: checkpoint.phase === obligation.phase ? 'supported' : 'unsupported',
    source: 'reviewed PoE 2 capability',
    reference: `obligation:${obligation.key}`,
    gameVersion: '0.5.0',
    buildId: context.buildId,
    checkpointId: checkpoint.id,
    game: context.game,
    dataVersion: context.dataVersion,
    scope: context.scope,
    obligationKey: obligation.key,
  }),
  normalizeState: (state) => state,
  checkPrecondition: () => true,
  applyAction: () => undefined,
  checkPlayable: (state) => state.fields.playable === true,
  checkPostcondition: () => true,
};

const singleStateSeed = (): Poe2BuildSeed => ({
  ...legacyDraft,
  id: 'one-state-guide',
  scope: 'single-state',
  acquisitionMode: 'league-start',
  progression: [{
    id: 'snapshot',
    order: 1,
    kind: 'endgame',
    trigger: 'level 90',
    description: 'One verified state',
    phase: 'snapshot',
    state: { fields: { playable: true, skill: 'Spark' } },
  }],
} as Poe2BuildSeed);

describe('PoE 2 progression adapter', () => {
  it('validates pinned structural evidence while preserving unknown availability as uncertainty', () => {
    const seed = JSON.parse(readFileSync(resolve('src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json'), 'utf8')) as Poe2BuildSeed;
    const report = JSON.parse(readFileSync(resolve('src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json'), 'utf8'));
    const result = validatePoe2Progression(seed, {
      registry: POE2_SCOPE_OBLIGATIONS,
      adapter: createPoe2ProgressionAdapter(seed, report, POE2_SCOPE_OBLIGATIONS),
    });
    expect(result.status).toBe('validated');
    expect(result.status === 'validated' && result.result.uncertainties.length).toBeGreaterThan(0);
    const unknownAvailability = result.status === 'validated'
      ? result.result.uncertainties.find(({ id }) => id.endsWith(':availability'))
      : undefined;
    expect(unknownAvailability).toMatchObject({
      actionId: expect.any(String),
      source: expect.stringContaining('docs/poe2/guides/spark-sorceress-chronomancer-draft.md'),
      fallback: expect.stringContaining('actually'),
    });
    expect(result.status === 'validated' && result.result.evidence.length).toBeGreaterThan(0);
  });

  it('rejects a checkpoint report whose measured-code hash contradicts its PoB code', () => {
    const seed = JSON.parse(readFileSync(resolve('src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json'), 'utf8')) as Poe2BuildSeed;
    const report = JSON.parse(readFileSync(resolve('src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json'), 'utf8'));
    report.checkpoints[0].codeSha256 = '0'.repeat(64);
    const result = validatePoe2Progression(seed, {
      registry: POE2_SCOPE_OBLIGATIONS,
      adapter: createPoe2ProgressionAdapter(seed, report, POE2_SCOPE_OBLIGATIONS),
    });
    expect(result.status).toBe('invalid');
    expect(result.errors.join('\n')).toContain('binding evidence is missing, unsupported, or mismatched');
  });

  it('keeps legacy drafts explicitly unvalidated when they have no transitions', () => {
    expect(validatePoe2Progression(legacyDraft)).toMatchObject({
      status: 'legacy-draft-unvalidated',
      result: null,
    });
  });

  it('rejects production progression without authored transitions', () => {
    expect(validatePoe2Progression({ ...legacyDraft, lifecycle: 'production' })).toMatchObject({
      status: 'invalid',
      result: null,
    });
  });

  it('fails closed when PoE 2 specialist capabilities are not supplied', () => {
    const seed = {
      ...legacyDraft,
      scope: 'campaign-to-endgame',
      acquisitionMode: 'league-start',
      progression: [{
        ...legacyDraft.progression[0],
        phase: 'endgame',
        state: { fields: { playable: true } },
      }],
      transitions: [{
        id: 'route',
        from: 'campaign',
        to: 'campaign',
        required: true,
        actions: [{
          id: 'rebuild',
          changes: ['gear'],
          preconditions: [],
          postconditions: [],
          evidence: 'supported',
          availability: {
            classification: 'A',
            source: 'reviewed',
            gameVersion: '0.5.0',
            mode: 'league-start',
            claim: 'available',
            prerequisites: [],
          },
          atomicity: 'playable',
        }],
      }],
    } as unknown as Poe2BuildSeed;

    expect(validatePoe2Progression(seed)).toMatchObject({
      status: 'invalid',
      result: null,
      errors: ['PoE 2 progression capabilities are unavailable'],
    });
  });

  it('validates a legitimate single-state guide without actions or self-loops', () => {
    const seed = singleStateSeed();
    expect(validatePoe2Progression(seed, { registry: singleRegistry, adapter: specialist })).toMatchObject({
      status: 'validated',
      errors: [],
    });
  });

  it('rejects a single-state route, false phase claim, unsupported obligation and contradictory bound state', () => {
    const seed = singleStateSeed();
    const routeSeed = {
      ...seed,
      transitions: [{
        id: 'artificial-loop',
        from: 'snapshot',
        to: 'snapshot',
        required: true,
        actions: [],
      }],
    } as unknown as Poe2BuildSeed;
    expect(validatePoe2Progression(routeSeed, { registry: singleRegistry, adapter: specialist }).status).toBe('invalid');

    const mislabeled = {
      ...seed,
      progression: seed.progression.map((step) => ({ ...step, phase: 'unsupported-phase' })),
    } as Poe2BuildSeed;
    expect(validatePoe2Progression(mislabeled, { registry: singleRegistry, adapter: specialist }).errors.join('\n'))
      .toContain('missing scope obligation "snapshot"');

    const unsupported = {
      ...specialist,
      verifyScopeObligation: (checkpoint: Parameters<ProgressionAdapter['verifyScopeObligation']>[0],
        _obligation: Parameters<ProgressionAdapter['verifyScopeObligation']>[1],
        context: Parameters<ProgressionAdapter['verifyScopeObligation']>[2]) => ({
        status: 'unsupported' as const,
        source: 'reviewed PoE 2 capability',
        reference: 'unverified',
        gameVersion: '0.5.0',
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: context.game,
        dataVersion: context.dataVersion,
        scope: context.scope,
        obligationKey: _obligation.key,
      }),
    };
    const unsupportedResult = validatePoe2Progression(seed, { registry: singleRegistry, adapter: unsupported });
    expect(unsupportedResult.errors.join('\n')).toContain('unsupported or mismatched checkpoint evidence');
    expect(unsupportedResult).toMatchObject({ status: 'invalid', result: null });

    const falsePhase = {
      ...specialist,
      bindCheckpoint: (checkpoint: Parameters<ProgressionAdapter['bindCheckpoint']>[0],
        context: Parameters<ProgressionAdapter['bindCheckpoint']>[1]) => ({
        ...specialist.bindCheckpoint(checkpoint, context)!,
        phase: 'verified-phase-does-not-match-seed',
      }),
    };
    expect(validatePoe2Progression(seed, { registry: singleRegistry, adapter: falsePhase }).errors.join('\n'))
      .toContain('binding evidence is missing, unsupported, or mismatched');

    const contradictory = {
      ...specialist,
      bindCheckpoint: (checkpoint: Parameters<ProgressionAdapter['bindCheckpoint']>[0],
        context: Parameters<ProgressionAdapter['bindCheckpoint']>[1]) => ({
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: 'poe2',
        dataVersion: '0.5.0',
        source: 'test checkpoint binder',
        phase: checkpoint.phase,
        phaseEvidence: { status: 'supported' as const, source: 'test phase', reference: 'phase', gameVersion: '0.5.0',
          buildId: context.buildId, checkpointId: checkpoint.id, game: context.game,
          dataVersion: context.dataVersion, scope: context.scope },
        state: { fields: { playable: true, skill: 'Different skill' } },
        references: { tree: 'tree:actual', loadout: 'loadout:actual' },
      }),
    };
    expect(validatePoe2Progression(seed, { registry: singleRegistry, adapter: contradictory }).errors.join('\n'))
      .toContain('authored state contradicts its bound specialist state');
  });

  it('fails closed for malformed runtime seeds and thrown specialist capabilities', () => {
    expect(validatePoe2Progression(null)).toMatchObject({ status: 'invalid' });
    expect(validatePoe2Progression({ ...singleStateSeed(), progression: null })).toMatchObject({ status: 'invalid' });
    expect(validatePoe2Progression(singleStateSeed(), {
      registry: singleRegistry,
      adapter: { ...specialist, bindCheckpoint: () => { throw new Error('bad evidence'); } },
    })).toMatchObject({ status: 'invalid' });
    expect(validatePoe2Progression(singleStateSeed(), {
      registry: null as unknown as ScopeObligationRegistry,
      adapter: specialist,
    })).toMatchObject({ status: 'invalid' });
  });

  it('maps authored checkpoints and routes into the shared coverage validator', () => {
    const seed = {
      ...legacyDraft,
      scope: 'campaign-to-endgame',
      acquisitionMode: 'league-start',
      progression: [
        { id: 'start', order: 1, kind: 'campaign', trigger: 'start', description: 'Start', phase: 'campaign', state: { fields: { skill: 'A', playable: true } } },
        { id: 'handoff', order: 2, kind: 'campaign', trigger: 'handoff', description: 'Handoff', phase: 'handoff', state: { fields: { skill: 'B', playable: true } } },
        { id: 'end', order: 3, kind: 'endgame', trigger: 'end', description: 'End', phase: 'endgame', state: { fields: { skill: 'B', playable: true, weapon: 'rare' } } },
      ],
      transitions: [
        { id: 'first', from: 'start', to: 'handoff', required: true, actions: [{
          id: 'change-skill', changes: ['skill'], preconditions: ['ready'], postconditions: ['valid'], evidence: 'supported',
          availability: { classification: 'A', source: 'review', gameVersion: '0.5.0', mode: 'league-start', claim: 'available', prerequisites: [] },
          atomicity: 'playable',
        }] },
        { id: 'second', from: 'handoff', to: 'end', required: true, actions: [{
          id: 'upgrade-weapon', changes: ['weapon'], preconditions: ['ready'], postconditions: ['valid'], evidence: 'supported',
          availability: { classification: 'A', source: 'review', gameVersion: '0.5.0', mode: 'league-start', claim: 'available', prerequisites: [] },
          atomicity: 'playable',
        }] },
      ],
    } as Poe2BuildSeed;
    const registry = {
      version: 1 as const,
      game: 'poe2',
      dataVersion: '0.5.0',
      scopes: {
        'campaign-to-endgame': [
          { key: 'campaign', phase: 'campaign', required: true, source: 'test', applicability: 'always' as const },
          { key: 'handoff', phase: 'handoff', required: true, source: 'test', applicability: 'campaign-to-endgame' as const },
          { key: 'endgame', phase: 'endgame', required: true, source: 'test', applicability: 'endgame' as const },
        ],
      },
    };
    const adapter = {
      bindCheckpoint: (checkpoint: Parameters<ProgressionAdapter['bindCheckpoint']>[0],
        context: Parameters<ProgressionAdapter['bindCheckpoint']>[1]) => ({
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: 'poe2',
        dataVersion: '0.5.0',
        source: 'test checkpoint binder',
        phase: checkpoint.phase,
        phaseEvidence: { status: 'supported' as const, source: 'test phase', reference: 'phase', gameVersion: '0.5.0',
          buildId: context.buildId, checkpointId: checkpoint.id, game: context.game,
          dataVersion: context.dataVersion, scope: context.scope },
        state: checkpoint.state,
        references: {
          tree: `tree:${checkpoint.id}`,
          loadout: `loadout:${checkpoint.id}`,
          measurement: checkpoint.measurementRequired ? `measurement:${checkpoint.id}` : undefined,
        },
      }),
      verifyScopeObligation: (checkpoint: Parameters<ProgressionAdapter['verifyScopeObligation']>[0],
        obligation: Parameters<ProgressionAdapter['verifyScopeObligation']>[1],
        context: Parameters<ProgressionAdapter['verifyScopeObligation']>[2]) => ({
        status: checkpoint.phase === obligation.phase ? 'supported' as const : 'unsupported' as const,
        source: 'test specialist',
        reference: `scope:${obligation.key}`,
        gameVersion: '0.5.0',
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: context.game,
        dataVersion: context.dataVersion,
        scope: context.scope,
        obligationKey: obligation.key,
      }),
      normalizeState: (state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => state,
      checkPrecondition: () => true,
      checkPlayable: (state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => state.fields.playable === true,
      checkPostcondition: () => true,
      applyAction: (action: { id: string }, state: { fields: Readonly<Record<string, string | number | boolean | readonly string[]>> }) => ({
        state: { fields: { ...state.fields, ...(action.id === 'change-skill' ? { skill: 'B' } : { weapon: 'rare' }) } },
        atomicity: 'playable' as const,
      }),
    };

    const result = validatePoe2Progression(seed, { registry, adapter });
    expect(result).toMatchObject({
      status: 'validated',
      errors: [],
    });
    expect(result.status === 'validated' && result.result.evidence).toEqual(expect.arrayContaining([
      expect.objectContaining({ checkpointId: 'start', kind: 'tree', reference: 'tree:start' }),
      expect.objectContaining({ checkpointId: 'start', kind: 'loadout', reference: 'loadout:start' }),
      expect.objectContaining({ checkpointId: 'start', kind: 'scope-obligation', obligationKey: 'campaign' }),
    ]));
  });

  it('requires bound measurement evidence when a checkpoint has a PoB code', () => {
    const seed = {
      ...singleStateSeed(),
      progression: [{
        ...singleStateSeed().progression[0],
        pobCode: 'bound-code',
      }],
    } as Poe2BuildSeed;
    expect(validatePoe2Progression(seed, { registry: singleRegistry, adapter: specialist }).errors.join('\n'))
      .toContain('binding evidence is missing, unsupported, or mismatched');
  });
});
