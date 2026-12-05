import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const experimentPath = resolve(root, 'src/poe2/builds/experiments/spark-sorceress-ring-sustain-experiment.json');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('Spark ring experiment binds exact oracle codes, corrected topology, and measured comparisons', async () => {
  const experiment = JSON.parse(await readFile(experimentPath, 'utf8'));

  assert.equal(experiment.status, 'measured-uncalibrated-experiment');
  assert.equal(experiment.gameVersion, '0.5.0');
  assert.equal(experiment.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.equal(experiment.measurementContract.publicationEligibility, 'draft-only; these are experiments, not production gate verification or gameplay evidence.');
  assert.equal(experiment.measurementContract.notPublished, true);

  const topology = experiment.progressionTopology;
  assert.equal(topology.valid, true);
  assert.equal(topology.pointAccounting,
    'pinned-PoB2 accounting plus authored convention only; live-game point legality not established');
  assert.equal(topology.globalOptimality, 'not-claimed');
  assert.equal(topology.source.commit, experiment.pobCommit);
  assert.equal(topology.source.gitBlobSha1, '61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c');
  assert.match(topology.limitations[0], /issue #67/);

  const points = experiment.pointAccountingEvidence;
  assert.equal(points.liveClientLegality, 'not-established');
  assert.equal(points.progression.authoredRouteRequiresNodeRemovals, false);
  const campaignIds = new Set(topology.checkpoints[0].allocatedNodeIds.map(String));
  const endgameIds = new Set(topology.checkpoints[1].allocatedNodeIds.map(String));
  const removedNodeIds = [...campaignIds].filter((id) => !endgameIds.has(id));
  assert.deepEqual(removedNodeIds, []);
  assert.equal(points.progression.campaignAllocationIsSubsetOfEndgame, true);
  assert.deepEqual(points.progression.removedNodeIds, removedNodeIds);
  for (const checkpoint of topology.checkpoints) {
    assert(checkpoint.weaponSetAssignments.every(({ nodeIds }) => nodeIds.length === 0));
  }
  assert.deepEqual(points.checkpoints.map((checkpoint) => [
    checkpoint.id,
    checkpoint.level,
    checkpoint.levelMinusOneValue,
    checkpoint.rawAllocatedNodeCount,
    checkpoint.differenceFromConvention,
  ]), [
    ['campaign-level-42', 42, 41, 24, 17],
    ['endgame-level-90', 90, 89, 37, 52],
  ]);
  assert(points.sourceFiles.every(({ sha256: hash }) => /^[a-f0-9]{64}$/.test(hash)));

  assert.deepEqual(experiment.comparison.checkpoints.map(({ id }) => id), [
    'campaign-level-42',
    'endgame-level-90',
  ]);
  assert.match(experiment.comparison.interpretation, /empty gateChecks/);

  for (const checkpoint of experiment.comparison.checkpoints) {
    const topologyCheckpoint = topology.checkpoints.find(({ id }) => id === checkpoint.id);
    assert(topologyCheckpoint?.valid);
    assert(checkpoint.excludedInvalidNodes.length > 0);
    assert.deepEqual(checkpoint.after.allocatedNodeIds, topologyCheckpoint.allocatedNodeIds);
    assert.deepEqual(checkpoint.after.weaponSetAssignments, topologyCheckpoint.weaponSetAssignments);
    const pointCheckpoint = points.checkpoints.find(({ id }) => id === checkpoint.id);
    assert.equal(pointCheckpoint.rawAllocatedNodeCount, checkpoint.after.allocatedNodeIds.length);

    for (const measurement of [checkpoint.before, checkpoint.after]) {
      assert.equal(measurement.codeSha256, sha256(Buffer.from(measurement.pobCode)));
      const xml = inflateSync(Buffer.from(
        measurement.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
        'base64',
      ));
      assert.equal(sha256(xml), measurement.inputSha256, `${checkpoint.id}: exact inflated XML input`);
      assert.deepEqual(measurement.errors, []);
      assert.deepEqual(measurement.unsupportedMechanics, []);
      assert(Number.isFinite(measurement.measurements.hitDps) && measurement.measurements.hitDps > 0);
      assert(measurement.measurements.unreservedSpirit >= 0);
    }

    for (const metric of Object.keys(checkpoint.before.measurements)) {
      assert.equal(
        checkpoint.delta[metric],
        checkpoint.after.measurements[metric] - checkpoint.before.measurements[metric],
        `${checkpoint.id}: ${metric} delta`,
      );
    }
    assert(checkpoint.after.measurements.manaRegen > checkpoint.after.measurements.manaSpendRate,
      `${checkpoint.id}: regeneration exceeds the modeled spend estimate`);
    assert.deepEqual(
      ['fireResist', 'coldResist', 'lightningResist'].map((key) => checkpoint.after.measurements[key]),
      [75, 75, 75],
    );
    assert(checkpoint.after.measurements.life >= checkpoint.before.measurements.life);
    assert(checkpoint.after.measurements.ehp >= checkpoint.before.measurements.ehp);
    assert(checkpoint.after.measurements.physicalMaxHit >= checkpoint.before.measurements.physicalMaxHit);
    assert(checkpoint.after.measurements.hitDps >= checkpoint.before.measurements.hitDps);
  }

  const campaign = experiment.comparison.checkpoints[0];
  assert(campaign.delta.life > 0);
  assert(campaign.delta.ehp > 0);
  assert(campaign.delta.physicalMaxHit > 0);
  assert.equal(campaign.delta.hitDps, 0);
  assert.deepEqual(campaign.tuningVariants.map(({ ringManaRegenPercent }) => ringManaRegenPercent), [30, 35]);
  for (const tuning of campaign.tuningVariants) {
    assert.equal(tuning.codeSha256, sha256(Buffer.from(tuning.pobCode)));
    const xml = inflateSync(Buffer.from(
      tuning.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
      'base64',
    ));
    assert.equal(sha256(xml), tuning.inputSha256);
    assert.deepEqual(tuning.errors, []);
    assert.deepEqual(tuning.unsupportedMechanics, []);
    assert(tuning.measurements.manaRegen < tuning.measurements.manaSpendRate,
      `${tuning.ringManaRegenPercent}% rings do not meet the modeled spend estimate`);
    for (const metric of Object.keys(campaign.before.measurements)) {
      assert.equal(tuning.delta[metric], tuning.measurements[metric] - campaign.before.measurements[metric]);
    }
  }
  assert.equal(campaign.tuningVariants[0].measurements.manaRegen, 34);
  assert.equal(campaign.tuningVariants[1].measurements.manaRegen, 35.5);
  const endgame = experiment.comparison.checkpoints[1];
  assert.equal(endgame.delta.manaRegen, 34.2);
  assert.equal(endgame.delta.hitDps, 0);
  assert.equal(endgame.delta.life, 0);
});
