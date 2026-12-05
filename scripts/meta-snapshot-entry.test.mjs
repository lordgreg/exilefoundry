import assert from 'node:assert/strict';
import test from 'node:test';
import {
  snapshotProvenance,
  updateSnapshotSkill,
} from './meta-snapshot-entry.mjs';

const source = 'https://poe.ninja/poe1/builds/covens';
const seedEntry = {
  id: 'lightning-arrow',
  name: 'Lightning Arrow',
  family: 'bow',
  classes: ['Ranger'],
  topAscendancies: ['deadeye'],
  playShare: 12,
  ascendancyShares: { deadeye: 55 },
  leveling: true,
  note: 'Retained from the seed snapshot.',
  dataProvenance: {
    kind: 'seed',
    capturedAt: '2026-11-21T00:00:00Z',
    source,
  },
};

function update(existing, overrides = {}) {
  return updateSnapshotSkill({
    existing,
    name: 'Lightning Arrow',
    family: 'bow',
    classes: ['Ranger'],
    topAscendancies: ['deadeye'],
    sharePairs: [],
    leveling: true,
    capturedAt: '2026-12-03T12:00:00Z',
    source,
    ...overrides,
  });
}

test('updating a seed entry keeps its weight historical and marks only it captured', () => {
  const updated = update(seedEntry, { share: '9' });
  const untouchedSeed = {
    ...seedEntry,
    id: 'toxic-rain',
    name: 'Toxic Rain',
  };

  assert.equal(updated.playShare, 9);
  assert.equal(updated.playShareCapturedAt, '2026-12-03T12:00:00Z');
  assert.equal(updated.seedWeight, 12);
  assert.equal(updated.ascendancyShares, undefined);
  assert.deepEqual(updated.seedAscendancyShares, { deadeye: 55 });
  assert.equal(updated.dataProvenance.kind, 'captured');
  assert.equal(updated.dataProvenance.capturedAt, '2026-12-03T12:00:00Z');
  assert.equal(updated.note, undefined);
  assert.equal(untouchedSeed.dataProvenance.kind, 'seed');
  assert.equal(snapshotProvenance([updated, untouchedSeed]), 'mixed');
});

test('editorial-only edits preserve seed provenance and do not turn seed weights into measured popularity', () => {
  const updated = update(seedEntry);

  assert.equal(updated.playShare, undefined);
  assert.equal(updated.seedWeight, 12);
  assert.equal(updated.ascendancyShares, undefined);
  assert.deepEqual(updated.seedAscendancyShares, { deadeye: 55 });
  assert.deepEqual(updated.dataProvenance, seedEntry.dataProvenance);
});

test('a later editorial edit preserves provenance and measured-share dates', () => {
  const measured = {
    ...update(seedEntry, { share: '9', sharePairs: [['deadeye', 80]] }),
  };
  const later = update(measured, {
    share: undefined,
    capturedAt: '2026-12-10T12:00:00Z',
    leveling: false,
  });

  assert.equal(later.playShare, 9);
  assert.equal(later.playShareCapturedAt, '2026-12-03T12:00:00Z');
  assert.deepEqual(later.ascendancyShares, { deadeye: 80 });
  assert.equal(later.ascendancySharesCapturedAt, '2026-12-03T12:00:00Z');
  assert.equal(later.leveling, false);
  assert.equal(later.dataProvenance.capturedAt, '2026-12-03T12:00:00Z');
});
