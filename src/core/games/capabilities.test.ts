import { describe, expect, it } from 'vitest';
import {
  CAPABILITY_IDS,
  getGameCapabilityContract,
  isCapabilityEnabled,
  POE2_TARGET,
  type Capability,
  type EvidenceState,
} from './capabilities.ts';

const EVIDENCE_STATES: readonly EvidenceState[] = [
  'unverified',
  'documented',
  'parser-accepted',
  'matching-verified',
  'target-verified',
];

/**
 * Invariants that hold for every game, so a new contract cannot satisfy the
 * suite by being absent from one of the game-specific expectations below.
 */
function assertConsistent(capability: Capability): void {
  expect(EVIDENCE_STATES).toContain(capability.evidence);
  if (capability.state === 'production-enabled') {
    expect(capability.evidence).toBe('target-verified');
    expect(capability.assumption).toBeUndefined();
  }
  if (capability.state === 'beta-enabled') {
    expect(capability.assumption?.trim()).toBeTruthy();
    // Beta is an assumption, never a verification claim.
    expect(capability.evidence).not.toBe('target-verified');
  }
  if (
    capability.state !== 'beta-enabled' &&
    capability.state !== 'production-enabled'
  ) {
    expect(capability.state).toBe(capability.evidence);
    expect(capability.assumption).toBeUndefined();
  }
}

describe('game capability contract', () => {
  it('keeps every capability consistent and fail-closed', () => {
    for (const gameId of ['poe1', 'poe2'] as const) {
      const contract = getGameCapabilityContract(gameId);
      expect(Object.keys(contract.capabilities).sort()).toEqual(
        [...CAPABILITY_IDS].sort(),
      );
      for (const id of CAPABILITY_IDS) {
        const capability = contract.capabilities[id];
        if (!capability) throw new Error(`${gameId}/${id} is missing`);
        assertConsistent(capability);
      }
    }
  });

  it('records the full PoE 2 target without claiming equivalence', () => {
    const contract = getGameCapabilityContract('poe2');
    expect(contract.target).toBe(POE2_TARGET);
    expect(contract.target).toMatchObject({
      steamApp: '2694490',
      steamBuildId: 'unknown',
      clientTag: 'unknown',
      engineRevision: 'unknown',
      dataSource: 'repoe-fork/poe2',
      dataCommit: '9f756c1867074254dee86eeb2b1c000653d588ba',
      dataExport: '1.0.0.2.4',
      releaseEquivalenceProven: false,
    });
  });

  it('enables nothing in production for PoE 2', () => {
    const contract = getGameCapabilityContract('poe2');
    const enabled = CAPABILITY_IDS.filter(
      (id) => contract.capabilities[id]?.state === 'production-enabled',
    );
    expect(enabled).toEqual([]);
  });

  it('beta-enables exactly the owner-approved assumptions', () => {
    const contract = getGameCapabilityContract('poe2');
    const beta = CAPABILITY_IDS.filter(
      (id) => contract.capabilities[id]?.state === 'beta-enabled',
    ).sort();
    expect(beta).toEqual(
      [
        'area-level',
        'base-armour',
        'base-energy-shield',
        'base-evasion',
        'continue',
        'gem-level',
        'item-level',
        'linked-sockets',
        'map-tier',
        'operators',
        'quality',
        'rarity',
        'show-hide',
        'sockets',
        'stack-size',
      ].sort(),
    );
  });

  it('keeps target-verified capabilities disabled until a later decision', () => {
    const contract = getGameCapabilityContract('poe2');
    const verifiedButDisabled = CAPABILITY_IDS.filter(
      (id) => contract.capabilities[id]?.evidence === 'target-verified',
    ).sort();
    expect(verifiedButDisabled).toEqual(
      ['basetype', 'class', 'styling', 'unknown-name-rejection'].sort(),
    );
    for (const id of verifiedButDisabled) {
      expect(contract.capabilities[id]?.state).toBe('target-verified');
    }
  });

  it('fills the PoE 1 contract from shipped target-verified behavior', () => {
    const contract = getGameCapabilityContract('poe1');
    expect(contract.target).toBeNull();
    for (const id of CAPABILITY_IDS) {
      expect(contract.capabilities[id]?.state).toBe('production-enabled');
    }
  });

  it('allows beta only on the beta channel and production on both', () => {
    expect(isCapabilityEnabled('beta-enabled', 'beta')).toBe(true);
    expect(isCapabilityEnabled('beta-enabled', 'production')).toBe(false);
    expect(isCapabilityEnabled('production-enabled', 'beta')).toBe(true);
    expect(isCapabilityEnabled('production-enabled', 'production')).toBe(true);
    for (const state of EVIDENCE_STATES) {
      expect(isCapabilityEnabled(state, 'beta')).toBe(false);
      expect(isCapabilityEnabled(state, 'production')).toBe(false);
    }
  });
});
