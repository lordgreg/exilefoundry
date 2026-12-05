import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAscendancyAwardOrder, validateProgression } from './progression.mjs';
import { validateSourceStructure, contract } from './validate.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const tree = JSON.parse(await readFile(join(dir, 'fixtures/source-valid.json'), 'utf8'));
const source = validateSourceStructure(tree, {
  source: { ...contract.source, blobSha1: 'synthetic' },
  counts: { classes: 2, nodes: 5, rootEdges: 2 },
}).source;

const checkpoint = (id, nodes, overrides = {}) => ({
  id,
  kind: 'campaign',
  allocatedNodeIds: nodes,
  weaponSetAssignments: [
    { weaponSet: 1, nodeIds: nodes },
    { weaponSet: 2, nodeIds: [] },
  ],
  ...overrides,
});
const progression = (orderedCheckpoints) => ({ class: 'Witch', ascendancy: 'Witch3b', orderedCheckpoints });

test('validates checkpoints and preserves authored sequence order', () => {
  const result = validateProgression(progression([
    checkpoint('early', ['10']),
    checkpoint('later', ['10', '20']),
  ]), source);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.deepEqual(result.checkpoints.map(({ id }) => id), ['early', 'later']);
  assert.equal(result.pointBudget, 'unknown');
  assert.equal(result.globalOptimality, 'not-claimed');
});

test('normalizes production-shaped numeric node IDs at the boundary', () => {
  const numeric = checkpoint('numeric', [10], {
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: [10] },
      { weaponSet: 2, nodeIds: [] },
    ],
  });
  const result = validateProgression(progression([numeric]), source);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('allows globally allocated nodes outside weapon-set assignments', () => {
  const productionShape = checkpoint('global-allocation', [10, 20], {
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: [] },
      { weaponSet: 2, nodeIds: [] },
    ],
  });
  const result = validateProgression(progression([productionShape]), source);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects unknown node IDs in weapon-set assignments', () => {
  const invalidAssignment = checkpoint('unknown-assignment', [10], {
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: [999] },
      { weaponSet: 2, nodeIds: [] },
    ],
  });
  const result = validateProgression(progression([invalidAssignment]), source);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /assigned node "999" is not included in allocatedNodeIds/);
  assert.match(result.errors.join('\n'), /assigned node "999" is not a known node ID/);
});

test('rejects arbitrary node ID types without coercing them', () => {
  const bad = checkpoint('bad-id', [10], {
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: [10, { id: 20 }] },
      { weaponSet: 2, nodeIds: [] },
    ],
  });
  const result = validateProgression(progression([bad]), source);
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /must be a string or safe integer node ID/);
});

test('uses allocation validator to reject unknown and disconnected nodes', () => {
  for (const nodes of [['10', 'missing'], ['10', '30']]) {
    const result = validateProgression(progression([checkpoint('bad', nodes)]), source);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((error) => /not a known node key|not connected/.test(error)));
  }
});

test('rejects missing and duplicate weapon-set assignments', () => {
  const missing = checkpoint('missing', ['10'], { weaponSetAssignments: [{ weaponSet: 1, nodeIds: ['10'] }] });
  assert.match(validateProgression(progression([missing]), source).errors.join('\n'), /weapon set 2 assignment is missing/);
  const duplicate = checkpoint('duplicate', ['10'], {
    weaponSetAssignments: [
      { weaponSet: 1, nodeIds: ['10'] },
      { weaponSet: 1, nodeIds: [] },
      { weaponSet: 2, nodeIds: [] },
    ],
  });
  assert.match(validateProgression(progression([duplicate]), source).errors.join('\n'), /assigned more than once/);
});

test('requires explicit reviewed evidence for removed nodes', () => {
  const result = validateProgression(progression([
    checkpoint('first', ['10', '20']),
    checkpoint('second', ['10']),
  ]), source);
  assert.match(result.errors.join('\n'), /node "20" removed without reviewed respec evidence/);
});

test('accepts a removal named by explicit reviewed respec evidence', () => {
  const result = validateProgression(progression([
    checkpoint('first', ['10', '20']),
    checkpoint('second', ['10'], { respecEvidence: [{ nodeId: '20', reviewed: true, reference: 'review-1' }] }),
  ]), source);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('normalizes numeric respec evidence IDs', () => {
  const result = validateProgression(progression([
    checkpoint('first', [10, 20]),
    checkpoint('second', [10], { respecEvidence: [{ nodeId: 20, reviewed: true }] }),
  ]), source);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects duplicate checkpoint IDs and unsupported checkpoint kinds', () => {
  const duplicateIds = validateProgression(progression([
    checkpoint('same', ['10']),
    checkpoint('same', ['10', '20']),
  ]), source);
  assert.equal(duplicateIds.valid, false);
  assert.match(duplicateIds.errors.join('\n'), /checkpoint same: duplicate checkpoint id/);

  const unsupportedKind = validateProgression(progression([
    checkpoint('early', ['10'], { kind: 'authored' }),
  ]), source);
  assert.equal(unsupportedKind.valid, false);
  assert.match(unsupportedKind.errors.join('\n'), /checkpoint early: unsupported kind "authored"/);
});

test('requires a major ascendancy notable in every authored two-point award', () => {
  const awardSource = {
    ...source,
    nodes: {
      ...source.nodes,
      20: { ...source.nodes['20'], ascendancyName: 'Abyssal Lich', notable: false },
      40: { ...source.nodes['40'], ascendancyName: 'Abyssal Lich', notable: true },
    },
    ascendancyPicksByClass: new Map([['Witch', new Map([['Witch3b', new Set(['20', '40'])]])]]),
  };
  const measuredCheckpoints = [{
    id: 'four-points',
    allocatedNodeIds: ['10', '20', '40'],
    pointAccounting: { counts: { ascendancy: 2 } },
  }];
  assert.deepEqual(validateAscendancyAwardOrder({
    className: 'Witch',
    ascendancy: 'Abyssal Lich',
    orderedNodeIds: ['20', '40'],
    measuredCheckpoints,
  }, awardSource), []);
  assert.match(validateAscendancyAwardOrder({
    className: 'Witch',
    ascendancy: 'Abyssal Lich',
    orderedNodeIds: ['40', '20'],
    measuredCheckpoints,
  }, awardSource).join('\n'), /award 1 does not reach a major notable/);
});

test('rejects an ascendancy checkpoint that does not match an ordered award prefix', () => {
  const awardSource = {
    ...source,
    nodes: {
      ...source.nodes,
      20: { ...source.nodes['20'], ascendancyName: 'Abyssal Lich', notable: false },
      40: { ...source.nodes['40'], ascendancyName: 'Abyssal Lich', notable: true },
    },
    ascendancyPicksByClass: new Map([['Witch', new Map([['Witch3b', new Set(['20', '40'])]])]]),
  };
  const result = validateAscendancyAwardOrder({
    className: 'Witch',
    ascendancy: 'Abyssal Lich',
    orderedNodeIds: ['20', '40'],
    measuredCheckpoints: [{
      id: 'four-points',
      allocatedNodeIds: ['10', '20'],
      pointAccounting: { counts: { ascendancy: 2 } },
    }],
  }, awardSource);
  assert.match(result.join('\n'), /does not match the ordered award prefix/);
});
