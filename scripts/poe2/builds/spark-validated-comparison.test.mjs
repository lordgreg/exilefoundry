import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const report = JSON.parse(readFileSync(
  new URL('../../../src/poe2/builds/experiments/spark-sorceress-validated-comparison-measurements.json', import.meta.url),
  'utf8',
));
const oldTree = JSON.parse(readFileSync(
  new URL('../../../src/poe2/builds/experiments/spark-sorceress-passive-optimization.json', import.meta.url),
  'utf8',
));

test('validated Spark comparison binds allocations, authored point conventions, and fresh PoB2 inputs', () => {
  assert.equal(report.status, 'uncalibrated-experiment');
  assert.equal(report.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.equal(report.progression.baselineValid, true);
  assert.equal(report.progression.treeOnlyValid, true);
  assert.equal(report.progression.campaignIdsSubsetOfEndgame, true);
  assert.equal(report.progression.authoredRouteRequiresNodeRemovals, false);
  assert.equal(oldTree.status, 'superseded-historical-experiment');
  assert.equal(oldTree.supersededBy, 'spark-sorceress-validated-comparison-measurements.json');

  for (const [checkpoint, states] of Object.entries(report.checkpoints)) {
    const levelBudget = checkpoint === 'campaign' ? 41 : 89;
    for (const state of ['baseline', 'treeOnly', 'combined']) {
      const evidence = states[state];
      assert.equal(evidence.errors.length, 0);
      assert.equal(evidence.unsupportedMechanics.length, 0);
      assert.equal(evidence.inputXmlSha256, evidence.inputSha256);
      const xml = inflateSync(Buffer.from(
        evidence.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
        'base64',
      )).toString('utf8');
      assert.equal(createHash('sha256').update(xml).digest('hex'), evidence.inputXmlSha256);
      assert.equal(createHash('sha256').update(evidence.pobCode).digest('hex'), evidence.codeSha256);
      const submittedIds = xml.match(/<Spec nodes="([^"]+)"/)?.[1].split(',').map(Number);
      assert.deepEqual(submittedIds, evidence.allocatedNodeIds);
      assert.equal(evidence.authoredPointConvention.ordinary.levelMinusOneValue, levelBudget);
      assert.equal(evidence.authoredPointConvention.ordinary.differenceFromConvention,
        levelBudget - evidence.pointCounts.ordinary);
      assert.equal(evidence.pointCounts.weaponSet1, 0);
      assert.equal(evidence.pointCounts.weaponSet2, 0);
      for (const item of evidence.equipment) {
        assert.ok(item.requirements.level <= (checkpoint === 'campaign' ? 42 : 90), `${checkpoint}/${state}/${item.base} level`);
        assert.ok((item.requirements.intelligence ?? 0) <= evidence.metrics.intelligence, `${checkpoint}/${state}/${item.base} intelligence`);
      }

      for (const metric of [
        'hitDps', 'life', 'energyShield', 'ehp', 'physicalMaxHit',
        'fireResist', 'coldResist', 'lightningResist', 'chaosResist',
        'strength', 'dexterity', 'intelligence', 'spirit',
        'unreservedSpirit', 'manaRegen', 'manaSpendRate',
      ]) assert.ok(Number.isFinite(evidence.metrics[metric]), `${checkpoint}/${state}/${metric}`);

      const spark = evidence.gemRequirements.find(gem => gem.name === 'Spark');
      assert.ok(spark);
      assert.ok(evidence.metrics.intelligence >= spark.int);
    }

    assert.deepEqual(states.treeOnly.allocatedNodeIds, states.combined.allocatedNodeIds);
    assert.deepEqual(states.treeOnly.weaponSetAssignments, states.combined.weaponSetAssignments);
    if (checkpoint === 'campaign') {
      assert.equal(states.treeOnly.metrics.manaRegen, states.combined.metrics.manaRegen);
    } else {
      for (const key of Object.keys(states.treeOnly.metrics)) {
        if (key !== 'manaRegen') assert.equal(states.treeOnly.metrics[key], states.combined.metrics[key], key);
      }
      assert.ok(states.combined.metrics.manaRegen > states.treeOnly.metrics.manaRegen);
    }
  }
});
