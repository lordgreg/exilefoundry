import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  POE2_POB_COMMIT,
  selectVerifiedPoe2Builds,
  type Poe2BuildArtifact,
  type Poe2BuildIndex,
} from './catalogue.ts';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const patchHash = 'b'.repeat(64);

const artifact = (
  patch = '0.5.0',
  className = 'Ranger',
  measuredPatchHash = patchHash,
): Poe2BuildArtifact => {
  const checkpoint = {
    id: 'campaign', allocatedNodeIds: [1],
    weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [] }, { weaponSet: 2 as const, nodeIds: [] }],
    measurements: { life: 1 },
    inputSha256: 'a'.repeat(64),
    codeSha256: hash('AA'),
    pobCode: 'AA',
  };
  const facts = {
    seedSha256: 'abc',
    gameVersion: '0.5.0',
    pobCommit: POE2_POB_COMMIT,
    patchHash: measuredPatchHash,
    checkpoints: [checkpoint],
  };
  const oracleSha256 = hash(JSON.stringify(facts));
  const human = { reviewer: 'fixture reviewer', evidence: 'https://example.test/review', seedSha256: 'abc', oracleSha256 };
  return ({
  schemaVersion: 1,
  game: 'poe2',
  gameVersion: patch,
  lifecycle: 'production',
  id: 'example',
  name: 'Example',
  class: className,
  ascendancy: null,
  spirit: { enabled: false },
  charms: [],
  weaponSets: [{ set: 1, mainHand: null, offHand: null }],
  requirements: { attributes: [], resources: [] },
  skills: [{ name: 'Spark', supports: [], weaponSet: 1 }],
  equipment: [],
  progression: [{
    id: 'campaign', order: 1, kind: 'campaign', trigger: 'level', description: 'Step',
    expectedNodeIds: [1],
    expectedGemNames: ['Spark'],
    expectedEquipmentNames: ['Sapphire Ring'],
    respecEvidence: [{ nodeId: 1, reviewed: true, evidence: 'https://example.test/respec' }],
    expectedWeaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }],
    pobCode: 'AA',
  }],
  evidence: {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    pobCommit: POE2_POB_COMMIT,
    patchHash: measuredPatchHash,
    seedSha256: 'abc',
    status: 'verified',
    oracleSha256,
    review: human,
    ratings: ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'].map((axis) => ({
      ...human, axis, score: 3,
    })),
    checkpoints: [checkpoint],
  },
});
};

const index: Poe2BuildIndex = {
  game: 'poe2',
  gameVersion: '0.5.0',
  pobVersion: 'v0.23.1',
  pobCommit: POE2_POB_COMMIT,
  patchHash,
  builds: [{ id: 'example', file: 'example.json', seedSha256: 'abc' }],
};

describe('selectVerifiedPoe2Builds', () => {
  it('lists only artifacts matching the scoped pin and passing evidence', async () => {
    await expect(selectVerifiedPoe2Builds(index, { 'example.json': artifact() })).resolves.toMatchObject({
      builds: [expect.objectContaining({ id: 'example' })],
    });
  });

  it('keeps a verified sibling when another index entry is stale', async () => {
    const valid = { ...artifact(), id: 'valid-example' };
    const stale = { ...artifact(), evidence: { ...artifact().evidence, status: 'draft' } };
    const mixedIndex: Poe2BuildIndex = {
      ...index,
      builds: [
        { id: 'stale-example', file: 'stale-example.json', seedSha256: 'abc' },
        { id: 'valid-example', file: 'valid-example.json', seedSha256: 'abc' },
      ],
    };
    const result = await selectVerifiedPoe2Builds(mixedIndex, {
      'stale-example.json': stale,
      'valid-example.json': valid,
    });
    expect(result.builds.map(({ id }) => id)).toEqual(['valid-example']);
    expect(result.rejected).toHaveLength(1);
  });

  it.each([
    ['missing Spirit data', (() => { const value = artifact(); return { ...value, spirit: undefined }; })()],
    ['malformed charm data', (() => { const value = artifact(); return { ...value, charms: [{ slot: 0, item: '' }] }; })()],
    ['noninteger charm slot', (() => { const value = artifact(); return { ...value, charms: [{ slot: 1.5, item: 'Charm' }] }; })()],
    ['unknown equipment slot', (() => { const value = artifact(); return { ...value, equipment: [{ slot: 'flask1', item: 'Life Flask' }] }; })()],
    ['invalid equipment notes', (() => { const value = artifact(); return { ...value, equipment: [{ slot: 'helmet', item: 'Helmet', notes: 3 }] }; })()],
    ['malformed skill supports', (() => { const value = artifact(); return { ...value, skills: [{ name: 'Skill', supports: [3], weaponSet: 1 }] }; })()],
    ['malformed progression order', (() => {
      const value = artifact();
      return { ...value, progression: [{ ...value.progression[0], order: 0 }] };
    })()],
    ['unknown seed field', (() => { const value = artifact(); return { ...value, surprise: true }; })()],
    ['duplicate charm slots', (() => { const value = artifact(); return { ...value, charms: [{ slot: 1, item: 'Charm A' }, { slot: 1, item: 'Charm B' }] }; })()],
    ['duplicate weapon sets', (() => { const value = artifact(); return { ...value, weaponSets: [{ set: 1, mainHand: null, offHand: null }, { set: 1, mainHand: null, offHand: null }] }; })()],
    ['duplicate equipment slots', (() => { const value = artifact(); return { ...value, equipment: [{ slot: 'helmet', item: 'A' }, { slot: 'helmet', item: 'B' }] }; })()],
    ['invalid requirement name and amount', (() => {
      const value = artifact();
      return { ...value, requirements: { attributes: [{ attribute: 'willpower', amount: -1, appliesTo: '' }], resources: [] } };
    })()],
    ['malformed optional notes', (() => { const value = artifact(); return { ...value, spirit: { enabled: false, allocationNotes: 2 } }; })()],
    ['missing schema version', (() => { const value = artifact(); const { schemaVersion: _schemaVersion, ...withoutSchemaVersion } = value; return withoutSchemaVersion; })()],
    ['unsupported schema version', { ...artifact(), schemaVersion: 2 }],
    ['newer patch', artifact('0.5.5h')],
    ['unsupported class', artifact('0.5.0', 'Marauder')],
    ['draft state', { ...artifact(), evidence: { ...artifact().evidence, status: 'draft' } }],
    ['incomplete checkpoint', { ...artifact(), evidence: { ...artifact().evidence, checkpoints: [{ id: 'campaign' }] } }],
    ['altered metrics with stale digest', (() => {
      const value = artifact();
      const cp = { ...value.evidence.checkpoints[0], measurements: { life: 99 } };
      return { ...value, evidence: { ...value.evidence, checkpoints: [cp] } };
    })()],
    ['changed code with stale code digest', (() => {
      const value = artifact();
      const cp = { ...value.evidence.checkpoints[0], pobCode: 'different-code' };
      return { ...value, evidence: { ...value.evidence, checkpoints: [cp] } };
    })()],
  ])('delists %s', async (_label, value) => {
    const result = await selectVerifiedPoe2Builds(index, { 'example.json': value });
    expect(result.builds).toHaveLength(0);
    expect(result.rejected).toHaveLength(1);
  });

  it('rejects a catalogue pinned to another PoB tree', async () => {
    await expect(selectVerifiedPoe2Builds({ ...index, pobCommit: 'other' }, {}))
      .resolves.toMatchObject({ builds: [] });
  });

  it('delists artifacts measured against stale PoE 2 patch facts', async () => {
    const result = await selectVerifiedPoe2Builds(
      index,
      { 'example.json': artifact('0.5.0', 'Ranger', 'c'.repeat(64)) },
    );
    expect(result.builds).toHaveLength(0);
    expect(result.rejected).toHaveLength(1);
  });

  it('fails closed when browser digest support rejects', async () => {
    const unavailableDigest = async () => { throw new Error('crypto unavailable'); };
    const result = await selectVerifiedPoe2Builds(
      index,
      { 'example.json': artifact() },
      unavailableDigest,
    );
    expect(result.builds).toHaveLength(0);
    expect(result.rejected).toHaveLength(1);
  });
});
