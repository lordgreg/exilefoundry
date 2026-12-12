import type { GameId } from './types.ts';

/**
 * Evidence recorded for a filter capability. The order is weakest to
 * strongest, and `unverified` is explicit so a missing observation can never be
 * mistaken for support.
 *
 * - `unverified` — no PoE 2-specific evidence.
 * - `documented` — named by the official docs or a real pinned PoE 2 filter.
 * - `parser-accepted` — the target client loaded a filter that used it.
 * - `matching-verified` — a recorded control item produced the expected result.
 * - `target-verified` — verified on the declared game target (the A01 client for
 *   PoE 2, the shipped PoE 1 implementation for PoE 1).
 */
export type EvidenceState =
  | 'unverified'
  | 'documented'
  | 'parser-accepted'
  | 'matching-verified'
  | 'target-verified';

/**
 * Effective state. The evidence states all mean "not enabled". Only
 * `beta-enabled` and `production-enabled` allow a capability to be used.
 */
export type CapabilityState =
  | EvidenceState
  | 'beta-enabled'
  | 'production-enabled';

/** A filter condition or behavior the emitter can choose to use. */
export type CapabilityId =
  | 'class'
  | 'basetype'
  | 'map-tier'
  | 'operators'
  | 'show-hide'
  | 'continue'
  | 'styling'
  | 'sockets'
  | 'linked-sockets'
  | 'socket-group'
  | 'quality'
  | 'stack-size'
  | 'rarity'
  | 'area-level'
  | 'item-level'
  | 'gem-level'
  | 'base-armour'
  | 'base-evasion'
  | 'base-energy-shield'
  | 'unknown-name-rejection';

export const CAPABILITY_IDS: readonly CapabilityId[] = Object.freeze([
  'class',
  'basetype',
  'map-tier',
  'operators',
  'show-hide',
  'continue',
  'styling',
  'sockets',
  'linked-sockets',
  'socket-group',
  'quality',
  'stack-size',
  'rarity',
  'area-level',
  'item-level',
  'gem-level',
  'base-armour',
  'base-evasion',
  'base-energy-shield',
  'unknown-name-rejection',
]);

/**
 * The release and data identifiers a capability was verified against. The
 * client and data export are paired validation inputs, not a proven release
 * equivalence.
 */
export interface CapabilityTarget {
  id: string;
  steamApp: string;
  steamBuildId: string;
  clientTag: string;
  engineRevision: string;
  dataSource: string;
  dataCommit: string;
  dataExport: string;
  releaseEquivalenceProven: boolean;
}

export interface Capability {
  /** Effective state. Non-enabled states repeat the recorded evidence. */
  state: CapabilityState;
  evidence: EvidenceState;
  /** What was observed, including the limits of the observation. */
  note: string;
  /** Required for `beta-enabled`; must read as an assumption, not a result. */
  assumption?: string;
}

export interface GameCapabilityContract {
  game: GameId;
  /** Present when validation has a named release reference. */
  target: CapabilityTarget | null;
  capabilities: Readonly<Record<CapabilityId, Capability>>;
}

export type CapabilityChannel = 'beta' | 'production';

/**
 * The beta validation reference recorded in #91 A01. Do not describe the
 * client tag and RePoE export as the same release.
 */
export const POE2_TARGET: Readonly<CapabilityTarget> = Object.freeze({
  id: 'poe2-unknown-1.0.0.2.4',
  steamApp: '2694490',
  // The 1.0 export records the RePoE data version; the Steam build, client tag
  // and engine revision were not published with it, so they stay unknown.
  steamBuildId: 'unknown',
  clientTag: 'unknown',
  engineRevision: 'unknown',
  dataSource: 'repoe-fork/poe2',
  dataCommit: '9f756c1867074254dee86eeb2b1c000653d588ba',
  dataExport: '1.0.0.2.4',
  releaseEquivalenceProven: false,
});

function recorded(state: EvidenceState, note: string): Capability {
  return Object.freeze({ state, evidence: state, note });
}

/** Beta is an assumption: a target-verified capability can never take it. */
function beta(
  evidence: Exclude<EvidenceState, 'target-verified'>,
  note: string,
  assumption: string,
): Capability {
  return Object.freeze({ state: 'beta-enabled', evidence, note, assumption });
}

function production(note: string): Capability {
  return Object.freeze({
    state: 'production-enabled',
    evidence: 'target-verified',
    note,
  });
}

/**
 * PoE 1 is the shipped implementation. Production use is expected; the
 * compatibility baseline pins the emitted bytes for fixed inputs.
 */
const POE1_CAPABILITIES: Readonly<Record<CapabilityId, Capability>> =
  Object.freeze(
    Object.fromEntries(
      CAPABILITY_IDS.map((id) => [
        id,
        production(
          'Shipped PoE 1 behavior, pinned by src/compatibility/poe1-baseline.json.',
        ),
      ]),
    ) as Record<CapabilityId, Capability>,
  );

/**
 * PoE 2 remains pre-production. `beta-enabled` records the owner decision in
 * #91 A02: the capability may ship in beta with a visible assumption notice.
 * Nothing here is production-enabled.
 */
const POE2_CAPABILITIES: Readonly<Record<CapabilityId, Capability>> =
  Object.freeze({
    class: recorded(
      'target-verified',
      'Class == "Waystones" matched a Tier 1 Waystone on the target client. Other class values are not exhaustively tested.',
    ),
    basetype: recorded(
      'target-verified',
      'BaseType == "Gold" matched a dropped Gold item on the target client. The full name registry is validated separately before publication.',
    ),
    'map-tier': beta(
      'matching-verified',
      'WaystoneTier <= 14 produced the expected fallback on a Tier 1 Waystone. The documented >= 15 path is untested.',
      'Tier 15+ WaystoneTier emission is assumed; only <= 14 was matched.',
    ),
    operators: beta(
      'matching-verified',
      '== and <= matched on the target client. >= was parser-accepted but not matched; =, !, !=, < and > are not established.',
      'Only == and <= were matched. >= is assumed from the documentation and a real filter; the other operators are unsupported.',
    ),
    'show-hide': beta(
      'matching-verified',
      'Hide matched on a Tier 1 Waystone. Show for tier 15+ was not exercised.',
      'Show is assumed; only Hide was observed on the target client.',
    ),
    continue: beta(
      'parser-accepted',
      'The probe loaded and the following rule style matched a Tier 1 Waystone, which does not exercise the Continue path.',
      'Continue is assumed: the rule loaded, but progress to the next rule needs tier 15+ and was not matched.',
    ),
    styling: recorded(
      'target-verified',
      'All seven styling actions were observed on a Tier 1 Waystone on the target client.',
    ),
    sockets: beta(
      'parser-accepted',
      'The sockets probe loaded. No matching item was available.',
      'Sockets is assumed: load only, no positive match.',
    ),
    'linked-sockets': beta(
      'parser-accepted',
      'The linked-sockets probe loaded. No positive match was possible, and the PoE 2 socket model differs from PoE 1.',
      'LinkedSockets is the weakest assumption: load only, no positive match, and the PoE 2 socket model differs from PoE 1.',
    ),
    'socket-group': recorded(
      'unverified',
      'No PoE 2-specific evidence. It must stay disabled.',
    ),
    quality: beta(
      'parser-accepted',
      'The quality probe loaded. No matching item was available.',
      'Quality is assumed: load only, no positive match.',
    ),
    'stack-size': beta(
      'parser-accepted',
      'The stack-size probe loaded. No matching item was available.',
      'StackSize is assumed: load only, no positive match.',
    ),
    rarity: beta(
      'documented',
      'Rarity appears in the public FilterBlade PoE 2 campaign reference and official filter documentation.',
      'Rarity is assumed: documented syntax, no recorded target-client match.',
    ),
    'area-level': beta(
      'documented',
      'AreaLevel appears in the public FilterBlade PoE 2 campaign reference and official filter documentation.',
      'AreaLevel is assumed: documented syntax, no recorded target-client match.',
    ),
    'item-level': beta(
      'documented',
      'ItemLevel appears in the public FilterBlade PoE 2 campaign reference and official filter documentation.',
      'ItemLevel is assumed: documented syntax, no recorded target-client match.',
    ),
    'gem-level': beta(
      'documented',
      'GemLevel appears in the public FilterBlade PoE 2 campaign reference and official filter documentation.',
      'GemLevel is assumed: documented syntax, no recorded target-client match.',
    ),
    'base-armour': beta(
      'documented',
      'BaseArmour appears in the public FilterBlade PoE 2 campaign reference.',
      'BaseArmour is assumed: documented syntax, no recorded target-client match.',
    ),
    'base-evasion': beta(
      'documented',
      'BaseEvasion appears in the public FilterBlade PoE 2 campaign reference.',
      'BaseEvasion is assumed: documented syntax, no recorded target-client match.',
    ),
    'base-energy-shield': beta(
      'documented',
      'BaseEnergyShield appears in the public FilterBlade PoE 2 campaign reference.',
      'BaseEnergyShield is assumed: documented syntax, no recorded target-client match.',
    ),
    'unknown-name-rejection': recorded(
      'target-verified',
      'The target client rejected unknown Class and BaseType values at load, so unknown names must fail closed.',
    ),
  });

const POE1_CONTRACT: GameCapabilityContract = Object.freeze({
  game: 'poe1',
  target: null,
  capabilities: POE1_CAPABILITIES,
});

const POE2_CONTRACT: GameCapabilityContract = Object.freeze({
  game: 'poe2',
  target: POE2_TARGET,
  capabilities: POE2_CAPABILITIES,
});

/** The contract for one game. It never falls back to another game's matrix. */
export function getGameCapabilityContract(gameId: GameId): GameCapabilityContract {
  switch (gameId) {
    case 'poe1':
      return POE1_CONTRACT;
    case 'poe2':
      return POE2_CONTRACT;
    default:
      throw new Error(`No capability contract for "${String(gameId)}"`);
  }
}

/** A capability is usable on a channel only when its effective state allows it. */
export function isCapabilityEnabled(
  state: CapabilityState,
  channel: CapabilityChannel,
): boolean {
  if (channel === 'production') return state === 'production-enabled';
  return state === 'beta-enabled' || state === 'production-enabled';
}
