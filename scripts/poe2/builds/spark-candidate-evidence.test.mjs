import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { validatePoe2Build } from './validate.mjs';

const root = resolve(import.meta.dirname, '../../..');
const experimentPath = (name) => resolve(root, 'src/poe2/builds/experiments', name);
const lifecycleSeedPath = resolve(root, 'src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json');
const lifecycleInputsPath = resolve(root, 'src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json');
const lifecycleReportPath = resolve(root, 'src/poe2/builds/verification/spark-sorceress-chronomancer-draft.json');
const historicalLifecycleReportPath = resolve(root, 'src/poe2/builds/experiments/spark-sorceress-chronomancer-verification-pre-v3.json');
const evidencePath = experimentPath('spark-sorceress-corrected-candidate-evidence.json');
const schemaPath = resolve(root, 'src/poe2/builds/schema/build.schema.json');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const MEASUREMENT_KEYS = new Set([
  'pobCode', 'codeSha256', 'inputSha256', 'inputXmlSha256', 'originalCodeSha256',
  'exportedCodeSha256', 'metrics', 'measurements', 'comparisonDeltas',
  'allocatedNodeIds', 'pointCounts', 'selectedAscendancyNodeIds',
  'weaponSetAssignments', 'availablePoints',
]);
function collectMeasurement(value, path, out) {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectMeasurement(entry, `${path}[${index}]`, out));
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (MEASUREMENT_KEYS.has(key)) out.push([childPath, child]);
      else collectMeasurement(child, childPath, out);
    }
  }
}
function measurementIdentity(value) {
  const fields = [];
  collectMeasurement(value, '', fields);
  fields.sort((left, right) => left[0].localeCompare(right[0]));
  return sha256(JSON.stringify(fields));
}

const CORRECTED_PROFILE_SHA256 = '090d19938cdf05f8e910f7f0b864c741be97cb1aa2efc3651cd1eebe48d3d733';

test('Spark candidate oracle success does not make the candidate publication-eligible', async () => {
  const [seedBytes, inputBytes, reportBytes, draftBytes] = await Promise.all([
    readFile(experimentPath('spark-sorceress-candidate-seed.json')),
    readFile(experimentPath('spark-sorceress-candidate-verification-inputs.json')),
    readFile(experimentPath('spark-sorceress-candidate-verification-report.json')),
    readFile(experimentPath('spark-sorceress-candidate-compiled-draft.json')),
  ]);
  const seed = JSON.parse(seedBytes);
  const inputs = JSON.parse(inputBytes);
  const report = JSON.parse(reportBytes);
  const draft = JSON.parse(draftBytes);

  assert.equal(seed.id, 'spark-sorceress-candidate');
  assert.match(seed.name, /uncalibrated candidate/i);
  // "pass" is the oracle result, not a publication verdict. The production
  // compiler separately requires authored gates, human review and five
  // editorial ratings before it emits a verified artifact.
  assert.equal(report.status, 'pass');
  assert.equal(report.seedSha256, sha256(seedBytes));
  assert.equal(report.inputSha256, sha256(inputBytes));
  assert.equal(report.pobCommit, '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41');
  assert.equal(report.gameVersion, '0.5.0');
  assert.equal(report.review, null);
  assert.deepEqual(report.ratings, []);
  assert.equal(draft.id, seed.id);
  assert.equal(draft.evidence.status, 'draft');
  assert.deepEqual(draft.evidence.checkpoints, []);

  assert(seed.progression.every(({ gates }) => !Array.isArray(gates) || gates.length === 0),
    'candidate has no authored production gates');
  assert.deepEqual(inputs.checkpoints.map(({ id }) => id), [
    'campaign-level-42',
    'endgame-level-90',
  ]);
  assert.deepEqual(report.checkpoints.map(({ id }) => id), inputs.checkpoints.map(({ id }) => id));
  assert.deepEqual(seed.progression.map(({ id }) => id), inputs.checkpoints.map(({ id }) => id));

  for (const [index, checkpoint] of report.checkpoints.entries()) {
    const authored = seed.progression[index];
    const input = inputs.checkpoints[index];
    assert.equal(authored.pobCode, input.pobCode);
    assert.equal(input.pobCode, checkpoint.pobCode);
    assert.equal(checkpoint.codeSha256, sha256(Buffer.from(input.pobCode)));
    assert.match(checkpoint.inputSha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(checkpoint.allocatedNodeIds, authored.expectedNodeIds);
    assert.deepEqual(checkpoint.weaponSetAssignments, authored.expectedWeaponSetAssignments);
    assert(checkpoint.passed, `${checkpoint.id}: PoB2 oracle measurements completed`);
    assert(checkpoint.gateChecks.length === 0,
      `${checkpoint.id}: no production gate checks were authored`);
  }
});

test('Spark Chronomancer draft preserves historical evidence and binds the corrected draft', async () => {
  const [seed, comparison, gear, evidence, inputs, report, schema] = await Promise.all([
    readJson(lifecycleSeedPath),
    readJson(experimentPath('spark-sorceress-ascendancy-comparison.json')),
    readJson(experimentPath('spark-sorceress-strong-equipment-candidate.json')),
    readJson(evidencePath),
    readJson(lifecycleInputsPath),
    readJson(lifecycleReportPath),
    readJson(schemaPath),
  ]);

  assert.equal(seed.id, 'spark-sorceress-chronomancer-draft');
  assert.equal(seed.class, 'Sorceress');
  assert.equal(seed.ascendancy, 'Chronomancer');
  assert.equal(seed.lifecycle, 'draft');
  assert.equal(seed.evidence, undefined);
  assert.deepEqual(validatePoe2Build(seed, schema), { valid: true, errors: [] });

  // Historical measurement identity is preserved even if PR #230 relabels
  // terminology-only metadata in the affected files.
  const historicalComparisonEvidence = evidence.historicalArtifacts.experiments
    .find((entry) => entry.path.endsWith('spark-sorceress-ascendancy-comparison.json'));
  assert.equal(measurementIdentity(comparison), historicalComparisonEvidence.measurementIdentitySha256);
  assert.equal(historicalComparisonEvidence.laterTerminologyOnlyEdits, true);

  const historicalGearEvidence = evidence.historicalArtifacts.experiments
    .find((entry) => entry.path.endsWith('spark-sorceress-strong-equipment-candidate.json'));
  assert.equal(sha256(await readFile(experimentPath('spark-sorceress-strong-equipment-candidate.json'))), historicalGearEvidence.sha256);
  assert.equal(gear.sourceInputCaveat.includes('duplicate'), true);

  // The corrected draft must not reuse the historical comparison codes.
  for (const [index, stage] of ['campaign', 'endgame'].entries()) {
    const authored = seed.progression[index];
    const measured = comparison.checkpoints[stage].ascendancies.Chronomancer;
    assert.notEqual(authored.pobCode, measured.pobCode, `${stage}: corrected code differs from the historical code`);
    assert.notEqual(sha256(Buffer.from(authored.pobCode)), measured.codeSha256, `${stage}: corrected code hash differs`);
    assert.equal(authored.pobCode, inputs.checkpoints[index].pobCode, `${stage}: inputs bind the seed code`);
    assert.equal(report.checkpoints[index].pobCode, authored.pobCode);
    assert.equal(report.checkpoints[index].codeSha256, sha256(Buffer.from(authored.pobCode)));
  }

  // Inevitable Agony is a tree-granted skill, not a support socketed into Spark.
  assert.deepEqual(seed.skills[0].supports, ['Rapid Casting I', 'Controlled Destruction']);
  assert.match(seed.skills[0].notes, /node 42035/i);
  assert.match(seed.skills[0].notes, /tree skill/i);
  assert.deepEqual(seed.progression[0].expectedGemNames, [
    'Spark',
    'Rapid Casting I',
    'Controlled Destruction',
  ]);
  assert.deepEqual(seed.progression[1].expectedGemNames, [
    'Spark',
    'Rapid Casting I',
    'Controlled Destruction',
    'Inevitable Agony',
  ]);

  // Satin Gloves is unresolved in the pin; the corrected bases are explicit.
  assert(seed.equipment.every((entry) => !entry.item.includes('Satin Gloves')));
  assert(seed.progression[0].expectedEquipmentNames.includes('Dusk Grasp, Intricate Gloves'));
  assert(seed.progression[1].expectedEquipmentNames.includes('Dusk Grasp, Vaal Gloves'));
  const gloveEntry = seed.equipment.find((entry) => entry.slot === 'gloves');
  assert.match(gloveEntry.item, /Intricate Gloves/);
  assert.match(gloveEntry.item, /Vaal Gloves/);
  assert.match(gloveEntry.notes, /Satin Gloves/);

  // The corrected profile hash, measurements and report identity are bound.
  assert.equal(evidence.correctedProfileSha256, CORRECTED_PROFILE_SHA256);
  assert.equal(sha256(JSON.stringify(evidence.correctedProfile)), CORRECTED_PROFILE_SHA256);
  for (const [index, stage] of ['campaign', 'endgame'].entries()) {
    for (const item of evidence.correctedProfile[stage]) {
      assert(seed.progression[index].notes.includes(
        `${item.slot}: ${item.base}, ${item.rarity} [${item.modifiers.join('; ')}]`,
      ), `${stage}/${item.slot}: seed notes must match the corrected profile`);
    }
    for (const metric of [
      'strength', 'dexterity', 'intelligence', 'manaRegen', 'manaSpendRate',
      'manaCost', 'manaUnreserved', 'life', 'energyShield', 'ehp', 'physicalMaxHit', 'hitDps',
    ]) {
      assert(
        seed.progression[index].notes.includes(String(report.checkpoints[index].measurements[metric])),
        `${stage}: notes must record reported ${metric}`,
      );
    }
  }

  // Recorded oracle requirements are the independent fixture; the seed must
  // match them, including the previously omitted boot.
  for (const [index, stage] of ['campaign', 'endgame'].entries()) {
    const audit = evidence.pinnedFindings.requirementsAudit[stage];
    assert.deepEqual(audit.gemNames, seed.progression[index].expectedGemNames);
    assert.deepEqual(audit.equipmentNames, seed.progression[index].expectedEquipmentNames);
    assert.deepEqual(audit.gemNames, evidence.measurements[stage].gemRequirements.map((entry) => entry.name));
    assert.deepEqual(audit.equipmentNames, evidence.measurements[stage].equipmentRequirements.map((entry) => entry.name));
    assert(audit.equipmentNames.includes('Ash Tread, Silk Slippers'), `${stage}: boot requirement recorded`);
    assert.equal(audit.historicalComparisonOmittedBoot, true);
  }
  assert.equal(report.status, 'draft');
  assert.equal(report.seedSha256, sha256(await readFile(lifecycleSeedPath)));
  assert.equal(report.inputSha256, sha256(await readFile(lifecycleInputsPath)));
  assert.notEqual(report.oracleSha256, evidence.verificationReport.oracleSha256,
    'v3 report binding changes when historical performance verdict fields are removed');
  for (const [index, stage] of ['campaign', 'endgame'].entries()) {
    assert.deepEqual(report.checkpoints[index].measurements, evidence.measurements[stage].metrics);
    assert.equal(report.checkpoints[index].inputSha256, evidence.measurements[stage].inputSha256);
    assert.equal(report.checkpoints[index].codeSha256, evidence.measurements[stage].codeSha256);
    assert.deepEqual(report.checkpoints[index].measurements.intelligence, stage === 'campaign' ? 95 : 172);
    assert.deepEqual(report.checkpoints[index].measurements.life, stage === 'campaign' ? 1107 : 2027);
    assert.deepEqual(report.checkpoints[index].measurements.hitDps, stage === 'campaign' ? 112.66 : 1081.2857142857);
    assert.equal(report.checkpoints[index].draftMeasured, undefined);
    assert.equal(report.checkpoints[index].passed, undefined);
    assert.equal(report.checkpoints[index].gateChecks, undefined);
  }
});

test('corrected equipment is pinned-legal by rarity, suffix count and affix cap', async () => {
  const evidence = await readJson(evidencePath);
  const items = [...evidence.correctedProfile.campaign, ...evidence.correctedProfile.endgame];

  const allowedBases = new Set([
    'Siphoning Wand', 'Frigid Wand', 'Lapis Amulet', 'Sapphire Ring', 'Ruby Ring',
    "Hexer's Robe", 'Silk Robe', 'Wicker Tiara', 'Intricate Gloves', 'Vaal Gloves',
    'Silk Slippers', 'Linen Belt',
  ]);
  for (const item of items) {
    assert(allowedBases.has(item.base), `${item.slot}: resolved pinned base ${item.base}`);
    assert.equal(item.modifiers.length, item.affixTypes.length, `${item.slot}: affix count`);
    const prefixes = item.affixTypes.filter((type) => type === 'prefix').length;
    const suffixes = item.affixTypes.filter((type) => type === 'suffix').length;
    if (item.rarity === 'magic') {
      assert(prefixes <= 1 && suffixes <= 1, `${item.slot}: magic item affix limits`);
    } else {
      assert.equal(item.rarity, 'rare', `${item.slot}: rarity`);
      assert(prefixes <= 3 && suffixes <= 3, `${item.slot}: rare item affix limits`);
    }
    assert([42, 79].includes(item.itemLevel), `${item.slot}: authored item level`);
    for (const modifier of item.modifiers) {
      if (/to Intelligence/.test(modifier)) {
        const value = Number(modifier.match(/\+(\d+)/)?.[1]);
        assert(value <= 33, `${item.slot}: explicit Intelligence ${value} exceeds the pinned +31-33 cap`);
      }
    }
  }

  assert.equal(evidence.pinnedFindings.inevitableAgony.classification, 'tree-granted active skill, not a support gem');
  assert.equal(evidence.pinnedFindings.satinGloves.resolved, false);
  assert.match(evidence.pinnedFindings.satinGloves.finding, /27 base ES/);
  assert.match(evidence.pinnedFindings.satinGloves.finding, /51 base ES/);
  assert.equal(evidence.pinnedFindings.suffixCounts.pinnedItemParser.sha256, '2435a5296de8d13a7b47d37354c6862c5852386bab1556b340fdc20713e8889f');
  assert.match(evidence.pinnedFindings.suffixCounts.pinnedItemParser.finding, /affixLimit 6/);
  assert.deepEqual(evidence.pinnedFindings.modifierParsing.oracleErrors, []);
  assert.deepEqual(evidence.pinnedFindings.modifierParsing.oracleUnsupportedMechanics, []);
  assert.equal(evidence.pinnedFindings.acquisition.status, 'unknown');
  assert.match(evidence.pinnedFindings.acquisition.statement, /does not mean obtainable/i);
  assert.deepEqual(evidence.pinnedFindings.attributeRequirement.failClosedEvidence.length, 3);
  assert.equal(evidence.pinnedFindings.attributeRequirement.sparkLevel20Intelligence, 157);
  assert.equal(evidence.pinnedFindings.attributeRequirement.endgameBaseAndTreeIntelligence, 40);
  assert.equal(evidence.pinnedFindings.attributeRequirement.campaignBaseAndTreeIntelligence, 35);
  assert.equal(evidence.pinnedFindings.attributeRequirement.measuredWithoutWandSuffix, 139);
  assert.equal(evidence.pinnedFindings.attributeRequirement.measuredWithLapisImplicitOnly, 154);
  assert.equal(evidence.pinnedFindings.attributeRequirement.measuredWithWandSuffix, 172);
  assert.match(evidence.pinnedFindings.attributeRequirement.designCorrection, /fails closed/i);
  for (const counterfactual of Object.values(evidence.pinnedFindings.attributeRequirement.counterfactualCodes)) {
    assert.match(counterfactual.codeSha256, /^[a-f0-9]{64}$/);
    assert.match(counterfactual.inputSha256, /^[a-f0-9]{64}$/);
    assert.match(counterfactual.error, /requires 157 intelligence/);
    assert.equal(sha256(counterfactual.pobCode), counterfactual.codeSha256);
  }
});

test('historical experiment measurement identities survive terminology-only relabeling', async () => {
  const evidence = await readJson(evidencePath);
  for (const artifact of evidence.historicalArtifacts.experiments) {
    if (artifact.laterTerminologyOnlyEdits) {
      assert.equal(artifact.sha256, artifact.historicalBaselineSha256, `${artifact.path}: baseline hash retained`);
      assert.match(artifact.measurementIdentitySha256, /^[a-f0-9]{64}$/);
      assert.equal(
        measurementIdentity(await readJson(resolve(root, artifact.path))),
        artifact.measurementIdentitySha256,
        `${artifact.path}: measurement identity`,
      );
    } else {
      assert.equal(
        sha256(await readFile(resolve(root, artifact.path))),
        artifact.sha256,
        `${artifact.path}: bytes`,
      );
    }
  }
  for (const artifact of evidence.historicalArtifacts.preCorrectionLifecycle) {
    assert.equal(artifact.overwrittenByCorrection, true);
    assert.match(artifact.sha256, /^[a-f0-9]{64}$/);
    assert.match(artifact.path, /spark-sorceress-chronomancer-draft\.json$/);
  }
  assert.match(evidence.historicalArtifacts.note, /overwritten by the correction/i);
  assert.match(evidence.historicalArtifacts.note, /PR #230/i);
  assert.equal(evidence.historicalPreCorrectionMeasurements.endgame.life, 1880);
  assert.equal(evidence.historicalPreCorrectionMeasurements.endgame.intelligence, 170);
  assert.equal(evidence.historicalPreCorrectionMeasurements.campaign.life, 1023);
  assert.notDeepEqual(
    evidence.historicalPreCorrectionMeasurements.endgame,
    evidence.measurements.endgame.metrics,
    'pre-correction values must not be retitled as corrected measurements',
  );
});

test('measurement identity ignores terminology-only metadata edits and detects metric changes', async () => {
  const historical = await readJson(experimentPath('spark-sorceress-ascendancy-comparison.json'));
  const mutated = structuredClone(historical);
  mutated.description = 'renamed terminology';
  mutated.baseline = 'renamed baseline label';
  mutated.preferredCandidate.rationale = 'renamed rationale';
  mutated.selectionRationale = 'renamed selection rationale';
  mutated.limitations = ['renamed limitation'];
  assert.equal(measurementIdentity(mutated), measurementIdentity(historical));

  const changed = structuredClone(historical);
  changed.checkpoints.campaign.ascendancies.Chronomancer.metrics.life += 1;
  assert.notEqual(measurementIdentity(changed), measurementIdentity(historical));
});

const decodeCode = (code) => inflateSync(
  Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64'),
).toString('utf8');
const specNodes = (code) => decodeCode(code).match(/<Spec nodes="([^"]*)"/)[1]
  .split(',').filter(Boolean).map(Number).sort((a, b) => a - b);
const xmlSection = (code, tag) => {
  const match = decodeCode(code).match(new RegExp(`<${tag}[\\s\\S]*?</${tag}>`));
  if (!match) throw new Error(`missing ${tag}`);
  return match[0];
};

test('corrected Chronomancer-vs-Stormweaver comparison is bounded, reproducible and draft-only', async () => {
  const comparison = await readJson(experimentPath('spark-sorceress-corrected-ascendancy-comparison.json'));
  const [seed, evidence, historical, report] = await Promise.all([
    readJson(lifecycleSeedPath),
    readJson(evidencePath),
    readJson(experimentPath('spark-sorceress-ascendancy-comparison.json')),
    readJson(lifecycleReportPath),
  ]);

  const historicalSidecar = evidence.historicalArtifacts.experiments
    .find((entry) => entry.path.endsWith('spark-sorceress-ascendancy-comparison.json'));
  assert.equal(comparison.source.correctedSeed.sha256, sha256(await readFile(lifecycleSeedPath)));
  assert.equal(comparison.source.correctedLifecycleAtMeasurement.verificationInputs.sha256, sha256(await readFile(lifecycleInputsPath)));
  assert.equal(comparison.source.correctedLifecycleAtMeasurement.verificationReport.sha256, sha256(await readFile(historicalLifecycleReportPath)));
  assert.match(comparison.source.correctedLifecycleAtMeasurement.note, /not modified by this route-comparison measurement/);
  assert.equal(comparison.source.correctedEvidence.sha256, sha256(await readFile(evidencePath)));
  assert.equal(comparison.source.correctedEvidence.correctedProfileSha256, evidence.correctedProfileSha256);
  assert.equal(comparison.source.historicalPriorComparison.historicalBaselineSha256, historicalSidecar.historicalBaselineSha256);
  assert.equal(comparison.source.historicalPriorComparison.measurementIdentitySha256, historicalSidecar.measurementIdentitySha256);
  assert.equal(comparison.source.historicalPriorComparison.measurementIdentitySha256, measurementIdentity(historical));
  assert.equal(comparison.source.historicalPriorComparison.laterTerminologyOnlyEdits, true);
  assert.equal(comparison.status, 'uncalibrated-experiment');
  assert.match(comparison.publication, /draft-only/);
  assert.match(comparison.noGlobalOptimum, /global/i);
  assert.match(comparison.methodology, /replace only the ascendancy/i);
  assert.match(comparison.routeGrantedSkillPolicy, /not a support/i);
  assert.equal(comparison.sourceSearchLimitations.length, 3);
  assert.match(comparison.sourceSearchLimitations.join(' '), /No exhaustive/i);
  assert(comparison.limitations.some((line) => /global optimum/i.test(line)));
  assert(comparison.limitations.some((line) => /acquisition/i.test(line)));
  assert(comparison.limitations.some((line) => /Satin/i.test(line)));

  const historicalRoutes = {
    campaign: {
      Chronomancer: [1579, 18678, 43128, 54194],
      Stormweaver: [64789, 65413, 49759, 13673],
    },
    endgame: {
      Chronomancer: [1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194],
      Stormweaver: [64789, 65413, 49759, 13673, 12488, 44484, 42522, 49189],
    },
  };
  const expected = {
    campaign: {
      Chronomancer: {
        codeSha256: report.checkpoints[0].codeSha256,
        inputSha256: report.checkpoints[0].inputSha256,
        hitDps: 112.66,
        manaRegen: 42.4,
        manaSpendRate: 30,
        speed: 1.8714285714286,
        life: 1107,
        energyShield: 330,
        ehp: 2786.0260776153,
        physicalMaxHit: 1437,
        intelligence: 95,
        gems: ['Spark', 'Rapid Casting I', 'Controlled Destruction'],
      },
      Stormweaver: {
        codeSha256: '07e17fc4cdd6716f13012bd789024a800cbc82e120159d2e356c5c333cf1d694',
        inputSha256: '58b1f16e001cc72c0496677a46a84a99e957ae5e5cde8ca822d7c37659dc2dc5',
        hitDps: 104.06,
        manaRegen: 44.1,
        manaSpendRate: 27.709923664122,
        speed: 1.7285714285714,
        life: 1107,
        energyShield: 330,
        ehp: 2786.0260776153,
        physicalMaxHit: 1437,
        intelligence: 95,
        gems: ['Spark', 'Rapid Casting I', 'Controlled Destruction'],
      },
    },
    endgame: {
      Chronomancer: {
        codeSha256: '92d0c0d6d375d58253eab676185a1f3607d598f7052041db95a2ebd3fd0e3848',
        inputSha256: 'ad5c50988305cd02e2d9a93a76928230cc38f7599a49a9ec0f69daf20081cfad',
        hitDps: 1081.2857142857,
        manaRegen: 123.4,
        manaSpendRate: 93.028229255774,
        speed: 2.0714285714286,
        life: 2027,
        energyShield: 474,
        ehp: 4613.7524919224,
        physicalMaxHit: 2501,
        intelligence: 172,
        gems: ['Spark', 'Rapid Casting I', 'Controlled Destruction', 'Inevitable Agony'],
      },
      Stormweaver: {
        codeSha256: 'c0de29b47996db19765f3133645e049cdc2d1f4b19da8c163ebed1a3c1cd5591',
        inputSha256: '00dfa674275431126ba5a028d7f8e8c24aceab8db29e36441343cd29483cf9ef',
        hitDps: 1006.7142857143,
        manaRegen: 126.9,
        manaSpendRate: 86.6124893071,
        speed: 1.9285714285714,
        life: 2027,
        energyShield: 474,
        ehp: 4613.7524919224,
        physicalMaxHit: 2501,
        intelligence: 172,
        gems: ['Spark', 'Rapid Casting I', 'Controlled Destruction'],
      },
    },
  };

  for (const stage of ['campaign', 'endgame']) {
    const checkpoint = comparison.checkpoints[stage];
    assert.equal(checkpoint.level, stage === 'campaign' ? 42 : 90);
    assert.deepEqual(checkpoint.baseSkillSetup, {
      name: 'Spark',
      level: stage === 'campaign' ? 10 : 20,
      supports: ['Rapid Casting I', 'Controlled Destruction'],
      weaponSet: 1,
      socketedRouteGrantedSkills: [],
    });
    assert.deepEqual(checkpoint.equipment, evidence.correctedProfile[stage]);
    const historicalOrdinary = historical.checkpoints[stage].currentOptimized.allocatedNodeIds
      .slice().sort((a, b) => a - b);
    assert.deepEqual(checkpoint.ordinaryAllocation.slice().sort((a, b) => a - b), historicalOrdinary);

    for (const routeName of ['Chronomancer', 'Stormweaver']) {
      const route = checkpoint.routes[routeName];
      const exp = expected[stage][routeName];
      assert.equal(route.ascendancy, routeName);
      assert.equal(route.codeSha256, exp.codeSha256);
      assert.equal(route.inputSha256, exp.inputSha256);
      assert.equal(route.inputXmlSha256, exp.inputSha256);
      assert.deepEqual(route.selectedAscendancyNodeIds, historicalRoutes[stage][routeName]);
      assert.deepEqual(route.pointCounts, checkpoint.pointCounts);
      assert.deepEqual(route.allocatedNodeIds, historical.checkpoints[stage].ascendancies[routeName]
        .allocatedNodeIds.slice().sort((a, b) => a - b));
      assert.deepEqual(route.gemRequirements.map((gem) => gem.name), exp.gems);
      assert.deepEqual(
        route.equipmentRequirements.map((entry) => entry.name).sort(),
        checkpoint.routes.Chronomancer.equipmentRequirements.map((entry) => entry.name).sort(),
        `${stage}/${routeName}: identical resolved equipment`,
      );
      assert.deepEqual(route.errors, []);
      assert.deepEqual(route.unsupportedMechanics, []);
      for (const key of ['hitDps', 'manaRegen', 'manaSpendRate', 'speed', 'life', 'energyShield', 'ehp', 'physicalMaxHit', 'intelligence']) {
        assert.equal(route.metrics[key], exp[key], `${stage}/${routeName}: ${key}`);
      }
      assert.deepEqual(specNodes(route.pobCode), route.allocatedNodeIds);
      assert.equal(/ascendClassId="([^"]*)"/.exec(decodeCode(route.pobCode))[1], routeName === 'Chronomancer' ? '2' : '1');
    }

    const chronomancer = checkpoint.routes.Chronomancer;
    const stormweaver = checkpoint.routes.Stormweaver;
    for (const tag of ['Items', 'Skills', 'Config']) {
      assert.equal(xmlSection(chronomancer.pobCode, tag), xmlSection(stormweaver.pobCode, tag), `${stage}: ${tag}`);
    }
    const chronomancerOrdinary = specNodes(chronomancer.pobCode)
      .filter((id) => id !== 22147 && !chronomancer.selectedAscendancyNodeIds.includes(id));
    const stormweaverOrdinary = specNodes(stormweaver.pobCode)
      .filter((id) => id !== 40721 && !stormweaver.selectedAscendancyNodeIds.includes(id));
    assert.deepEqual(chronomancerOrdinary, stormweaverOrdinary);
    assert.deepEqual(chronomancerOrdinary, checkpoint.ordinaryAllocation.slice().sort((a, b) => a - b));
  }

  assert.equal(comparison.checkpoints.campaign.routes.Chronomancer.pobCode, seed.progression[0].pobCode);
  assert.equal(comparison.checkpoints.endgame.routes.Chronomancer.pobCode, seed.progression[1].pobCode);
  assert.deepEqual(comparison.checkpoints.campaign.routes.Chronomancer.routeGrantedActiveSkills, []);
  assert.deepEqual(comparison.checkpoints.campaign.routes.Stormweaver.routeGrantedActiveSkills, []);
  const chronomancerEndgameSkills = comparison.checkpoints.endgame.routes.Chronomancer.routeGrantedActiveSkills;
  assert.deepEqual(chronomancerEndgameSkills.map((skill) => skill.outcome), ['Sands of Time', 'Inevitable Agony']);
  assert.deepEqual(chronomancerEndgameSkills.map((skill) => skill.oracleReportedAsGem), [false, true]);
  assert.deepEqual(chronomancerEndgameSkills.map((skill) => skill.resolution), [
    'tree-stat-only; no pinned gem entry',
    'oracle-reported-enabled-gem',
  ]);
  assert.deepEqual(comparison.checkpoints.endgame.routes.Stormweaver.routeGrantedActiveSkills, []);
  assert.deepEqual(
    comparison.checkpoints.endgame.routes.Stormweaver.unselectedRouteSkillNodes.map((skill) => skill.nodeId),
    [12882],
  );
  assert.match(comparison.checkpoints.endgame.inherentRouteSkillDifference, /not a pure ascendancy-stat comparison/);
  assert.equal(comparison.checkpoints.campaign.inherentRouteSkillDifference.includes('neither selected route grants'), true);
  assert.deepEqual(comparison.checkpoints.endgame.deltas, {
    hitDps: -74.5714285713999,
    hitDpsPercent: -6.896551724135369,
    ehp: 0,
    life: 0,
    energyShield: 0,
    physicalMaxHit: 0,
    intelligence: 0,
    manaRegen: 3.5,
    manaSpendRate: -6.415739948673988,
    speed: -0.14285714285720008,
  });
  assert.deepEqual(comparison.checkpoints.campaign.deltas, {
    hitDps: -8.599999999999994,
    hitDpsPercent: -7.6335877862595325,
    ehp: 0,
    life: 0,
    energyShield: 0,
    physicalMaxHit: 0,
    intelligence: 0,
    manaRegen: 1.7000000000000028,
    manaSpendRate: -2.2900763358779983,
    speed: -0.14285714285720008,
  });
});
