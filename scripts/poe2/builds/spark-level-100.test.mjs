import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { loadPoe2TreeSource } from '../tree/geometry-source.mjs';
import { validateAllocation } from '../tree/validate.mjs';
import { assessOrdinaryPointLegality } from '../tree/points.mjs';
import { contract } from '../pob/oracle.mjs';

const root = resolve(import.meta.dirname, '../../..');
const id = 'spark-sorceress-chronomancer-guide-draft';
const readJson = (relative) => JSON.parse(readFileSync(resolve(root, relative), 'utf8'));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

test('Spark starts at level 9 and models the next gem-level breakpoint at character level 10', () => {
  const seed = readJson(`src/poe2/builds/seeds/${id}.json`);
  const inputs = readJson(`src/poe2/builds/verification-inputs/${id}.json`);
  const report = readJson(`src/poe2/builds/verification/${id}.json`);
  const step = seed.progression.find(({ id: stepId }) => stepId === 'character-level-1');
  const measured = report.checkpoints.find(({ id: stepId }) => stepId === step.id);
  const input = inputs.checkpoints.find(({ id: stepId }) => stepId === step.id);
  const next = seed.progression.find(({ id: stepId }) => stepId === 'campaign-level-10');
  const tree = loadPoe2TreeSource({
    approval: { ...contract.approval, commit: contract.commit },
  });

  assert.equal(step.state.fields.characterLevel, 9);
  assert.equal(step.state.fields.sparkGemLevel, 3);
  assert.equal(step.state.fields.ordinaryPassivePoints, 8);
  assert.equal(step.state.fields.chronomancerPoints, 0);
  assert.equal(step.state.fields.weaponSetPassivePointsSpent, 0);
  assert.deepEqual(step.expectedSupports, []);
  assert.deepEqual(step.expectedGemNames, ['Spark']);
  assert.deepEqual(step.expectedEquipmentNames, []);
  assert.equal(step.pobCode, input.pobCode);
  assert.equal(step.pobCode, measured.pobCode);
  assert.deepEqual(measured.allocatedNodeIds, step.expectedNodeIds);
  assert.equal(measured.pointAccounting.counts.ordinary, 8);
  assert.equal(measured.pointAccounting.counts.ascendancy, 0);
  assert.equal(measured.pointAccounting.counts.weaponSet1, 0);
  assert.equal(measured.pointAccounting.counts.weaponSet2, 0);
  assert.equal(measured.pointAccounting.observedLevel, 9);
  assert.equal(measured.measurements.intelligence, 15);
  assert.equal(measured.measurements.hitDps, 13.08);
  assert.equal(assessOrdinaryPointLegality(9, measured.pointAccounting.counts.ordinary).status, 'pass');
  assert.match(step.description, /Tier 1 Uncut Skill Gem actually offers it/i);
  assert.equal(next.state.fields.characterLevel, 10);
  assert.equal(next.state.fields.sparkGemLevel, 4);
  assert.equal(next.state.fields.ordinaryPassivePoints, 9);
  assert.deepEqual(next.expectedEquipmentNames, ['Lapis Amulet']);
  const measuredNext = report.checkpoints.find(({ id: stepId }) => stepId === next.id);
  assert.equal(measuredNext.pointAccounting.observedLevel, 10);
  assert.equal(measuredNext.measurements.intelligence, 25);
  assert.equal(measuredNext.measurements.hitDps, 16.35);
  assert.equal(assessOrdinaryPointLegality(10, next.state.fields.ordinaryPassivePoints).status, 'pass');

  const utilityGemLevels = { 36: 10, 42: 11, 66: 13, 75: 17, 90: 20, 100: 20 };
  for (const stage of seed.progression.slice(2)) {
    const stageReport = report.checkpoints.find(({ id: stepId }) => stepId === stage.id);
    const stageXml = inflateSync(Buffer.from(stage.pobCode, 'base64url')).toString('utf8');
    const utilityLevel = utilityGemLevels[stage.state.fields.characterLevel];
    assert.ok(stage.expectedGemNames.includes('Flame Wall'), `${stage.id} includes Flame Wall`);
    assert.ok(stage.expectedGemNames.includes('Arctic Armour'), `${stage.id} includes Arctic Armour`);
    assert.equal(stage.state.fields.spiritReservationsEnabled, true);
    assert.match(stageXml, new RegExp(`nameSpec="Flame Wall" level="${utilityLevel}"`));
    assert.match(stageXml, new RegExp(`nameSpec="Arctic Armour" level="${utilityLevel}"`));
    assert.equal(stageReport.measurements.spirit, 100);
    assert.equal(stageReport.measurements.unreservedSpirit, 70);
  }

  const topology = validateAllocation({
    class: seed.class,
    ascendancy: seed.ascendancy,
    nodes: step.expectedNodeIds.map(String),
  }, tree.source);
  assert.equal(topology.valid, true, topology.errors.join('; '));
});

test('Spark draft ends with an exact, legal, measured level-100 setup', () => {
  const seedPath = `src/poe2/builds/seeds/${id}.json`;
  const inputPath = `src/poe2/builds/verification-inputs/${id}.json`;
  const reportPath = `src/poe2/builds/verification/${id}.json`;
  const seedBytes = readFileSync(resolve(root, seedPath));
  const inputBytes = readFileSync(resolve(root, inputPath));
  const seed = JSON.parse(seedBytes);
  const inputs = JSON.parse(inputBytes);
  const report = readJson(reportPath);
  const step = seed.progression.at(-1);
  const measured = report.checkpoints.at(-1);
  const sourceResult = loadPoe2TreeSource({
    approval: { ...contract.approval, commit: contract.commit },
  });

  assert.equal(seed.lifecycle, 'draft');
  assert.equal(step.id, 'endgame-level-100');
  assert.equal(step.state.fields.characterLevel, 100);
  assert.equal(step.state.fields.ordinaryPassivePoints, 99);
  assert.equal(step.state.fields.chronomancerPoints, 8);
  assert.equal(step.pobCode, inputs.checkpoints.at(-1).pobCode);
  assert.equal(step.pobCode, measured.pobCode);
  assert.deepEqual(measured.allocatedNodeIds, step.expectedNodeIds);
  assert.equal(measured.pointAccounting.counts.ordinary, 99);
  assert.equal(measured.pointAccounting.counts.ascendancy, 8);
  assert.equal(measured.measurements.hitDps, 1223.1642857143);
  assert.equal(measured.measurements.energyShield, 504);
  assert.equal(measured.measurements.physicalMaxHit, 3796);
  assert.equal(measured.measurements.fireResist, 75);
  assert.equal(measured.measurements.coldResist, 75);
  assert.equal(measured.measurements.lightningResist, 75);
  assert.equal(report.status, 'draft');
  assert.equal(report.seedSha256, sha256(seedBytes));
  assert.equal(report.inputSha256, sha256(inputBytes));

  assert.equal(sourceResult.valid, true, sourceResult.errors.join('; '));
  const topology = validateAllocation({
    class: seed.class,
    ascendancy: seed.ascendancy,
    nodes: step.expectedNodeIds.map(String),
  }, sourceResult.source);
  assert.equal(topology.valid, true, topology.errors.join('; '));
  assert.equal(seed.transitions.at(-1).from, 'endgame-level-90');
  assert.equal(seed.transitions.at(-1).to, step.id);
  assert.match(seed.presentation.steps[step.id].label, /level 100/i);
  assert.match(step.description, /not.*globally optimal\/best-in-slot/i);
});
