import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { validateAllocation } from '../tree/validate.mjs';
import { validateProgression } from '../tree/progression.mjs';

const report = JSON.parse(readFileSync(
  new URL('../../../src/poe2/builds/experiments/spark-sorceress-optimized-strong-candidate.json', import.meta.url),
  'utf8',
));
const ascendancyReport = JSON.parse(readFileSync(
  new URL('../../../src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json', import.meta.url),
  'utf8',
));
const geometry = JSON.parse(readFileSync(
  new URL('../../../src/generated/poe2/tree-geometry.json', import.meta.url),
  'utf8',
));

const classNames = geometry.classes.map(entry => entry.name);
const nodes = Object.fromEntries(geometry.nodes.map(node => [String(node.id), {
  ...node,
  classStartIndex: node.classesStart.map(name => classNames.indexOf(name)).filter(index => index >= 0),
  connections: node.connections.map(id => ({ id })),
}]));
const source = {
  classCount: classNames.length,
  classNames,
  classes: geometry.classes,
  nodes,
  edges: geometry.topologyEdges.map(([from, to]) => ({ from, to })),
  startsByClassIndex: Object.fromEntries(classNames.map((name, index) => [
    index,
    Object.values(nodes).find(node => node.classStartIndex.includes(index))?.id,
  ])),
  ascendancyPicksByClass: new Map(),
  rootKey: 'root',
};

function assertRequirements(state, level, context) {
  const attributes = {
    strength: state.metrics.strength,
    dexterity: state.metrics.dexterity,
    intelligence: state.metrics.intelligence,
  };
  assert.ok(state.gemRequirements.length > 0, `${context} should record enabled gem requirements`);
  for (const gem of state.gemRequirements) {
    for (const [attribute, required] of Object.entries({
      strength: gem.str,
      dexterity: gem.dex,
      intelligence: gem.int,
    })) {
      assert.ok(attributes[attribute] >= required, `${context} gem ${gem.name} ${attribute}`);
    }
  }
  assert.ok(state.equipmentRequirements.length > 0, `${context} should record equipment requirements`);
  for (const item of state.equipmentRequirements) {
    assert.ok(item.level <= level, `${context} equipment ${item.name} level`);
    for (const [attribute, required] of Object.entries({
      strength: item.str,
      dexterity: item.dex,
      intelligence: item.int,
    })) {
      assert.ok(attributes[attribute] >= required, `${context} equipment ${item.name} ${attribute}`);
    }
  }
}

function assertMeasuredProgression(ascendancy, campaign, endgame) {
  const result = validateProgression({
    class: 'Sorceress',
    ascendancy,
    orderedCheckpoints: [
      { id: 'campaign', kind: 'campaign', allocatedNodeIds: campaign, weaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }] },
      { id: 'endgame', kind: 'endgame', allocatedNodeIds: endgame, weaponSetAssignments: [{ weaponSet: 1, nodeIds: [] }, { weaponSet: 2, nodeIds: [] }] },
    ],
  }, source);
  assert.equal(result.valid, true, result.errors.join('; '));
}

test('optimized strong Spark candidate preserves the full measured gear and binds fresh pinned inputs', () => {
  assert.equal(report.status, 'uncalibrated-experiment');
  assert.match(report.publication, /draft-only/);
  assert.equal(report.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.match(report.sourceEvidence.inputNormalization, /duplicated identical ManaRegeneration wand line/);
  assert.equal(ascendancyReport.baseline, 'spark-sorceress-optimized-strong-candidate.json; preserved unchanged');
  assert.match(ascendancyReport.trialAvailability, /do not establish.*trials/i);
  const campaignIds = report.checkpoints.campaign.optimized.allocatedNodeIds;
  const endgameIds = report.checkpoints.endgame.optimized.allocatedNodeIds;
  assert.ok(campaignIds.every(id => endgameIds.includes(id)),
    'campaign allocation must be a subset of endgame allocation');
  for (const [checkpoint, ids] of [['campaign', campaignIds], ['endgame', endgameIds]]) {
    const topology = validateAllocation({ class: 'Sorceress', nodes: ids.map(String) }, source);
    assert.equal(topology.valid, true, topology.errors.join('; '));
    assert.equal(ids.length, checkpoint === 'campaign' ? 42 : 90);
  }
  assertMeasuredProgression(null, campaignIds, endgameIds);

  for (const [checkpoint, evidence] of Object.entries(report.checkpoints)) {
    const levelBudget = checkpoint === 'campaign' ? 41 : 89;
    assert.equal(evidence.optimized.pointCounts.ordinary, levelBudget);
    for (const variant of ['sourceBaseline', 'optimized']) {
      const state = evidence[variant];
      assert.equal(state.diagnostics.errors.length, 0);
      assert.equal(state.diagnostics.unsupportedMechanics.length, 0);
      assert.equal(state.authoredPointConvention.ordinary.levelMinusOneValue, levelBudget);
      assert.equal(state.authoredPointConvention.ordinary.differenceFromConvention,
        levelBudget - state.pointCounts.ordinary);
      assert.equal(state.pointCounts.ascendancy, 0);
      assert.equal(state.authoredPointConvention.weaponSet.set1, 0);
      assert.equal(state.authoredPointConvention.weaponSet.set2, 0);
      assert.ok(state.pobCode.length > 0);
      assert.equal(createHash('sha256').update(state.pobCode).digest('hex'), state.codeSha256);

      const xml = inflateSync(Buffer.from(
        state.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
        'base64',
      )).toString('utf8');
      assert.equal(createHash('sha256').update(xml).digest('hex'), state.inputXmlSha256);
      assert.equal(state.inputXmlSha256, state.inputSha256);
      const xmlNodes = xml.match(/<Spec\b[^>]*\bnodes="([^"]*)"[^>]*\/>/)?.[1]
        .split(',')
        .map(Number);
      assert.deepEqual(xmlNodes, state.allocatedNodeIds);
      assert.equal((xml.match(/Mana Regeneration Rate/g) ?? []).length,
        checkpoint === 'campaign' ? 4 : 3,
        `${checkpoint}/${variant} retains the profile's distinct wand/ring/amulet affixes without duplicate wand lines`);
      assertRequirements(state, state.level, `${checkpoint}/${variant}`);

      for (const metric of [
        'hitDps', 'life', 'energyShield', 'ehp', 'physicalMaxHit',
        'fireResist', 'coldResist', 'lightningResist', 'chaosResist',
        'strength', 'dexterity', 'intelligence', 'spirit',
        'unreservedSpirit', 'manaRegen', 'manaSpendRate',
      ]) assert.ok(Number.isFinite(state.metrics[metric]), `${checkpoint}/${variant}/${metric}`);

      assert.equal(state.metrics.fireResist, 75);
      assert.equal(state.metrics.coldResist, 75);
      assert.equal(state.metrics.lightningResist, 75);
      assert.ok(state.metrics.manaRegen > state.metrics.manaSpendRate);
      assert.ok(state.equipment.length >= 8);
    }

    assert.ok(evidence.optimized.pointCounts.ordinary > evidence.sourceBaseline.pointCounts.ordinary);
    assert.ok(evidence.optimized.metrics.hitDps > evidence.sourceBaseline.metrics.hitDps);
    assert.ok(evidence.optimized.metrics.ehp > evidence.sourceBaseline.metrics.ehp);
    assert.ok(evidence.optimized.metrics.physicalMaxHit > evidence.sourceBaseline.metrics.physicalMaxHit);
  }
});

test('preferred Chronomancer comparison validates allocations, authored convention and requirements', () => {
  const campaign = ascendancyReport.checkpoints.campaign.ascendancies.Chronomancer;
  const endgame = ascendancyReport.checkpoints.endgame.ascendancies.Chronomancer;
  assert.match(ascendancyReport.chronomancerIdentityCorrection.reason, /numeric ascendClassId/);
  assert.deepEqual(Object.keys(ascendancyReport.chronomancerIdentityCorrection.checkpoints), ['campaign', 'endgame']);
  assert.deepEqual(campaign.pointCounts.ordinary, 41);
  assert.deepEqual(campaign.pointCounts.ascendancy, 4);
  assert.deepEqual(endgame.pointCounts.ordinary, 89);
  assert.deepEqual(endgame.pointCounts.ascendancy, 8);
  assert.ok(campaign.allocatedNodeIds.every(id => endgame.allocatedNodeIds.includes(id)),
    'campaign allocation must be a subset of endgame allocation');

  for (const [checkpoint, state] of [['campaign', campaign], ['endgame', endgame]]) {
    const baseline = report.checkpoints[checkpoint].optimized;
    assert.ok(state.pobCode.length > 0);
    assert.equal(createHash('sha256').update(state.pobCode).digest('hex'), state.codeSha256);
    const xml = inflateSync(Buffer.from(
      state.pobCode.replaceAll('-', '+').replaceAll('_', '/'),
      'base64',
    )).toString('utf8');
    assert.match(xml, /<Spec\b[^>]*\bascendClassId="2"/);
    assert.equal(createHash('sha256').update(xml).digest('hex'), state.inputXmlSha256);
    assert.equal(state.inputXmlSha256, state.inputSha256);
    const xmlNodes = xml.match(/<Spec\b[^>]*\bnodes="([^"]*)"[^>]*\/>/)?.[1]
      .split(',')
      .map(Number);
    assert.deepEqual(xmlNodes, state.allocatedNodeIds);
    assert.equal(state.metrics.fireResist, 75);
    assert.equal(state.metrics.coldResist, 75);
    assert.equal(state.metrics.lightningResist, 75);
    assert.ok(state.metrics.manaRegen > state.metrics.manaSpendRate);
    assert.equal(state.metrics.life, baseline.metrics.life);
    assert.equal(state.metrics.energyShield, baseline.metrics.energyShield);
    assert.equal(state.metrics.ehp, baseline.metrics.ehp);
    assert.equal(state.metrics.physicalMaxHit, baseline.metrics.physicalMaxHit);
    const topology = validateAllocation({
      class: 'Sorceress',
      ascendancy: 'Chronomancer',
      nodes: state.allocatedNodeIds.map(String),
    }, source);
    assert.equal(topology.valid, true, topology.errors.join('; '));
    assert.equal(state.diagnostics.errors.length, 0);
    assert.equal(state.diagnostics.unsupportedMechanics.length, 0);
    assertRequirements(state, checkpoint === 'campaign' ? 42 : 90, `Chronomancer/${checkpoint}`);
  }
  assertMeasuredProgression('Chronomancer', campaign.allocatedNodeIds, endgame.allocatedNodeIds);
  for (const checkpoint of ['campaign', 'endgame']) {
    const preferred = ascendancyReport.checkpoints[checkpoint].ascendancies.Chronomancer;
    const alternative = ascendancyReport.checkpoints[checkpoint].ascendancies.Stormweaver;
    assert.ok(preferred.metrics.hitDps > alternative.metrics.hitDps,
      `${checkpoint}: Chronomancer should be the preferred balanced result`);
    assert.equal(preferred.metrics.ehp, alternative.metrics.ehp);
    assert.ok(alternative.metrics.manaRegen > preferred.metrics.manaRegen,
      `${checkpoint}: keep Stormweaver's sustain trade-off visible`);
  }
});
