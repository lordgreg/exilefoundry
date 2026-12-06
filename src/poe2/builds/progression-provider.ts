import { createHash } from 'node:crypto';
import type {
  CheckpointBinding,
  ProgressionAdapter,
  ProgressionCheckpoint,
  ProgressionEvidenceContext,
  ProgressionState,
  ScopeObligation,
  ScopeObligationEvidence,
  ScopeObligationRegistry,
} from '../../core/builds/progression.ts';
import type { Poe2BuildSeed } from './types.ts';

type MeasuredCheckpoint = {
  id: string;
  pobCode: string;
  codeSha256: string;
  inputSha256: string;
  allocatedNodeIds: number[];
  weaponSetAssignments: Array<{ weaponSet: 1 | 2; nodeIds: number[] }>;
  pointAccounting: {
    observedLevel: number;
    counts: Record<string, number>;
    gameLegality?: string;
    ascendancyTrialAwards?: string;
  };
  measurements: Record<string, number>;
};

export type Poe2ProgressionReport = {
  gameVersion: string;
  seedSha256: string;
  inputSha256: string;
  patchHash: string;
  checkpoints: MeasuredCheckpoint[];
};

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const isSha256 = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const reference = (
  seed: Poe2BuildSeed,
  checkpoint: string,
  report: Poe2ProgressionReport,
  kind: string,
) => `${seed.id}#${checkpoint}/${kind}?seedSha256=${report.seedSha256}&inputSha256=${report.inputSha256}&patchHash=${report.patchHash}`;

/**
 * Creates evidence capabilities from the already integrity-checked PoB2 report.
 * The report proves the measured configuration only; it never proves when a
 * quest, trial, item or gem becomes available in a live character.
 */
export function createPoe2ProgressionAdapter(
  seed: Poe2BuildSeed,
  report: Poe2ProgressionReport,
  registry: ScopeObligationRegistry,
): ProgressionAdapter {
  const steps = new Map(seed.progression.map((step) => [step.id, step]));
  const measurements = new Map(report.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]));
  const source = 'pinned PoB2 verification report';

  const checkpointMatches = (checkpoint: ProgressionCheckpoint, context: ProgressionEvidenceContext) => {
    const step = steps.get(checkpoint.id);
    const measured = measurements.get(checkpoint.id);
    if (!step || !measured || context.buildId !== seed.id || context.game !== 'poe2' ||
        context.dataVersion !== seed.gameVersion || report.gameVersion !== seed.gameVersion ||
        !isSha256(report.seedSha256) || !isSha256(report.inputSha256) || !isSha256(report.patchHash) ||
        registry.game !== context.game || registry.dataVersion !== context.dataVersion ||
        !step.pobCode || measured.pobCode !== step.pobCode ||
        !isSha256(measured.codeSha256) || measured.codeSha256 !== sha256(step.pobCode) ||
        !isSha256(measured.inputSha256) ||
        !same(measured.allocatedNodeIds, step.expectedNodeIds) ||
        !same(measured.weaponSetAssignments, step.expectedWeaponSetAssignments) ||
        measured.pointAccounting.observedLevel !== step.state?.fields.characterLevel ||
        measured.pointAccounting.counts.ordinary !== step.state?.fields.ordinaryPassivePoints ||
        measured.pointAccounting.counts.ascendancy !== step.state?.fields.chronomancerPoints ||
        (measured.pointAccounting.counts.weaponSet1 ?? 0) +
          (measured.pointAccounting.counts.weaponSet2 ?? 0) !==
          (step.state?.fields.weaponSetPassivePointsSpent ?? 0) ||
        ['strength', 'dexterity', 'intelligence'].some((attribute) =>
          step.state?.fields[attribute] !== undefined &&
          measured.measurements[attribute] !== step.state.fields[attribute])) return undefined;
    return { step, measured };
  };

  const evidence = (
    context: ProgressionEvidenceContext,
    checkpointId: string,
    status: 'supported' | 'unsupported' = 'supported',
    evidenceSource = source,
  ) => ({
    status,
    source: evidenceSource,
    reference: reference(seed, checkpointId, report, 'phase'),
    gameVersion: seed.gameVersion,
    buildId: seed.id,
    checkpointId,
    game: context.game,
    dataVersion: context.dataVersion,
    scope: context.scope,
  });

  return {
    unknownPolicy: 'report',
    bindCheckpoint(checkpoint, context): CheckpointBinding | undefined {
      const bound = checkpointMatches(checkpoint, context);
      if (!bound) return undefined;
      const { step } = bound;
      return {
        buildId: seed.id,
        checkpointId: step.id,
        game: context.game,
        dataVersion: context.dataVersion,
        source,
        phase: checkpoint.phase,
        phaseEvidence: evidence(context, step.id, 'supported', 'versioned scope registry and authored checkpoint order'),
        state: step.state!,
        references: {
          tree: reference(seed, step.id, report, 'tree'),
          loadout: reference(seed, step.id, report, 'loadout'),
          ...(step.pobCode ? { measurement: reference(seed, step.id, report, 'measurement') } : {}),
        },
      };
    },
    verifyScopeObligation(checkpoint, obligation: ScopeObligation, context): ScopeObligationEvidence | undefined {
      if (!checkpointMatches(checkpoint, context)) return undefined;
      return {
        ...evidence(
          context,
          checkpoint.id,
          'supported',
          `${obligation.source}; ${source}`,
        ),
        reference: reference(seed, checkpoint.id, report, `scope/${obligation.key}`),
        obligationKey: obligation.key,
      };
    },
    normalizeState(state: ProgressionState): ProgressionState | undefined {
      if (!state || typeof state !== 'object' || !state.fields || typeof state.fields !== 'object') return undefined;
      return { fields: { ...state.fields } };
    },
    // Human-authored conditions are deliberately not parsed as proof. Unknown
    // acquisition/completion claims are carried as uncertainty by the validator.
    checkPrecondition: () => undefined,
    applyAction: (_action, state) => ({ state, atomicity: 'playable' }),
    checkPlayable(state) {
      if (state.fields.playable === false) return false;
      return state.fields.playable === true ? true : undefined;
    },
    checkPostcondition: () => undefined,
  };
}

/** Registry landmarks are assigned by authored structural order, not game timing. */
export function assignPoe2ScopeLandmarks(
  steps: Poe2BuildSeed['progression'],
  registry: ScopeObligationRegistry,
  scope: NonNullable<Poe2BuildSeed['scope']>,
) {
  const rules = registry.scopes[scope] ?? [];
  const campaign = steps.filter((step) => step.kind === 'campaign');
  const endgame = steps.filter((step) => step.kind === 'endgame');
  const targets: Record<string, string | undefined> = {
    'campaign-entry': campaign[0]?.id,
    'campaign-endpoint': campaign.at(-1)?.id,
    'campaign-endgame-handoff': endgame[0]?.id,
    'endgame-entry': endgame[1]?.id ?? endgame[0]?.id,
    'endgame-endpoint': endgame.at(-1)?.id,
    'single-state-snapshot': steps[0]?.id,
  };
  const labels = new Map<string, { phase: string; obligations: string[] }>();
  for (const rule of rules) {
    const id = targets[rule.key] ?? steps.find((step) => step.phase === rule.phase)?.id;
    if (!id) continue;
    const assigned = labels.get(id) ?? { phase: rule.phase, obligations: [] };
    if (assigned.phase !== rule.phase) return undefined;
    assigned.obligations.push(rule.key);
    labels.set(id, assigned);
  }
  return steps.map((step) => {
    const assigned = labels.get(step.id);
    return {
      id: step.id,
      order: step.order,
      phase: assigned?.phase ?? step.phase ?? step.kind,
      state: step.state!,
      obligations: assigned?.obligations ?? [],
      measurementRequired: !!step.pobCode,
    };
  });
}
