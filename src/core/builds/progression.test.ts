import { describe, expect, it } from 'vitest';
import { classifyAvailability, validateProgression, type ProgressionInput, type ProgressionState } from './progression.ts';

const registry: ProgressionInput['registry'] = {
  version: 1, game: 'example', dataVersion: 'patch-1',
  scopes: { 'campaign-to-endgame': [
    { key: 'start', phase: 'campaign', required: true, source: 'adapter:test', applicability: 'always' },
    { key: 'handoff', phase: 'handoff', required: true, source: 'adapter:test', applicability: 'campaign-to-endgame' },
    { key: 'end', phase: 'endgame', required: true, source: 'adapter:test', applicability: 'endgame' },
  ] },
};
const adapter: ProgressionInput['adapter'] = {
  bindCheckpoint: (checkpoint, context) => ({
    buildId: context.buildId,
    checkpointId: checkpoint.id,
    game: 'example',
    dataVersion: 'patch-1',
    source: 'test checkpoint binder',
    phase: checkpoint.phase,
    phaseEvidence: {
      status: 'supported',
      source: 'test phase specialist',
      reference: `phase:${checkpoint.id}`,
      gameVersion: 'patch-1',
      buildId: context.buildId,
      checkpointId: checkpoint.id,
      game: 'example',
      dataVersion: 'patch-1',
      scope: context.scope,
    },
    state: checkpoint.state,
    references: { tree: `tree:${checkpoint.id}`, loadout: `loadout:${checkpoint.id}` },
  }),
  verifyScopeObligation: (checkpoint, obligation, context) => ({
    status: checkpoint.phase === obligation.phase ? 'supported' : 'unsupported',
    source: 'test specialist',
    reference: `scope:${obligation.key}`,
    gameVersion: 'patch-1',
    buildId: context.buildId,
    checkpointId: checkpoint.id,
    game: context.game,
    dataVersion: context.dataVersion,
    scope: context.scope,
    obligationKey: obligation.key,
  }),
  normalizeState: (state) => state,
  checkPrecondition: (condition) => condition !== 'unknown' && condition !== 'false',
  checkPlayable: (state) => state.fields.playable === true,
  checkPostcondition: (condition) => condition !== 'unknown' && condition !== 'false',
  applyAction: (action, state) => {
    const fields = { ...state.fields };
    if (action.id === 'switch-skill') fields.skill = 'B';
    else if (action.id === 'finish-campaign') fields.campaignDone = true;
    else if (action.id === 'upgrade-weapon') fields.weapon = 'rare';
    else return undefined;
    return { state: { fields }, atomicity: 'playable' };
  },
};
const evidence = {
  classification: 'A' as const, source: 'reviewed source', gameVersion: 'patch-1',
  mode: 'league-start' as const, claim: 'available without trade', prerequisites: [],
};
function fixture(): ProgressionInput {
  const start = { id: 'opening', order: 1, phase: 'campaign', obligations: ['start'], state: { fields: { skill: 'A', playable: true } } };
  const middle = { id: 'handoff-state', order: 2, phase: 'handoff', obligations: ['handoff'], state: { fields: { skill: 'B', playable: true, campaignDone: true } } };
  const end = { id: 'end-state', order: 3, phase: 'endgame', obligations: ['end'], state: { fields: { skill: 'B', playable: true, campaignDone: true, weapon: 'rare' } } };
  const action = (id: string, changes: string[]) => ({
    id, changes, preconditions: ['ready'], postconditions: ['valid'], evidence: 'supported' as const,
    availability: evidence, atomicity: 'playable' as const,
  });
  return {
    buildId: 'example-build', game: 'example', dataVersion: 'patch-1', scope: 'campaign-to-endgame', mode: 'league-start',
    registry, adapter, checkpoints: [start, middle, end],
    paths: [
      { id: 'first-transition', from: start.id, to: middle.id, required: true, actions: [action('switch-skill', ['skill']), action('finish-campaign', ['campaignDone'])] },
      { id: 'second-transition', from: middle.id, to: end.id, required: true, actions: [action('upgrade-weapon', ['weapon'])] },
    ],
  };
}
const messages = (input: ProgressionInput) => validateProgression(input).errors.join('\n');

describe('shared progression contract', () => {
  it('accepts a complete ordered journey and derives obligations from states', () => {
    const result = validateProgression(fixture());
    expect(result.errors).toEqual([]);
    expect(result.obligations.map(({ key }) => key)).toContain('delta:first-transition:skill');
    expect(result.obligations.map(({ key }) => key)).toContain('delta:second-transition:weapon');
    expect(result.covered).toContain('scope:start');
    expect(result.covered).toContain('action:switch-skill');
    expect(result.covered).toContain('delta:first-transition:skill');
  });
  it('does not use a fixed checkpoint count and fails missing registry obligations', () => {
    const input = fixture();
    input.checkpoints = [input.checkpoints[0]!]; input.paths = [];
    expect(messages(input)).toContain('missing scope obligation "handoff"');
  });
  it('accepts a bound single-state guide without any route', () => {
    const input = fixture();
    input.scope = 'single-state';
    input.checkpoints = [{
      id: 'one-state',
      order: 1,
      phase: 'snapshot',
      state: { fields: { skill: 'A', playable: true } },
      obligations: ['snapshot'],
    }];
    input.paths = [];
    input.registry = {
      version: 1,
      game: 'example',
      dataVersion: 'patch-1',
      scopes: {
        'single-state': [{
          key: 'snapshot',
          phase: 'snapshot',
          required: true,
          source: 'registry:test',
          applicability: 'always',
        }],
      },
    };
    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => {
        const binding = adapter.bindCheckpoint(checkpoint, context)!;
        return {
          ...binding,
          checkpointId: checkpoint.id,
          phaseEvidence: {
            ...binding.phaseEvidence,
            checkpointId: checkpoint.id,
            scope: context.scope,
          },
        };
      },
    };
    expect(validateProgression(input).errors).toEqual([]);
    expect(validateProgression(input).covered).toContain('scope:snapshot');
  });
  it('rejects artificial routes and unsupported scope claims for single-state guides', () => {
    const input = fixture();
    input.scope = 'single-state';
    input.checkpoints = [{
      id: 'one-state',
      order: 1,
      phase: 'claimed-phase',
      state: { fields: { skill: 'A', playable: true } },
      obligations: ['snapshot'],
    }];
    input.registry = {
      version: 1,
      game: 'example',
      dataVersion: 'patch-1',
      scopes: {
        'single-state': [{
          key: 'snapshot',
          phase: 'verified-phase',
          required: true,
          source: 'registry:test',
          applicability: 'always',
        }],
      },
    };
    input.paths = [{
      id: 'fake-self-loop',
      from: 'one-state',
      to: 'one-state',
      required: true,
      actions: [],
    }];
    const result = validateProgression(input);
    expect(result.errors).toContain('single-state scope requires exactly one checkpoint and no transitions');
    expect(result.errors).toContain('missing scope obligation "snapshot" in phase "verified-phase"');
  });
  it('rejects unexplained deltas, backward edges, missing actions and duplicate action identities', () => {
    const input = fixture();
    input.paths = [
      { ...input.paths[0]!, actions: [{ ...input.paths[0]!.actions[0]!, id: 'bad-step', changes: ['skill'], atomicity: 'playable' }] },
      { ...input.paths[1]!, to: 'opening', actions: [{ ...input.paths[1]!.actions[0]!, id: 'bad-step' }] },
    ];
    const result = validateProgression(input);
    expect(result.errors).toContain('action ids must be non-empty and globally unique');
    expect(result.obligations).toEqual([]);
    expect(result.covered).toEqual([]);
  });
  it('rejects unknown preconditions, unsupported action evidence, and unplayable derived intermediate state', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path, actions: path.actions.map((action, j) => j ? action : {
        ...action, preconditions: ['unknown'], evidence: 'unsupported' as const,
        atomicity: 'playable' as const,
      }),
    });
    expect(messages(input)).toContain('precondition is failed or unsupported');
    expect(messages(input)).toContain('evidence is unsupported');
  });
  it('checks derived action changes, every sequential postcondition, and endpoint equality', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path, actions: path.actions.map((action, j) => j ? action : {
        ...action, changes: ['campaignDone'], postconditions: ['false'],
      }),
    });
    const result = messages(input);
    expect(result).toContain('declared changes do not match derived effects');
    expect(result).toContain('postcondition is failed or unsupported');
  });
  it('rejects author-declared atomicity that the adapter cannot derive', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path, actions: path.actions.map((action, j) => j ? action : { ...action, atomicity: 'atomic' as const }),
    });
    expect(messages(input)).toContain('atomicity is unsupported or mismatched');
  });
  it('requires mandatory evidence and validates explicit action mode', () => {
    const input = fixture();
    const path = input.paths[0]!;
    input.paths = [{ ...path, actions: path.actions.map((a, i) => i ? a : { ...a, availability: undefined as never }) }, input.paths[1]!];
    expect(messages(input)).toContain('mandatory availability evidence');
  });
  it('rejects duplicate registry keys and disconnected entry-to-endpoint coverage', () => {
    const input = fixture();
    input.registry = { ...registry, scopes: { ...registry.scopes, 'campaign-to-endgame': [
      ...registry.scopes['campaign-to-endgame']!, { ...registry.scopes['campaign-to-endgame']![0]! },
    ] } };
    input.paths = [input.paths[0]!];
    const result = messages(input);
    expect(result).toContain('registry obligation keys');
    expect(result).toContain('no connected entry-to-endpoint route');
  });
  it('requires fallback branches to be complete and conditioned', () => {
    const input = fixture();
    input.paths = input.paths.map((p, i) => i ? p : { ...p, fallbackIds: ['missing'] });
    expect(messages(input)).toContain('not a complete conditioned path');
  });
  it('classifies trade-only C as trade, while A/B remain valid for league start', () => {
    const c = { ...evidence, classification: 'C' as const, mode: 'trade' as const, claim: 'trade purchase' };
    expect(classifyAvailability(c, 'league-start', 'patch-1')).toBe('D');
    expect(classifyAvailability(c, 'trade', 'patch-1')).toBe('C');
    expect(classifyAvailability({ ...evidence, gameVersion: 'old' }, 'trade', 'patch-1')).toBe('D');
    expect(classifyAvailability(evidence, 'league-start', 'patch-1')).toBe('A');
    expect(classifyAvailability({ ...evidence, classification: 'B', prerequisites: ['quest'] }, 'league-start', 'patch-1')).toBe('B');
  });
  it('does not permit an author boolean to bypass playable-state validation', () => {
    const input = fixture();
    const result = validateProgression(input);
    expect(result.errors).toEqual([]);
    expect('playableBoundary' in input.paths[0]!.actions[0]!).toBe(false);
    const unsupportedAdapter = { ...adapter, applyAction: (_a: unknown, _s: ProgressionState) => undefined };
    expect(messages({ ...input, adapter: unsupportedAdapter })).toContain('effects are unsupported');
  });
  it('rejects unknown and multiply assigned labels, even when their registry rules are inactive', () => {
    const input = fixture();
    input.checkpoints = input.checkpoints.map((cp, i) => i
      ? cp
      : { ...cp, obligations: ['not-in-registry', 'start'] });
    expect(messages(input)).toContain('unknown scope obligation "not-in-registry"');
    input.checkpoints = input.checkpoints.map((cp) => cp.id === 'handoff-state'
      ? { ...cp, obligations: ['start', 'handoff'] }
      : cp);
    expect(messages(input)).toContain('assigned more than once');
  });
  it('does not accept phase labels without supported specialist obligation evidence', () => {
    const input = fixture();
    input.adapter = {
      ...adapter,
      verifyScopeObligation: (checkpoint, obligation, context) => ({
        status: checkpoint.phase === obligation.phase ? 'unsupported' : 'supported',
        source: 'specialist',
        reference: `scope:${obligation.key}`,
        gameVersion: 'patch-1',
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: context.game,
        dataVersion: context.dataVersion,
        scope: context.scope,
        obligationKey: obligation.key,
      }),
    };
    const unsupported = validateProgression(input);
    expect(unsupported.errors).toContain('scope obligation "start" has unsupported or mismatched checkpoint evidence');
    expect(unsupported.covered).toEqual([]);
    expect(unsupported.evidence).toEqual([]);

    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => {
        const bound = adapter.bindCheckpoint(checkpoint, context)!;
        return checkpoint.id === 'opening' ? { ...bound, phase: 'false-claim' } : bound;
      },
    };
    expect(messages(input)).toContain('binding evidence is missing, unsupported, or mismatched');

    input.adapter = {
      ...adapter,
      verifyScopeObligation: (checkpoint, _obligation, context) => ({
        status: 'supported',
        source: 'specialist',
        reference: 'phase-assertion',
        gameVersion: 'wrong-patch',
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: context.game,
        dataVersion: context.dataVersion,
        scope: context.scope,
        obligationKey: _obligation.key,
      }),
    };
    expect(messages(input)).toContain('unsupported or mismatched checkpoint evidence');

    input.adapter = {
      ...adapter,
      verifyScopeObligation: (checkpoint, obligation, context) => ({
        ...adapter.verifyScopeObligation(checkpoint, obligation, context)!,
        checkpointId: 'different-checkpoint',
      }),
    };
    expect(messages(input)).toContain('unsupported or mismatched checkpoint evidence');
  });
  it('binds checkpoint and obligation evidence to build identity and exact obligation key', () => {
    const input = fixture();
    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => ({
        ...adapter.bindCheckpoint(checkpoint, context)!,
        buildId: 'another-build-with-same-checkpoint-id-and-version',
      }),
    };
    expect(messages(input)).toContain('binding evidence is missing, unsupported, or mismatched');

    input.adapter = {
      ...adapter,
      verifyScopeObligation: (checkpoint, obligation, context) => ({
        ...adapter.verifyScopeObligation(checkpoint, obligation, context)!,
        obligationKey: 'different-obligation',
      }),
    };
    expect(messages(input)).toContain('unsupported or mismatched checkpoint evidence');
  });
  it('fails closed when the authored checkpoint contradicts specialist-bound tree/loadout state', () => {
    const input = fixture();
    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => ({
        ...adapter.bindCheckpoint(checkpoint, context)!,
        checkpointId: 'another-checkpoint',
      }),
    };
    expect(messages(input)).toContain('binding evidence is missing, unsupported, or mismatched');

    input.adapter = adapter;
    expect(validateProgression(input).errors).toEqual([]);
    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => ({
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: 'example',
        dataVersion: 'patch-1',
        source: 'test checkpoint binder',
        phase: checkpoint.phase,
        phaseEvidence: { status: 'supported' as const, source: 'test phase', reference: 'phase', gameVersion: 'patch-1',
          buildId: context.buildId, checkpointId: checkpoint.id, game: context.game,
          dataVersion: context.dataVersion, scope: context.scope },
        state: { fields: { ...checkpoint.state.fields, skill: 'not-authored' } },
        references: { tree: 'tree:actual', loadout: 'loadout:actual' },
      }),
    };
    expect(messages(input)).toContain('authored state contradicts its bound specialist state');
  });
  it('requires measurement binding only for checkpoints that make measured claims', () => {
    const input = fixture();
    input.checkpoints = input.checkpoints.map((checkpoint) => ({
      ...checkpoint,
      measurementRequired: checkpoint.id === 'opening',
    }));
    input.adapter = {
      ...adapter,
      bindCheckpoint: (checkpoint, context) => ({
        buildId: context.buildId,
        checkpointId: checkpoint.id,
        game: 'example',
        dataVersion: 'patch-1',
        source: 'test checkpoint binder',
        phase: checkpoint.phase,
        phaseEvidence: { status: 'supported' as const, source: 'test phase', reference: 'phase', gameVersion: 'patch-1',
          buildId: context.buildId, checkpointId: checkpoint.id, game: context.game,
          dataVersion: context.dataVersion, scope: context.scope },
        state: checkpoint.state,
        references: { tree: 'tree:bound', loadout: 'loadout:bound' },
      }),
    };
    expect(messages(input)).toContain('binding evidence is missing, unsupported, or mismatched');
  });
  it('returns a closed failure for malformed runtime input and thrown capabilities', () => {
    expect(validateProgression(null as unknown as ProgressionInput).errors).toContain(
      'progression checkpoints and paths must be arrays',
    );
    expect(validateProgression({ ...fixture(), game: '' }).errors).toContain(
      'progression game, data version, or acquisition mode is unsupported',
    );
    expect(validateProgression({ ...fixture(), mode: 'unsupported' as never }).covered).toEqual([]);
    const input = fixture();
    input.adapter = {
      ...adapter,
      bindCheckpoint: () => { throw new Error('specialist runtime failure'); },
    };
    expect(validateProgression(input).covered).toEqual([]);
    expect(validateProgression(input).errors).toContain(
      'progression input or specialist evidence capability threw during validation',
    );
    const malformedState = fixture();
    malformedState.checkpoints = [{
      ...malformedState.checkpoints[0]!,
      order: Number.NaN,
      state: { fields: { playable: true, nested: { unsupported: true } } } as never,
    }];
    expect(validateProgression(malformedState).errors).toContain('checkpoints contain a malformed record');
  });
  it('requires deterministic, non-overlapping route predicates and keeps invalid results uncovered', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, condition: { op: 'equals', field: 'skill', value: 'A' }, required: false, allowNoRoute: true });
    input.paths = [
      ...input.paths,
      { ...input.paths[0]!, id: 'alternate-first', condition: { op: 'equals', field: 'skill', value: 'A' }, required: false,
        actions: input.paths[0]!.actions.map((action) => ({ ...action, id: `alternate-${action.id}` })) },
    ];
    const result = validateProgression(input);
    expect(result.errors.join('\n')).toContain('overlap');
    expect(result.covered).toEqual([]);
    const unsupported = { ...input.adapter, normalizeState: () => undefined };
    expect(messages({ ...input, adapter: unsupported })).toContain('predicates from "opening" are unsupported');
  });
  it('selects outgoing predicates from the checkpoint snapshot before path actions run', () => {
    const input = fixture();
    const primary = {
      ...input.paths[0]!,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
    };
    const afterMutation = {
      ...primary,
      id: 'after-mutation',
      required: false,
      condition: { op: 'equals', field: 'skill', value: 'B' } as const,
      actions: primary.actions.map((action) => ({ ...action, id: `after-${action.id}` })),
    };
    input.paths = [primary, afterMutation, input.paths[1]!];
    input.adapter = {
      ...adapter,
      applyAction: (action, state) => adapter.applyAction({
        ...action,
        id: action.id.replace(/^after-/, ''),
      }, state),
    };
    expect(validateProgression(input).errors).toEqual([]);
  });
  it('rejects contradictory required choices, malformed predicates, and implicit optional no-route', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, condition: { op: 'equals', field: 'skill', value: 'never' } });
    expect(messages(input)).toContain('has no selected route');
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, required: false });
    expect(messages(input)).toContain('must explicitly allow no route');
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, condition: { op: 'mystery' } as never, allowNoRoute: true });
    expect(messages(input)).toContain('invalid structured predicate');
  });
  it('checks each action-derived intermediate state and both endpoints independently', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path,
      actions: path.actions.map((action, j) => j
        ? action
        : { ...action, changes: ['skill', 'playable'] }),
    });
    const failing = {
      ...adapter,
      applyAction: (action: ProgressionInput['paths'][number]['actions'][number], state: ProgressionState) => {
        if (action.id === 'switch-skill')
          return { state: { fields: { ...state.fields, skill: 'B', playable: false } }, atomicity: 'playable' as const };
        if (action.id === 'finish-campaign')
          return { state: { fields: { ...state.fields, campaignDone: true, playable: true } }, atomicity: 'playable' as const };
        return adapter.applyAction(action, state);
      },
    };
    const intermediate = validateProgression({ ...input, adapter: failing });
    expect(intermediate.errors).toContain('action "switch-skill" intermediate state is failed or unsupported');
    expect(intermediate.covered).toEqual([]);
    expect(intermediate.errors).not.toContain('checkpoint "opening" is failed or unsupported');
    expect(intermediate.errors).not.toContain('checkpoint "handoff-state" is failed or unsupported');
    const unsupportedEndpoint = { ...input.adapter, checkPlayable: () => undefined };
    expect(messages({ ...input, adapter: unsupportedEndpoint })).toContain('checkpoint "opening" is failed or unsupported');
    const unsupportedIntermediate = {
      ...failing,
      checkPlayable: (state: ProgressionState) => state.fields.playable === false ? undefined : true,
    };
    const unsupported = validateProgression({ ...input, adapter: unsupportedIntermediate });
    expect(unsupported.errors).toContain('action "switch-skill" intermediate state is failed or unsupported');
    expect(unsupported.covered).toEqual([]);
  });
  it('rejects paths that skip mandatory checkpoints and validates fallback paths fully', () => {
    const input = fixture();
    input.paths = [
      { ...input.paths[0]!, to: 'end-state' },
      input.paths[1]!,
    ];
    expect(messages(input)).toContain('skips mandatory checkpoint "handoff-state"');
    const fallback = fixture();
    fallback.paths = fallback.paths.map((path, i) => i
      ? path
      : { ...path, fallbackIds: ['fallback'], });
    fallback.paths = [...fallback.paths, {
      ...fallback.paths[0]!, id: 'fallback', required: true,
      condition: { op: 'not', predicate: { op: 'equals', field: 'skill', value: 'A' } },
      actions: fallback.paths[0]!.actions.map((action) => ({ ...action, id: `fallback-${action.id}` })),
    }];
    const adapterWithBadFallback = { ...fallback.adapter, checkPlayable: (state: ProgressionState) =>
      state.fields.skill !== 'B' };
    expect(messages({ ...fallback, adapter: adapterWithBadFallback })).toContain('intermediate state is failed or unsupported');
  });
  it('allows A/B league-start routes and C only on an explicit trade route', () => {
    const a = classifyAvailability(evidence, 'league-start', 'patch-1');
    const b = classifyAvailability({ ...evidence, classification: 'B', prerequisites: ['quest'] }, 'league-start', 'patch-1');
    const c = classifyAvailability({ ...evidence, classification: 'C', mode: 'trade' }, 'trade', 'patch-1');
    expect([a, b, c]).toEqual(['A', 'B', 'C']);
    const tradePath = fixture();
    tradePath.mode = 'trade';
    tradePath.paths = tradePath.paths.map((path) => ({
      ...path,
      actions: path.actions.map((action) => ({
        ...action,
        availability: { ...evidence, mode: 'any' as const },
      })),
    }));
    expect(validateProgression(tradePath).errors).toEqual([]);
    tradePath.paths = tradePath.paths.map((path, i) => i
      ? path
      : { ...path, actions: path.actions.map((action) => ({
        ...action,
        availability: { ...evidence, classification: 'C' as const, mode: 'trade' as const },
      })) });
    expect(validateProgression(tradePath).errors).toEqual([]);
    const tradeOnly = fixture();
    tradeOnly.mode = 'league-start';
    tradeOnly.paths = tradeOnly.paths.map((path, i) => i
      ? path
      : { ...path, actions: path.actions.map((action) => ({ ...action,
        availability: { ...evidence, classification: 'C' as const, mode: 'trade' as const } })) });
    expect(messages(tradeOnly)).toContain('mandatory availability evidence');
  });
  it('requires Class B claims to be unique, nonblank preconditions evaluated by the adapter', () => {
    const b = { ...evidence, classification: 'B' as const, claim: 'quest prerequisite', prerequisites: ['quest'] };
    expect(classifyAvailability({ ...b, prerequisites: ['  '] }, 'league-start', 'patch-1')).toBe('D');
    expect(classifyAvailability({ ...b, prerequisites: ['quest', ' quest '] }, 'league-start', 'patch-1')).toBe('D');
    const input = fixture();
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path, actions: path.actions.map((action, j) => j ? action : {
        ...action, availability: b, preconditions: ['ready'],
      }),
    });
    expect(messages(input)).toContain('Class B prerequisite is absent or unmet');
    input.paths = input.paths.map((path, i) => i ? path : {
      ...path, actions: path.actions.map((action, j) => j ? action : {
        ...action, preconditions: ['ready', 'quest'],
      }),
    });
    expect(validateProgression(input).errors).toEqual([]);
  });
  it('returns no obligations for mismatched or malformed scope registries', () => {
    for (const badRegistry of [
      { ...registry, game: 'other' },
      { ...registry, dataVersion: 'other' },
      { ...registry, scopes: {} },
      { ...registry, scopes: { 'campaign-to-endgame': [{ ...registry.scopes['campaign-to-endgame']![0]!, source: '  ' }] } },
      { ...registry, scopes: { 'campaign-to-endgame': [{ ...registry.scopes['campaign-to-endgame']![0]!, applicability: 'invalid' }] } },
    ]) {
      const result = validateProgression({ ...fixture(), registry: badRegistry as ProgressionInput['registry'] });
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.obligations).toEqual([]);
      expect(result.covered).toEqual([]);
    }
  });
  it('rejects fallback overlap and never-selected fallback branches', () => {
    const input = fixture();
    const tail = input.paths[1]!;
    const primary = { ...input.paths[0]!, condition: { op: 'equals', field: 'skill', value: 'A' } as const, fallbackIds: ['fallback'] };
    const alt = (condition: ProgressionInput['paths'][number]['condition']) => ({
      ...primary, id: 'fallback', condition,
      actions: primary.actions.map((action) => ({ ...action, id: `fallback-${action.id}` })),
    });
    input.paths = [primary, alt({ op: 'equals', field: 'skill', value: 'A' }), tail];
    expect(messages(input)).toContain('deterministic required complement');
    input.paths = [primary, alt({ op: 'equals', field: 'skill', value: 'Z' }), tail];
    expect(messages(input)).toContain('deterministic required complement');
  });
  it('accepts a fully valid fallback selected by the exact complement predicate', () => {
    const input = fixture();
    const primary = {
      ...input.paths[0]!,
      condition: { op: 'equals', field: 'skill', value: 'Z' } as const,
      fallbackIds: ['fallback'],
    };
    const fallback = {
      ...primary,
      id: 'fallback',
      fallbackIds: undefined,
      condition: { op: 'not', predicate: primary.condition } as const,
      actions: primary.actions.map((action) => ({ ...action, id: `fallback-${action.id}` })),
    };
    input.paths = [primary, fallback, input.paths[1]!];
    input.adapter = {
      ...adapter,
      applyAction: (action, state) => adapter.applyAction({
        ...action, id: action.id.replace(/^fallback-/, ''),
      }, state),
    };
    const result = validateProgression(input);
    expect(result.errors).toEqual([]);
    expect(result.covered).toContain('action:fallback-switch-skill');
    expect(result.covered).toContain('scope:end');
  });
  it('fails closed for malformed runtime checkpoint, path, action and registry shapes', () => {
    const input = fixture();
    const malformed = [
      { ...input, checkpoints: null },
      { ...input, paths: null },
      { ...input, paths: [{ ...input.paths[0]!, actions: undefined }] },
      { ...input, paths: [{ ...input.paths[0]!, actions: [{ ...input.paths[0]!.actions[0]!, preconditions: null }] }] },
      { ...input, paths: [null] },
      { ...input, adapter: { ...adapter, normalizeState: undefined } },
      { ...input, paths: [{ ...input.paths[0]!, actions: [{
        ...input.paths[0]!.actions[0]!, availability: { ...evidence, prerequisites: null },
      }] }] },
      { ...input, registry: { ...registry, scopes: null } },
      { ...input, registry: { ...registry, scopes: { 'campaign-to-endgame': [null] } } },
    ] as unknown as ProgressionInput[];
    for (const candidate of malformed) {
      expect(() => validateProgression(candidate)).not.toThrow();
      const result = validateProgression(candidate);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.obligations).toEqual([]);
      expect(result.covered).toEqual([]);
    }
  });
  it('treats comparisons against missing normalized fields as unsupported', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, condition: { op: 'not-equals', field: 'absent', value: true } });
    expect(messages(input)).toContain('route predicates from "opening" are unsupported');
  });
  it('does not use an unselected edge to establish endpoint reachability', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, condition: { op: 'equals', field: 'skill', value: 'never' } });
    expect(messages(input)).toContain('no connected entry-to-endpoint route');
  });
  it('does not let an optional selected edge satisfy a required route group', () => {
    const input = fixture();
    const required = input.paths[0]!;
    const optional = {
      ...required, id: 'optional-first', required: false,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
      actions: required.actions.map((action) => ({ ...action, id: `optional-${action.id}` })),
    };
    input.paths = [
      { ...required, condition: { op: 'equals', field: 'skill', value: 'never' } },
      optional,
      input.paths[1]!,
    ];
    expect(messages(input)).toContain('no selected route that is required');
  });
  it('allows a legal skip when no mandatory landmark is bypassed and derived effects cover deltas', () => {
    const input = fixture();
    input.registry = { ...registry, scopes: { 'campaign-to-endgame': [
      { key: 'start', phase: 'campaign', required: true, source: 'adapter:test', applicability: 'always' },
      { key: 'end', phase: 'endgame', required: true, source: 'adapter:test', applicability: 'endgame' },
    ] } };
    input.checkpoints = [input.checkpoints[0]!, input.checkpoints[2]!];
    input.paths = [{
      id: 'direct', from: 'opening', to: 'end-state', required: true,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'direct-action', changes: ['skill', 'campaignDone', 'weapon'] }],
    }];
    input.adapter = { ...adapter, applyAction: (_action, state) => ({
      state: { fields: { ...state.fields, skill: 'B', campaignDone: true, weapon: 'rare' } },
      atomicity: 'playable',
    }) };
    expect(validateProgression(input).errors).toEqual([]);
  });
  it('rejects a selected skip that bypasses a mandatory landmark', () => {
    const input = fixture();
    input.paths = [{
      id: 'direct', from: 'opening', to: 'end-state', required: true,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'direct-action', changes: ['skill', 'campaignDone', 'weapon'] }],
    }];
    input.adapter = { ...adapter, applyAction: (_action, state) => ({
      state: { fields: { ...state.fields, skill: 'B', campaignDone: true, weapon: 'rare' } },
      atomicity: 'playable',
    }) };
    expect(messages(input)).toContain('skips mandatory checkpoint "handoff-state"');
  });
  it('rejects a selected optional skip that bypasses a mandatory landmark', () => {
    const input = fixture();
    const direct = {
      id: 'optional-direct', from: 'opening', to: 'end-state', required: false,
      allowNoRoute: true,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'optional-direct-action', changes: ['skill', 'campaignDone', 'weapon'] }],
    };
    input.paths = [direct, input.paths[1]!];
    input.adapter = { ...adapter, applyAction: (action, state) => action.id === 'optional-direct-action'
      ? { state: { fields: { ...state.fields, skill: 'B', campaignDone: true, weapon: 'rare' } }, atomicity: 'playable' }
      : adapter.applyAction(action, state) };
    expect(messages(input)).toContain('path "optional-direct" skips mandatory checkpoint "handoff-state"');
  });
  it('does not reject an unselected optional skip when the selected route is complete', () => {
    const input = fixture();
    const direct = {
      id: 'optional-direct', from: 'opening', to: 'end-state', required: false,
      condition: { op: 'equals', field: 'skill', value: 'never' } as const,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'optional-direct-action', changes: ['skill', 'campaignDone', 'weapon'] }],
    };
    input.paths = [
      { ...input.paths[0]!, condition: { op: 'equals', field: 'skill', value: 'A' } },
      direct,
      input.paths[1]!,
    ];
    input.adapter = { ...adapter, applyAction: (action, state) => action.id === 'optional-direct-action'
      ? { state: { fields: { ...state.fields, skill: 'B', campaignDone: true, weapon: 'rare' } }, atomicity: 'playable' }
      : adapter.applyAction(action, state) };
    expect(validateProgression(input).errors).toEqual([]);
  });
  it('does not apply mandatory-skip validation to selected paths from unreachable checkpoints', () => {
    const input = fixture();
    const unreachable = {
      ...input.checkpoints[0]!,
      id: 'unreachable-state',
      order: 2,
      phase: 'optional',
      obligations: [],
    };
    input.checkpoints = [
      input.checkpoints[0]!,
      unreachable,
      { ...input.checkpoints[1]!, order: 3 },
      { ...input.checkpoints[2]!, order: 4 },
    ];
    const skip = {
      id: 'unreachable-skip',
      from: unreachable.id,
      to: 'end-state',
      required: false,
      allowNoRoute: true,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
      actions: [{
        ...input.paths[0]!.actions[0]!,
        id: 'unreachable-action',
        changes: ['skill', 'campaignDone', 'weapon'],
      }],
    };
    input.adapter = { ...adapter, applyAction: (action, state) =>
      action.id === 'unreachable-action'
        ? { state: { fields: { ...state.fields, skill: 'B', campaignDone: true, weapon: 'rare' } }, atomicity: 'playable' }
        : adapter.applyAction(action, state) };
    input.paths = [...input.paths, skip];
    expect(validateProgression(input).errors).toEqual([]);
  });
  it('rejects reachable optional no-route dead ends even when a sibling route reaches the endpoint', () => {
    const input = fixture();
    const deadEnd = { ...input.checkpoints[1]!, id: 'dead-end', order: 2, phase: 'optional' };
    input.checkpoints = [input.checkpoints[0]!, deadEnd, input.checkpoints[1]!, input.checkpoints[2]!]
      .map((checkpoint, index) => ({ ...checkpoint, order: index + 1 }));
    input.registry = { ...registry, scopes: { 'campaign-to-endgame': [
      registry.scopes['campaign-to-endgame']![0]!,
      registry.scopes['campaign-to-endgame']![2]!,
    ] } };
    const first = input.paths[0]!;
    const primary = { ...first, condition: { op: 'equals', field: 'skill', value: 'A' } as const };
    const optional = {
      ...first, id: 'optional-dead-end', to: 'dead-end', required: false, allowNoRoute: true,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
      actions: first.actions.map((action) => ({ ...action, id: `dead-${action.id}` })),
    };
    input.paths = [primary, optional, input.paths[1]!];
    expect(messages(input)).toMatch(/reachable route from "dead-end" (cannot converge|has no continuation)/);
  });
  it('fails closed on ambiguous checkpoint identities before deriving obligations', () => {
    const input = fixture();
    input.checkpoints = [input.checkpoints[0]!, { ...input.checkpoints[1]!, id: 'opening' }, input.checkpoints[2]!];
    const result = validateProgression(input);
    expect(result.errors).toContain('checkpoint ids must be non-empty and unique');
    expect(result.obligations).toEqual([]);
    expect(result.covered).toEqual([]);
  });
  it('rejects a declared action effect that omits an actual derived effect', () => {
    const input = fixture();
    input.paths = input.paths.map((path, i) => i
      ? path
      : { ...path, actions: path.actions.map((action, j) => j
        ? action
        : { ...action, changes: ['campaignDone'] }) });
    expect(messages(input)).toContain('declared changes do not match derived effects');
  });
  it('keeps state-delta coverage local to mutually exclusive selected branch paths', () => {
    const input = fixture();
    const start = input.checkpoints[0]!;
    const middle = input.checkpoints[1]!;
    const left = { ...middle, id: 'left-state', order: 2, phase: 'handoff', obligations: ['handoff'],
      state: { fields: { ...start.state.fields, leftOnly: true } } };
    const right = { ...middle, id: 'right-state', order: 3, phase: 'optional', obligations: [],
      state: { fields: { ...start.state.fields, rightOnly: true } } };
    const merge = { ...middle, id: 'merge-state', order: 4, phase: 'endgame', obligations: ['end'],
      state: { fields: { ...start.state.fields, campaignDone: true, weapon: 'rare' } } };
    const leftPath = {
      id: 'left-branch', from: start.id, to: left.id, required: true,
      condition: { op: 'equals', field: 'skill', value: 'A' } as const,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'left-action', changes: ['leftOnly'] }],
    };
    const rightPath = {
      id: 'right-branch', from: start.id, to: right.id, required: true,
      condition: { op: 'not', predicate: leftPath.condition } as const,
      actions: [{ ...input.paths[0]!.actions[0]!, id: 'right-action', changes: ['rightOnly'] }],
    };
    const leftTail = {
      ...input.paths[1]!, id: 'left-tail', from: left.id, to: merge.id,
      actions: [{ ...input.paths[1]!.actions[0]!, id: 'left-tail-action', changes: ['leftOnly', 'campaignDone', 'weapon'] }],
    };
    const rightTail = {
      ...input.paths[1]!, id: 'right-tail', from: right.id, to: merge.id,
      actions: [{ ...input.paths[1]!.actions[0]!, id: 'right-tail-action', changes: ['rightOnly', 'campaignDone', 'weapon'] }],
    };
    input.checkpoints = [start, left, right, merge];
    input.paths = [leftPath, rightPath, leftTail, rightTail];
    input.adapter = {
      ...adapter,
      applyAction: (action, state) => {
        if (action.id === 'left-action')
          return { state: { fields: { ...state.fields, leftOnly: true } }, atomicity: 'playable' };
        if (action.id === 'right-action')
          return { state: { fields: { ...state.fields, rightOnly: true } }, atomicity: 'playable' };
        if (action.id === 'left-tail-action' || action.id === 'right-tail-action')
          return { state: { fields: { ...merge.state.fields } }, atomicity: 'playable' };
        return adapter.applyAction(action, state);
      },
    };

    const result = validateProgression(input);
    expect(result.errors).toEqual([]);
    expect(result.covered).toContain('delta:left-branch:leftOnly');
    expect(result.covered).not.toContain('delta:right-branch:rightOnly');

    input.paths = input.paths.map((path) => path.id === 'right-branch'
      ? { ...path, actions: [{ ...path.actions[0]!, changes: ['leftOnly'] }] }
      : path);
    const unselectedInvalid = validateProgression(input);
    expect(unselectedInvalid.errors).toContain('action "right-action" declared changes do not match derived effects');
    expect(unselectedInvalid.covered).toEqual([]);

    input.paths = input.paths.map((path) => path.id === 'left-branch'
      ? { ...path, actions: [{ ...path.actions[0]!, changes: ['rightOnly'] }] }
      : path.id === 'right-branch'
        ? { ...path, actions: [{ ...path.actions[0]!, changes: ['rightOnly'] }] }
        : path);
    const invalid = validateProgression(input);
    expect(invalid.errors).toContain('action "left-action" declared changes do not match derived effects');
    expect(invalid.errors).toContain('unmapped state delta "leftOnly" on path "left-branch"');
    expect(invalid.covered).toEqual([]);
  });
});
