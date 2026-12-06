/** Game-independent progression semantics. Game rules belong to adapters. */
export const GUIDE_SCOPES = ['campaign', 'campaign-to-endgame', 'endgame', 'single-state'] as const;
export type GuideScope = (typeof GUIDE_SCOPES)[number];
export type EvidenceStatus = 'supported' | 'unmeasured' | 'unsupported';
export type AvailabilityClass = 'A' | 'B' | 'C' | 'D';
export type AcquisitionMode = 'league-start' | 'trade' | 'any';
export type Applicability = 'always' | 'campaign' | 'endgame' | 'campaign-to-endgame';

export interface ScopeObligation {
  key: string;
  phase: string;
  required: boolean;
  source: string;
  applicability: Applicability;
}
export interface ScopeObligationRegistry {
  version: 1;
  game: string;
  dataVersion: string;
  scopes: Partial<Record<GuideScope, readonly ScopeObligation[]>>;
}
export interface ProgressionState {
  fields: Readonly<Record<string, string | number | boolean | readonly string[]>>;
}
export type PredicateValue = string | number | boolean | readonly string[];
export type ProgressionPredicate =
  | { op: 'equals' | 'not-equals'; field: string; value: PredicateValue }
  | { op: 'in'; field: string; values: readonly PredicateValue[] }
  | { op: 'exists'; field: string }
  | { op: 'all' | 'any'; predicates: readonly ProgressionPredicate[] }
  | { op: 'not'; predicate: ProgressionPredicate };
export interface ProgressionCheckpoint {
  id: string;
  order: number;
  phase: string;
  state: ProgressionState;
  obligations?: readonly string[];
  /** Set by the game adapter when this checkpoint makes measured claims. */
  measurementRequired?: boolean;
}
export interface SpecialistEvidence {
  status: EvidenceStatus;
  source: string;
  reference: string;
  gameVersion: string;
  buildId: string;
  checkpointId: string;
  game: string;
  dataVersion: string;
  scope: GuideScope;
}
export interface ScopeObligationEvidence extends SpecialistEvidence {
  obligationKey: string;
}
export interface CheckpointBinding {
  buildId: string;
  checkpointId: string;
  game: string;
  dataVersion: string;
  source: string;
  /** Phase resolved from specialist evidence, not copied from the authored label. */
  phase: string;
  phaseEvidence: SpecialistEvidence;
  /** State resolved from the pinned specialist artifact, not copied from the seed. */
  state: ProgressionState;
  references: {
    tree: string;
    loadout: string;
    measurement?: string;
  };
}
export interface ProgressionEvidenceContext {
  buildId: string;
  game: string;
  dataVersion: string;
  scope: GuideScope;
}
export interface AvailabilityEvidence {
  classification: AvailabilityClass;
  source: string;
  gameVersion: string;
  mode: AcquisitionMode;
  claim: string;
  prerequisites: readonly string[];
  retrievedAt?: string;
}
export interface ProgressionAction {
  id: string;
  changes: readonly string[];
  preconditions: readonly string[];
  postconditions: readonly string[];
  evidence: EvidenceStatus;
  availability: AvailabilityEvidence;
  /** Atomicity is explicit; non-atomic results must be playable. */
  atomicity: 'atomic' | 'playable';
  /** Internal adapter binding; never accepted from authored JSON. */
  expectedResult?: ProgressionState;
}
export interface ProgressionUncertainty {
  id: string;
  claim: string;
  source: string;
  fallback: string;
  checkpointId?: string;
  actionId?: string;
}
export interface ProgressionPath {
  id: string;
  from: string;
  to: string;
  required: boolean;
  /**
   * Evaluated once against the normalized source-checkpoint snapshot, before
   * any action on this path executes. It is never reevaluated on intermediate
   * or action-result states.
   */
  condition?: ProgressionPredicate;
  allowNoRoute?: boolean;
  actions: readonly ProgressionAction[];
  fallbackIds?: readonly string[];
}
export interface DerivedObligation {
  key: string;
  kind: 'scope' | 'state-delta';
  checkpointId?: string;
  actionId?: string;
}
export interface ProgressionAdapter {
  /** Opt-in for recording explicit game-fact unknowns without treating them as false. */
  unknownPolicy?: 'report';
  /** Resolves this stable checkpoint ID to authoritative tree/loadout evidence. */
  bindCheckpoint(
    checkpoint: ProgressionCheckpoint,
    context: ProgressionEvidenceContext,
  ): CheckpointBinding | undefined;
  /** Verifies that the checkpoint actually satisfies this registry obligation. */
  verifyScopeObligation(
    checkpoint: ProgressionCheckpoint,
    obligation: ScopeObligation,
    context: ProgressionEvidenceContext,
  ): ScopeObligationEvidence | undefined;
  normalizeState(state: ProgressionState): ProgressionState | undefined;
  checkPrecondition(condition: string, state: ProgressionState): boolean | undefined;
  /** Computes effects; returning undefined means the action is unsupported. */
  applyAction(
    action: ProgressionAction,
    state: ProgressionState,
  ): { state: ProgressionState; atomicity: 'atomic' | 'playable' } | undefined;
  checkPlayable(state: ProgressionState): boolean | undefined;
  checkPostcondition(condition: string, state: ProgressionState): boolean | undefined;
}
export interface ProgressionInput {
  buildId: string;
  game: string;
  dataVersion: string;
  scope: GuideScope;
  mode: AcquisitionMode;
  checkpoints: readonly ProgressionCheckpoint[];
  paths: readonly ProgressionPath[];
  registry: ScopeObligationRegistry;
  adapter: ProgressionAdapter;
}
export interface ProgressionResult {
  errors: string[];
  obligations: DerivedObligation[];
  covered: string[];
  evidence: ProgressionEvidenceReference[];
  uncertainties: ProgressionUncertainty[];
}
export interface ProgressionEvidenceReference {
  buildId: string;
  checkpointId: string;
  game: string;
  dataVersion: string;
  kind: 'phase' | 'tree' | 'loadout' | 'measurement' | 'scope-obligation';
  source: string;
  reference: string;
  obligationKey?: string;
}

function unique(values: readonly string[]): boolean { return new Set(values).size === values.length; }
function same(a: unknown, b: unknown): boolean { return JSON.stringify(a) === JSON.stringify(b); }
function validPredicateValue(value: unknown): value is PredicateValue {
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean' ||
    (Array.isArray(value) && value.every((part) => typeof part === 'string'));
}
function evaluatePredicate(predicate: ProgressionPredicate, state: ProgressionState): boolean | undefined {
  if (!validPredicate(predicate)) return undefined;
  switch (predicate.op) {
    case 'equals':
      return Object.hasOwn(state.fields, predicate.field) ? same(state.fields[predicate.field], predicate.value) : undefined;
    case 'not-equals':
      return Object.hasOwn(state.fields, predicate.field) ? !same(state.fields[predicate.field], predicate.value) : undefined;
    case 'in':
      return Object.hasOwn(state.fields, predicate.field)
        ? predicate.values.some((value) => same(state.fields[predicate.field], value))
        : undefined;
    case 'exists': return Object.hasOwn(state.fields, predicate.field);
    case 'all': {
      const values = predicate.predicates.map((part) => evaluatePredicate(part, state));
      return values.includes(false) ? false : values.includes(undefined) ? undefined : true;
    }
    case 'any': {
      const values = predicate.predicates.map((part) => evaluatePredicate(part, state));
      return values.includes(true) ? true : values.includes(undefined) ? undefined : false;
    }
    case 'not': {
      const value = evaluatePredicate(predicate.predicate, state);
      return value === undefined ? undefined : !value;
    }
    default: return undefined;
  }
}
function validPredicate(predicate: ProgressionPredicate): boolean {
  if (!predicate || typeof predicate !== 'object' || Array.isArray(predicate)) return false;
  switch (predicate.op) {
    case 'equals':
    case 'not-equals':
      return typeof predicate.field === 'string' && !!predicate.field.trim() &&
        validPredicateValue(predicate.value);
    case 'in':
      return typeof predicate.field === 'string' && !!predicate.field.trim() &&
        Array.isArray(predicate.values) && predicate.values.length > 0 &&
        predicate.values.every(validPredicateValue) && unique(predicate.values.map((value) => JSON.stringify(value)));
    case 'exists': return typeof predicate.field === 'string' && !!predicate.field.trim();
    case 'all':
    case 'any': return Array.isArray(predicate.predicates) && predicate.predicates.length > 0 &&
      predicate.predicates.every(validPredicate);
    case 'not': return validPredicate(predicate.predicate);
    default: return false;
  }
}
function applicable(scope: GuideScope, rule: Applicability): boolean {
  if (rule === 'always') return true;
  if (rule === 'campaign') return scope === 'campaign' || scope === 'campaign-to-endgame';
  if (rule === 'endgame') return scope === 'endgame' || scope === 'campaign-to-endgame';
  return scope === 'campaign-to-endgame';
}
function validAvailability(e: AvailabilityEvidence | undefined, mode: AcquisitionMode, version: string): boolean {
  if (!e || typeof e !== 'object' ||
      typeof e.classification !== 'string' || typeof e.gameVersion !== 'string' ||
      typeof e.source !== 'string' || typeof e.claim !== 'string' ||
      typeof e.mode !== 'string' || !Array.isArray(e.prerequisites)) return false;
  if (e.gameVersion !== version || !e.source.trim() || !e.claim.trim()) return false;
  if (e.classification === 'D') return e.mode === mode || e.mode === 'any';
  if (e.classification === 'C') return mode === 'trade' && e.mode === 'trade';
  if (e.mode !== 'any' && e.mode !== mode) return false;
  if (e.classification === 'B')
    return Array.isArray(e.prerequisites) && e.prerequisites.length > 0 &&
      e.prerequisites.every((claim) => typeof claim === 'string' && !!claim.trim()) &&
      unique(e.prerequisites.map((claim) => claim.trim()));
  return e.classification === 'A';
}

function validateProgressionInternal(input: ProgressionInput): ProgressionResult {
  const errors: string[] = [];
  const obligations: DerivedObligation[] = [];
  const covered = new Set<string>();
  const evidenceRecords: ProgressionEvidenceReference[] = [];
  const uncertainties: ProgressionUncertainty[] = [];
  const empty = (message: string): ProgressionResult =>
    ({ errors: [message], obligations: [], covered: [], evidence: [], uncertainties: [] });
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      !Array.isArray(input.checkpoints) || !Array.isArray(input.paths))
    return empty('progression checkpoints and paths must be arrays');
  const { checkpoints, paths, registry, adapter } = input;
  if (typeof input.buildId !== 'string' || !input.buildId.trim() ||
      typeof input.game !== 'string' || !input.game.trim() ||
      typeof input.dataVersion !== 'string' || !input.dataVersion.trim() ||
      !['league-start', 'trade', 'any'].includes(input.mode))
    return empty('progression game, data version, or acquisition mode is unsupported');
  if (!(GUIDE_SCOPES as readonly string[]).includes(input.scope))
    return empty('unsupported progression scope');
  if (!adapter || typeof adapter !== 'object' || Array.isArray(adapter) ||
      !['bindCheckpoint', 'verifyScopeObligation', 'normalizeState', 'checkPrecondition', 'applyAction', 'checkPlayable', 'checkPostcondition']
        .every((key) => typeof (adapter as unknown as Record<string, unknown>)[key] === 'function'))
    return empty('progression adapter is malformed');
  const isState = (state: unknown): state is ProgressionState => !!state && typeof state === 'object' &&
    !Array.isArray(state) &&
    !!(state as ProgressionState).fields && typeof (state as ProgressionState).fields === 'object' &&
    !Array.isArray((state as ProgressionState).fields) &&
    Object.values((state as ProgressionState).fields).every(validPredicateValue);
  const stringArray = (value: unknown): value is readonly string[] =>
    Array.isArray(value) && value.every((part) => typeof part === 'string');
  if (!checkpoints.every((c) => !!c && typeof c === 'object' && !Array.isArray(c) &&
      typeof c.id === 'string' && !!c.id.trim() && typeof c.phase === 'string' && !!c.phase.trim() &&
      Number.isSafeInteger(c.order) && c.order > 0 &&
      isState(c.state) && (c.obligations === undefined || stringArray(c.obligations)) &&
      (c.measurementRequired === undefined || typeof c.measurementRequired === 'boolean')))
    return empty('checkpoints contain a malformed record');
  if (!paths.every((p) => !!p && typeof p === 'object' && !Array.isArray(p) &&
      typeof p.id === 'string' && typeof p.from === 'string' && typeof p.to === 'string' &&
      typeof p.required === 'boolean' &&
      (p.allowNoRoute === undefined || typeof p.allowNoRoute === 'boolean') &&
      (p.condition === undefined || (typeof p.condition === 'object' && p.condition !== null)) &&
      (p.fallbackIds === undefined || stringArray(p.fallbackIds)) &&
      Array.isArray(p.actions) && p.actions.every((raw: unknown) => {
        const a = raw as ProgressionAction | null;
        return !!a && typeof a === 'object' && !Array.isArray(a) &&
        typeof a.id === 'string' && stringArray(a.changes) && stringArray(a.preconditions) &&
         stringArray(a.postconditions) && typeof a.evidence === 'string' &&
        typeof a.atomicity === 'string' && (a.availability === undefined ||
          (!!a.availability && typeof a.availability === 'object' &&
            typeof a.availability.classification === 'string' &&
            typeof a.availability.source === 'string' &&
            typeof a.availability.gameVersion === 'string' &&
            typeof a.availability.mode === 'string' &&
            typeof a.availability.claim === 'string' &&
            Array.isArray(a.availability.prerequisites) &&
            a.availability.prerequisites.every((claim: unknown) => typeof claim === 'string')));
      })))
    return empty('paths contain a malformed record or action');
  if (!registry || registry.version !== 1 || registry.game !== input.game ||
      registry.dataVersion !== input.dataVersion)
    return { errors: ['scope registry does not match the game/data version'], obligations: [], covered: [], evidence: [], uncertainties: [] };
  if (!registry.scopes || typeof registry.scopes !== 'object' || Array.isArray(registry.scopes))
    return empty('scope registry contains malformed scopes');
  const checkpointIdsValid = unique(checkpoints.map((c) => c.id)) && checkpoints.every((c) => !!c.id.trim());
  const pathIdsValid = unique(paths.map((p) => p.id)) && paths.every((p) => !!p.id.trim());
  const actionIds = paths.flatMap((p) => p.actions.map((a: ProgressionAction) => a.id));
  const actionIdsValid = unique(actionIds) && actionIds.every((id) => !!id.trim());
  if (!checkpointIdsValid) errors.push('checkpoint ids must be non-empty and unique');
  if (!pathIdsValid) errors.push('path ids must be non-empty and unique');
  if (!actionIdsValid) errors.push('action ids must be non-empty and globally unique');
  if (!checkpointIdsValid || !pathIdsValid || !actionIdsValid)
    return { errors, obligations: [], covered: [], evidence: [], uncertainties: [] };
  const checkpointById = new Map(checkpoints.map((c) => [c.id, c]));
  const pathById = new Map(paths.map((p) => [p.id, p]));
  const validActions = new Set<string>();
  const actionEffects = new Map<string, Set<string>>();

  if (input.scope === 'single-state' && (checkpoints.length !== 1 || paths.length !== 0))
    errors.push('single-state scope requires exactly one checkpoint and no transitions');
  const rules = registry.scopes[input.scope];
  if (!Array.isArray(rules))
    return { errors: [`no reviewed scope registry for "${input.scope}"`], obligations: [], covered: [], evidence: [], uncertainties: [] };
  const validApplicabilities = ['always', 'campaign', 'endgame', 'campaign-to-endgame'];
  if (rules.some((rule) => !rule || typeof rule !== 'object' || Array.isArray(rule) ||
      typeof rule.key !== 'string' || !rule.key.trim() ||
      typeof rule.phase !== 'string' || !rule.phase.trim() ||
      typeof rule.required !== 'boolean' ||
      typeof rule.source !== 'string' || !rule.source.trim() ||
      !validApplicabilities.includes(rule.applicability)))
    return { errors: ['scope registry contains a malformed obligation'], obligations: [], covered: [], evidence: [], uncertainties: [] };
  if (!checkpoints.length) errors.push('at least one checkpoint is required');
  for (let i = 1; i < checkpoints.length; i++) {
    if (checkpoints[i]!.order <= checkpoints[i - 1]!.order) {
      errors.push('checkpoints must be in strictly increasing authored order'); break;
    }
  }
  const evidenceContext = {
    buildId: input.buildId,
    game: input.game,
    dataVersion: input.dataVersion,
    scope: input.scope,
  };
  const normalizedCheckpoints = new Map<string, ProgressionState>();
  for (const checkpoint of checkpoints) {
    const normalized = adapter.normalizeState(checkpoint.state);
    if (isState(normalized)) normalizedCheckpoints.set(checkpoint.id, normalized);
    else errors.push(`checkpoint "${checkpoint.id}" state normalization is unsupported`);
    const checkpointPlayable = isState(normalized) ? adapter.checkPlayable(normalized) : false;
    if (checkpointPlayable === false)
      errors.push(`checkpoint "${checkpoint.id}" is failed or unsupported as playable`);
    else if (checkpointPlayable === undefined) {
      if (adapter.unknownPolicy !== 'report') errors.push(`checkpoint "${checkpoint.id}" is failed or unsupported as playable`);
      else uncertainties.push({
        id: `checkpoint:${checkpoint.id}:playability`,
        claim: `Live playability of checkpoint "${checkpoint.id}" is not established by available evidence.`,
        source: 'specialist adapter',
        fallback: 'Apply only the skills, equipment, and points actually available in game.',
        checkpointId: checkpoint.id,
      });
    }
    const binding = adapter.bindCheckpoint(checkpoint, evidenceContext);
    if (!binding || typeof binding !== 'object' || Array.isArray(binding) ||
        binding.buildId !== input.buildId ||
        binding.checkpointId !== checkpoint.id || binding.game !== input.game ||
        binding.dataVersion !== input.dataVersion || !isState(binding.state) ||
        typeof binding.source !== 'string' || !binding.source.trim() ||
        binding.phase !== checkpoint.phase ||
        !binding.phaseEvidence || typeof binding.phaseEvidence !== 'object' ||
        Array.isArray(binding.phaseEvidence) || binding.phaseEvidence.status !== 'supported' ||
        typeof binding.phaseEvidence.source !== 'string' || !binding.phaseEvidence.source.trim() ||
        typeof binding.phaseEvidence.reference !== 'string' || !binding.phaseEvidence.reference.trim() ||
        binding.phaseEvidence.gameVersion !== input.dataVersion ||
        binding.phaseEvidence.buildId !== input.buildId ||
        binding.phaseEvidence.checkpointId !== checkpoint.id ||
        binding.phaseEvidence.game !== input.game ||
        binding.phaseEvidence.dataVersion !== input.dataVersion ||
        binding.phaseEvidence.scope !== input.scope ||
        !binding.references || typeof binding.references !== 'object' || Array.isArray(binding.references) ||
        typeof binding.references.tree !== 'string' || !binding.references.tree.trim() ||
        typeof binding.references.loadout !== 'string' || !binding.references.loadout.trim() ||
        (checkpoint.measurementRequired &&
          (typeof binding.references.measurement !== 'string' || !binding.references.measurement.trim()))) {
      errors.push(`checkpoint "${checkpoint.id}" binding evidence is missing, unsupported, or mismatched`);
      continue;
    }
    evidenceRecords.push(
      { checkpointId: checkpoint.id, game: input.game, dataVersion: input.dataVersion,
        buildId: input.buildId, kind: 'phase', source: binding.phaseEvidence.source, reference: binding.phaseEvidence.reference },
      { checkpointId: checkpoint.id, game: input.game, dataVersion: input.dataVersion,
        buildId: input.buildId, kind: 'tree', source: binding.source, reference: binding.references.tree },
      { checkpointId: checkpoint.id, game: input.game, dataVersion: input.dataVersion,
        buildId: input.buildId, kind: 'loadout', source: binding.source, reference: binding.references.loadout },
    );
    if (binding.references.measurement)
      evidenceRecords.push({
        checkpointId: checkpoint.id,
        buildId: input.buildId,
        game: input.game,
        dataVersion: input.dataVersion,
        kind: 'measurement',
        source: binding.source,
        reference: binding.references.measurement,
    });
    const boundState = adapter.normalizeState(binding.state);
    if (!isState(normalized) || !isState(boundState) || !same(normalized.fields, boundState.fields))
      errors.push(`checkpoint "${checkpoint.id}" authored state contradicts its bound specialist state`);
  }

  const activeRules = (rules ?? []).filter((r) => r.required && applicable(input.scope, r.applicability));
  const registryKeys = (rules ?? []).map((r) => r.key);
  const allRegistryKeys = new Set(registryKeys);
  if (!unique(registryKeys) || registryKeys.some((k) => !k.trim()))
    errors.push('registry obligation keys must be non-empty and unique');
  for (const r of activeRules) {
    obligations.push({ key: `scope:${r.key}`, kind: 'scope' });
    const cp = checkpoints.find((c) => c.phase === r.phase && c.obligations?.includes(r.key));
    if (!cp) errors.push(`missing scope obligation "${r.key}" in phase "${r.phase}"`);
    else {
      const evidence = adapter.verifyScopeObligation(cp, r, evidenceContext);
      if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence) ||
          evidence.status !== 'supported' ||
          typeof evidence.source !== 'string' || !evidence.source.trim() ||
          typeof evidence.reference !== 'string' || !evidence.reference.trim() ||
          evidence.gameVersion !== input.dataVersion ||
          evidence.buildId !== input.buildId ||
          evidence.checkpointId !== cp.id ||
          evidence.game !== input.game ||
          evidence.dataVersion !== input.dataVersion ||
          evidence.scope !== input.scope ||
          evidence.obligationKey !== r.key)
        errors.push(`scope obligation "${r.key}" has unsupported or mismatched checkpoint evidence`);
      else {
        evidenceRecords.push({
          buildId: input.buildId,
          checkpointId: cp.id,
          game: input.game,
          dataVersion: input.dataVersion,
          kind: 'scope-obligation',
          source: evidence.source,
          reference: evidence.reference,
          obligationKey: r.key,
        });
        covered.add(`scope:${r.key}`);
      }
    }
  }
  for (const checkpoint of checkpoints) {
    const labels = checkpoint.obligations ?? [];
    if (!unique(labels)) errors.push(`checkpoint "${checkpoint.id}" repeats an obligation label`);
    for (const label of labels)
      if (!allRegistryKeys.has(label))
        errors.push(`checkpoint "${checkpoint.id}" has unknown scope obligation "${label}"`);
  }
  const obligationOwners = new Map<string, number>();
  for (const checkpoint of checkpoints)
    for (const label of checkpoint.obligations ?? [])
      obligationOwners.set(label, (obligationOwners.get(label) ?? 0) + 1);
  for (const [label, count] of obligationOwners)
    if (count > 1) errors.push(`scope obligation "${label}" is assigned more than once`);

  const adjacency = new Map<string, ProgressionPath[]>();
  const predicateSelections = new Map<string, boolean | undefined>();
  for (const path of paths) {
    const from = checkpointById.get(path.from), to = checkpointById.get(path.to);
    if (!from || !to) { errors.push(`path "${path.id}" references an unknown checkpoint`); continue; }
    if (from.order >= to.order) errors.push(`path "${path.id}" does not move forward`);
    const edges = adjacency.get(path.from) ?? [];
    edges.push(path); adjacency.set(path.from, edges);
  }
  for (const path of paths) {
    const source = checkpointById.get(path.from), destination = checkpointById.get(path.to);
    if (!source || !destination) continue;
    const sourceState = normalizedCheckpoints.get(source.id) ?? source.state;
    const destinationState = normalizedCheckpoints.get(destination.id) ?? destination.state;
    const pathDelta = [...new Set([...Object.keys(sourceState.fields), ...Object.keys(destinationState.fields)])]
      .filter((key) => !same(sourceState.fields[key], destinationState.fields[key]));
    for (const key of pathDelta)
      obligations.push({ key: `delta:${path.id}:${key}`, kind: 'state-delta', checkpointId: destination.id });
    if (path.actions.length === 0) errors.push(`path "${path.id}" must contain an ordered action`);
    const siblings = paths.filter((p) => p.from === path.from);
    if (siblings.length > 1 && siblings.some((p) => !p.condition))
      errors.push(`route group from "${path.from}" requires a structured predicate on every route`);
    if (path.condition && !validPredicate(path.condition))
      errors.push(`path "${path.id}" has an invalid structured predicate`);
    let state = normalizedCheckpoints.get(source.id) ?? source.state;
    for (const action of path.actions) {
      obligations.push({ key: `action:${action.id}`, kind: 'state-delta', actionId: action.id });
      let actionValid = true;
      if (!unique(action.changes) || !action.changes.length)
        { errors.push(`action "${action.id}" needs unique changed fields`); actionValid = false; }
      if (action.evidence !== 'supported') {
        if (action.evidence === 'unsupported' && action.availability?.classification === 'D' &&
            action.availability.claim.trim() && action.availability.source.trim() &&
            action.availability.prerequisites.length > 0) {
          uncertainties.push({
            id: `action:${action.id}:availability`,
            claim: action.availability.claim,
            source: action.availability?.source ?? 'unavailable availability evidence',
            fallback: action.availability.prerequisites.join(' '),
            actionId: action.id,
          });
        } else {
          errors.push(`action "${action.id}" evidence is ${action.evidence}`);
          actionValid = false;
        }
      }
      if (!validAvailability(action.availability, input.mode, input.dataVersion)) {
        errors.push(`action "${action.id}" has unsupported mandatory availability evidence`); actionValid = false;
      }
      if (action.availability?.classification === 'D' && action.evidence === 'supported') {
        errors.push(`action "${action.id}" marks unknown availability as supported`);
        actionValid = false;
      }
      for (const condition of action.preconditions) {
        const conditionResult = adapter.checkPrecondition(condition, state);
        if (conditionResult === false) {
          errors.push(`action "${action.id}" precondition is failed or unsupported: ${condition}`); actionValid = false;
        } else if (conditionResult === undefined) {
          if (adapter.unknownPolicy !== 'report') {
            errors.push(`action "${action.id}" precondition is failed or unsupported: ${condition}`);
            actionValid = false;
          } else uncertainties.push({
            id: `action:${action.id}:precondition:${condition}`,
            claim: condition,
            source: action.availability?.source ?? 'unavailable availability evidence',
            fallback: 'Check the condition in game before taking this action.',
            actionId: action.id,
          });
        }
      }
      if (action.availability?.classification === 'B' &&
          (!Array.isArray(action.availability.prerequisites) ||
           action.availability.prerequisites.some((claim: string) =>
             !action.preconditions.includes(claim) || adapter.checkPrecondition(claim, state) !== true))) {
        errors.push(`action "${action.id}" Class B prerequisite is absent or unmet`);
        actionValid = false;
      }
      const derived = adapter.applyAction(action, state);
      if (!derived) { errors.push(`action "${action.id}" effects are unsupported`); continue; }
      const result = adapter.normalizeState(derived.state);
      if (!result) { errors.push(`action "${action.id}" result normalization is unsupported`); continue; }
      if (derived.atomicity !== action.atomicity)
        { errors.push(`action "${action.id}" atomicity is unsupported or mismatched`); actionValid = false; }
      const keys = new Set([...Object.keys(state.fields), ...Object.keys(result.fields)]);
      const actual = [...keys].filter((key) => !same(state.fields[key], result.fields[key]));
      actionEffects.set(action.id, new Set(actual));
      if (actual.some((key) => !action.changes.includes(key)) ||
           action.changes.some((key: string) => !actual.includes(key)))
         { errors.push(`action "${action.id}" declared changes do not match derived effects`); actionValid = false; }
      for (const condition of action.postconditions) {
        const conditionResult = adapter.checkPostcondition(condition, result);
        if (conditionResult === false) {
          errors.push(`action "${action.id}" postcondition is failed or unsupported: ${condition}`); actionValid = false;
        } else if (conditionResult === undefined) {
          if (adapter.unknownPolicy !== 'report') {
            errors.push(`action "${action.id}" postcondition is failed or unsupported: ${condition}`);
            actionValid = false;
          } else uncertainties.push({
            id: `action:${action.id}:postcondition:${condition}`,
            claim: condition,
            source: action.availability.source,
            fallback: 'Confirm the resulting state in game before continuing.',
            actionId: action.id,
          });
        }
      }
      const playable = adapter.checkPlayable(result);
      if (playable === false) {
        errors.push(`action "${action.id}" intermediate state is failed or unsupported`); actionValid = false;
      } else if (playable === undefined) {
        if (adapter.unknownPolicy !== 'report') {
          errors.push(`action "${action.id}" intermediate state is failed or unsupported`);
          actionValid = false;
        } else uncertainties.push({
          id: `action:${action.id}:playability`,
          claim: `Live playability after action "${action.id}" is not established.`,
          source: action.availability?.source ?? 'unavailable availability evidence',
          fallback: 'Use only currently available components; keep the prior playable setup until requirements are met.',
          actionId: action.id,
        });
      }
      if (actionValid) validActions.add(action.id);
      state = result;
    }
    if (!same(state.fields, normalizedCheckpoints.get(destination.id)?.fields))
      errors.push(`path "${path.id}" derived result does not match destination checkpoint`);
    for (const id of path.fallbackIds ?? []) {
      const fallback = pathById.get(id);
      if (!fallback || fallback.from !== path.from || fallback.to !== path.to ||
          !fallback.condition || !fallback.actions.length)
        errors.push(`fallback "${id}" for "${path.id}" is not a complete conditioned path`);
    }
  }

  for (const [fromId, edges] of adjacency) {
    const source = checkpointById.get(fromId);
    if (!source) continue;
    const optional = edges.every((edge) => !edge.required);
    if (optional && edges.some((edge) => !edge.allowNoRoute))
      errors.push(`optional route group from "${fromId}" must explicitly allow no route`);
    if (new Set(edges.map((edge) => edge.allowNoRoute ?? false)).size > 1)
      errors.push(`route group from "${fromId}" has ambiguous no-route policy`);
    const state = normalizedCheckpoints.get(fromId);
    const evaluated = edges.map((edge) => ({
      edge,
      selected: edge.condition && state ? evaluatePredicate(edge.condition, state) : edge.condition ? undefined : true,
    }));
    for (const { edge, selected } of evaluated) predicateSelections.set(edge.id, selected);
    for (const primary of edges.filter((edge) => edge.fallbackIds?.length)) {
      for (const fallbackId of primary.fallbackIds ?? []) {
        const fallback = pathById.get(fallbackId);
        const primarySelected = evaluated.find(({ edge }) => edge.id === primary.id)?.selected;
        const fallbackSelected = evaluated.find(({ edge }) => edge.id === fallbackId)?.selected;
        if (!fallback || fallback.from !== primary.from || fallback.to !== primary.to ||
            !primary.required || !fallback.required || !fallback.condition ||
            !same(fallback.condition, { op: 'not', predicate: primary.condition }) ||
            !fallback.actions.length || primarySelected === undefined || fallbackSelected === undefined ||
            primarySelected === fallbackSelected)
          errors.push(`fallback "${fallbackId}" for "${primary.id}" is not a deterministic required complement`);
      }
    }
    if (evaluated.some(({ selected }) => selected === undefined))
      errors.push(`route predicates from "${fromId}" are unsupported`);
    if (evaluated.filter(({ selected }) => selected === true).length > 1)
      errors.push(`route predicates from "${fromId}" overlap`);
    const selected = evaluated.filter(({ selected }) => selected === true);
    if (edges.some((edge) => edge.required) &&
        (!selected.some(({ edge }) => edge.required) || selected.some(({ edge }) => !edge.required)))
      errors.push(`required route group from "${fromId}" has no selected route that is required`);
  }

  const start = checkpoints[0];
  const selectedAdjacency = new Map<string, ProgressionPath[]>();
  for (const [fromId, edges] of adjacency) {
    const state = normalizedCheckpoints.get(fromId);
    if (!state) continue;
    const selected = edges.filter((edge) => predicateSelections.get(edge.id) === true);
    if (selected.length) selectedAdjacency.set(fromId, selected);
  }
  const reachable = new Set<string>();
  if (start) {
    const queue = [start.id]; reachable.add(start.id);
    while (queue.length) for (const edge of selectedAdjacency.get(queue.shift()!) ?? [])
      if (!reachable.has(edge.to)) { reachable.add(edge.to); queue.push(edge.to); }
  }
  const endpoint = checkpoints.at(-1);
  const canReachEndpoint = new Set<string>(endpoint ? [endpoint.id] : []);
  if (input.scope !== 'single-state' && start && endpoint && !reachable.has(endpoint.id))
    errors.push('no connected entry-to-endpoint route');
  if (endpoint) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const [fromId, edges] of selectedAdjacency) {
        if (!canReachEndpoint.has(fromId) && edges.some((edge) => canReachEndpoint.has(edge.to))) {
          canReachEndpoint.add(fromId);
          changed = true;
        }
      }
    }
    for (const id of input.scope === 'single-state' ? [] : reachable) {
      if (!canReachEndpoint.has(id))
        errors.push(`reachable route from "${id}" cannot converge to scope endpoint "${endpoint.id}"`);
      if (id !== endpoint.id && !(selectedAdjacency.get(id)?.length))
        errors.push(`reachable route from "${id}" has no continuation to scope endpoint "${endpoint.id}"`);
    }
  }
  for (const path of paths) {
    const from = checkpointById.get(path.from), to = checkpointById.get(path.to);
    if (!from || !to || !reachable.has(from.id) ||
        !selectedAdjacency.get(from.id)?.includes(path)) continue;
    for (const skipped of checkpoints.filter((cp) => cp.order > from.order && cp.order < to.order)) {
      const mandatory = activeRules.some((rule) =>
        rule.phase === skipped.phase && skipped.obligations?.includes(rule.key));
      if (mandatory) errors.push(`path "${path.id}" skips mandatory checkpoint "${skipped.id}"`);
    }
  }
  const coveredPaths = new Set<string>();
  for (const path of paths) {
    const from = checkpointById.get(path.from), to = checkpointById.get(path.to);
    if (!from || !to || predicateSelections.get(path.id) !== true ||
        !reachable.has(from.id) || !canReachEndpoint.has(from.id) ||
        !canReachEndpoint.has(to.id)) continue;
    const source = normalizedCheckpoints.get(path.from);
    if (!source) continue;
    const destination = normalizedCheckpoints.get(path.to);
    if (!destination) continue;
    const delta: string[] = [...new Set([...Object.keys(source.fields), ...Object.keys(destination.fields)])]
      .filter((key) => !same(source.fields[key], destination.fields[key]));
    for (const key of delta) {
      const obligation = `delta:${path.id}:${key}`;
      if (path.actions.some((action: ProgressionAction) =>
          validActions.has(action.id) && actionEffects.get(action.id)?.has(key)))
        coveredPaths.add(obligation);
      else errors.push(`unmapped state delta "${key}" on path "${path.id}"`);
    }
  }
  for (const r of activeRules) {
    const cp = checkpoints.find((c) => c.phase === r.phase && c.obligations?.includes(r.key));
    if (input.scope !== 'single-state' && cp && (!reachable.has(cp.id) || !endpoint || !reachable.has(endpoint.id)))
      errors.push(`scope obligation "${r.key}" is not on a connected entry-to-endpoint route`);
  }
  for (const actionId of validActions) covered.add(`action:${actionId}`);
  if (errors.length === 0) for (const obligation of coveredPaths) covered.add(obligation);
  return {
    errors,
    obligations,
    covered: errors.length ? [] : [...covered].sort(),
    evidence: errors.length ? [] : evidenceRecords,
    uncertainties,
  };
}

/** Runtime boundary: malformed seeds, adapters or specialist callbacks fail closed. */
export function validateProgression(input: ProgressionInput): ProgressionResult {
  try {
    return validateProgressionInternal(input);
  } catch {
    return {
      errors: ['progression input or specialist evidence capability threw during validation'],
      obligations: [],
      covered: [],
      evidence: [],
      uncertainties: [],
    };
  }
}

/** Class C evidence is trade-only; unsupported evidence is classified D. */
export function classifyAvailability(
  evidence: AvailabilityEvidence | undefined, mode: AcquisitionMode, gameVersion: string,
): AvailabilityClass {
  if (!evidence || !validAvailability(evidence, mode, gameVersion)) return 'D';
  return evidence.classification;
}
