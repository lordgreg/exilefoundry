#!/usr/bin/env node
// Build and measure the corrected Spark Chronomancer-vs-Stormweaver route
// comparison. This writes only the new draft experiment artifact; it never
// rewrites the corrected lifecycle seed, its verification inputs/report, the
// historical comparison, or any other historical file.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { checkExportedCode, encodeBuild } from '../pob/check-code.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const seedPath = resolve(ROOT, 'src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json');
const evidencePath = resolve(ROOT, 'src/poe2/builds/experiments/spark-sorceress-corrected-candidate-evidence.json');
const verificationInputsPath = resolve(ROOT, 'src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json');
const verificationReportPath = resolve(ROOT, 'src/poe2/builds/verification/spark-sorceress-chronomancer-draft.json');
const historicalPath = resolve(ROOT, 'src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json');
const outputPath = resolve(ROOT, 'src/poe2/builds/experiments/spark-sorceress-corrected-ascendancy-comparison.json');
const geometryPath = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const HISTORICAL_BASELINE_SHA256 = '35e4f7db5b665ab18925557f84b128d3241f118c972e163c6fb41b7db5db0687';
const HISTORICAL_MEASUREMENT_IDENTITY_SHA256 = '54cb66742e07409b77cb2d0a7f7ba1b25302fcfce6f63a548d0bb59589e86f47';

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
const seedBytes = readFileSync(seedPath);
const verificationInputsBytes = readFileSync(verificationInputsPath);
const verificationReportBytes = readFileSync(verificationReportPath);
const seed = JSON.parse(seedBytes);
const evidence = JSON.parse(readFileSync(evidencePath, 'utf8'));
const historical = JSON.parse(readFileSync(historicalPath, 'utf8'));
const geometry = JSON.parse(readFileSync(geometryPath, 'utf8'));

const CHRONOMANCER_START = 22147;
const STORMWEAVER_START = 40721;
const CHRONOMANCER_ROUTE = {
  campaign: [1579, 18678, 43128, 54194],
  endgame: [1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194],
};
const STORMWEAVER_ROUTE = {
  campaign: [64789, 65413, 49759, 13673],
  endgame: [64789, 65413, 49759, 13673, 12488, 44484, 42522, 49189],
};
const STAGE_INDEX = { campaign: 0, endgame: 1 };

function decodeCode(code) {
  return inflateSync(Buffer.from(code.replaceAll('-', '+').replaceAll('_', '/'), 'base64')).toString('utf8');
}

function replaceSpecNodes(xml, nodes) {
  const value = [...nodes].sort((a, b) => a - b).join(',');
  return xml.replace(/<Spec nodes="[^"]*"/, `<Spec nodes="${value}"`);
}

function replaceAscendancyClassId(xml, id) {
  return xml.replace(/ascendClassId="[^"]*"/, `ascendClassId="${id}"`);
}

function assertSameSet(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label} differs from the required route set`);
  }
}

function routeGrantedSkills(stage, routeNodes) {
  const skills = [];
  for (const nodeId of routeNodes) {
    const node = geometry.nodes.find((entry) => Number(entry.id) === nodeId);
    if (!node) throw new Error(`missing geometry node ${nodeId}`);
    for (const stat of node.stats ?? []) {
      const match = stat.match(/^Grants (?:Skill: )?(.+)$/);
      if (match) {
        skills.push({
          nodeId,
          nodeName: node.name,
          stat,
          outcome: match[1],
          source: 'src/generated/poe2/tree-geometry.json',
          resolution: 'tree-stat-only; no pinned gem entry',
        });
      }
    }
  }
  return skills;
}

function unselectedRouteSkills(stage, routeNodes) {
  return geometry.nodes
    .filter((node) => node.ascendancyName === 'Stormweaver' && !routeNodes.includes(Number(node.id)))
    .flatMap((node) => (node.stats ?? [])
      .map((stat) => ({ node, stat, match: stat.match(/^Grants (?:Skill: )?(.+)$/) }))
      .filter(({ match }) => match)
      .map(({ node, stat, match }) => ({
        nodeId: Number(node.id),
        nodeName: node.name,
        stat,
        outcome: match[1],
        selectedInThisRoute: false,
      })));
}

function measureRoute(stage, routeName, code) {
  const result = checkExportedCode(code);
  const expectedAscendancy = routeName;
  if (result.class !== 'Sorceress' || result.ascendancy !== expectedAscendancy || result.tree !== '0_5') {
    throw new Error(`${stage}/${routeName}: oracle identity mismatch: ${result.class}/${result.ascendancy}/${result.tree}`);
  }
  if (result.errors.length || result.unsupportedMechanics.length) {
    throw new Error(`${stage}/${routeName}: oracle reported errors or unsupported mechanics`);
  }
  return {
    ascendancy: result.ascendancy,
    ascendancyInternalId: routeName === 'Chronomancer' ? 'Sorceress2' : 'Sorceress1',
    ascendancyClassId: routeName === 'Chronomancer' ? 2 : 1,
    ascendancyStart: routeName === 'Chronomancer' ? CHRONOMANCER_START : STORMWEAVER_START,
    selectedAscendancyNodeIds: routeName === 'Chronomancer' ? CHRONOMANCER_ROUTE[stage] : STORMWEAVER_ROUTE[stage],
    allocatedNodeIds: result.allocatedNodeIds,
    pointCounts: result.pointCounts,
    weaponSetAssignments: result.weaponSetAssignments,
    pobCode: code,
    codeSha256: sha256(code),
    inputSha256: result.inputSha256,
    inputXmlSha256: result.inputSha256,
    gemRequirements: result.gemRequirements,
    equipmentRequirements: result.equipmentRequirements,
    metrics: result.metrics,
    errors: result.errors,
    unsupportedMechanics: result.unsupportedMechanics,
  };
}

const checkpoints = {};
for (const stage of ['campaign', 'endgame']) {
  const step = seed.progression[STAGE_INDEX[stage]];
  if (!step) throw new Error(`missing corrected ${stage} checkpoint`);
  const chronomancerCode = step.pobCode;
  const chronomancerXml = decodeCode(chronomancerCode);
  const chronomancerNodes = chronomancerXml.match(/<Spec nodes="([^"]*)"/)?.[1]
    .split(',').filter(Boolean).map(Number);
  if (!chronomancerNodes) throw new Error(`${stage}: missing corrected allocation`);
  const chronomancerSet = [...chronomancerNodes].sort((a, b) => a - b);

  // The ordinary (non-ascendancy) allocation must match the historical
  // comparison's non-ascendancy allocation exactly.
  const historicalOrdinary = historical.checkpoints[stage].currentOptimized.allocatedNodeIds.slice().sort((a, b) => a - b);
  const chronomancerOrdinary = chronomancerSet
    .filter((id) => id !== CHRONOMANCER_START && !CHRONOMANCER_ROUTE[stage].includes(id));
  assertSameSet(chronomancerOrdinary, historicalOrdinary, `${stage}: corrected ordinary allocation`);

  // Swap only the ascendancy start and selected route nodes.
  const stormweaverSet = [...chronomancerOrdinary, ...STORMWEAVER_ROUTE[stage], STORMWEAVER_START]
    .sort((a, b) => a - b);
  const historicalStormweaver = historical.checkpoints[stage].ascendancies.Stormweaver.allocatedNodeIds.slice().sort((a, b) => a - b);
  assertSameSet(stormweaverSet, historicalStormweaver, `${stage}: constructed Stormweaver allocation`);

  const stormweaverXml = replaceAscendancyClassId(
    replaceSpecNodes(chronomancerXml, stormweaverSet),
    1,
  );
  const stormweaverCode = encodeBuild(stormweaverXml);

  const chronomancer = measureRoute(stage, 'Chronomancer', chronomancerCode);
  const stormweaver = measureRoute(stage, 'Stormweaver', stormweaverCode);

  // The base skill/support setup is identical; route-granted skills are not
  // socketed supports.
  const expectedBaseGems = ['Spark', 'Rapid Casting I', 'Controlled Destruction'];
  for (const [routeName, route] of Object.entries({ Chronomancer: chronomancer, Stormweaver: stormweaver })) {
    const expectedRouteGems = stage === 'endgame' && routeName === 'Chronomancer'
      ? [...expectedBaseGems, 'Inevitable Agony']
      : expectedBaseGems;
    const names = route.gemRequirements.map((gem) => gem.name).sort();
    assertSameSet(names, [...expectedRouteGems].sort(), `${stage}/${routeName}: exact enabled gem set`);
  }

  const equipment = evidence.correctedProfile[stage];

  const deltas = {
    hitDps: stormweaver.metrics.hitDps - chronomancer.metrics.hitDps,
    hitDpsPercent: (stormweaver.metrics.hitDps / chronomancer.metrics.hitDps - 1) * 100,
    ehp: stormweaver.metrics.ehp - chronomancer.metrics.ehp,
    life: stormweaver.metrics.life - chronomancer.metrics.life,
    energyShield: stormweaver.metrics.energyShield - chronomancer.metrics.energyShield,
    physicalMaxHit: stormweaver.metrics.physicalMaxHit - chronomancer.metrics.physicalMaxHit,
    intelligence: stormweaver.metrics.intelligence - chronomancer.metrics.intelligence,
    manaRegen: stormweaver.metrics.manaRegen - chronomancer.metrics.manaRegen,
    manaSpendRate: stormweaver.metrics.manaSpendRate - chronomancer.metrics.manaSpendRate,
    speed: stormweaver.metrics.speed - chronomancer.metrics.speed,
  };

  const chronomancerRouteSkills = routeGrantedSkills(stage, CHRONOMANCER_ROUTE[stage]);
  const stormweaverRouteSkills = routeGrantedSkills(stage, STORMWEAVER_ROUTE[stage]);
  for (const skill of chronomancerRouteSkills) {
    const reported = chronomancer.gemRequirements.some((gem) => gem.name === skill.outcome);
    skill.oracleReportedAsGem = reported;
    skill.resolution = reported ? 'oracle-reported-enabled-gem' : 'tree-stat-only; no pinned gem entry';
  }
  for (const skill of stormweaverRouteSkills) {
    const reported = stormweaver.gemRequirements.some((gem) => gem.name === skill.outcome);
    skill.oracleReportedAsGem = reported;
    skill.resolution = reported ? 'oracle-reported-enabled-gem' : 'tree-stat-only; no pinned gem entry';
  }

  checkpoints[stage] = {
    level: stage === 'campaign' ? 42 : 90,
    pointCounts: chronomancer.pointCounts,
    ordinaryAllocation: chronomancerOrdinary,
    equipment,
    baseSkillSetup: {
      name: 'Spark',
      level: stage === 'campaign' ? 10 : 20,
      supports: ['Rapid Casting I', 'Controlled Destruction'],
      weaponSet: 1,
      socketedRouteGrantedSkills: [],
    },
    routes: {
      Chronomancer: {
        ...chronomancer,
        routeGrantedActiveSkills: chronomancerRouteSkills,
      },
      Stormweaver: {
        ...stormweaver,
        routeGrantedActiveSkills: stormweaverRouteSkills,
        unselectedRouteSkillNodes: unselectedRouteSkills(stage, STORMWEAVER_ROUTE[stage]),
      },
    },
    deltas,
    inherentRouteSkillDifference: chronomancerRouteSkills.length === 0 && stormweaverRouteSkills.length === 0
      ? 'None in this comparison: neither selected route grants an active skill at this checkpoint.'
      : `${chronomancerRouteSkills.length} Chronomancer route-granted active skill(s) versus ${stormweaverRouteSkills.length} Stormweaver route-granted active skill(s). The DPS metric is Spark hit DPS and is not a pure ascendancy-stat comparison.`,
  };
}

const artifact = {
  schemaVersion: 1,
  id: 'spark-sorceress-corrected-ascendancy-comparison',
  status: 'uncalibrated-experiment',
  publication: 'draft-only; not eligible for signing or publication',
  game: 'poe2',
  gameVersion: '0.5.0',
  pobVersion: 'v0.23.1',
  pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
  treeSourceBlobSha1: historical.treeSourceBlobSha1,
  description: 'Corrected Chronomancer-vs-Stormweaver route comparison using the corrected Spark candidate equipment and the owner-approved route node sets. Same checkpoint gear, same base skill/support setup, same ordinary allocation; only the ascendancy identity, start node and route nodes differ.',
  source: {
    correctedSeed: {
      path: 'src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json',
      sha256: sha256(seedBytes),
    },
    correctedLifecycleAtMeasurement: {
      note: 'These files were updated by the preceding candidate correction and were not modified by this route-comparison measurement.',
      verificationInputs: {
        path: 'src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-draft.json',
        sha256: sha256(verificationInputsBytes),
      },
      verificationReport: {
        path: 'src/poe2/builds/verification/spark-sorceress-chronomancer-draft.json',
        sha256: sha256(verificationReportBytes),
      },
    },
    correctedEvidence: {
      path: 'src/poe2/builds/experiments/spark-sorceress-corrected-candidate-evidence.json',
      sha256: sha256(readFileSync(evidencePath)),
      correctedProfileSha256: evidence.correctedProfileSha256,
    },
    historicalPriorComparison: {
      path: 'src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json',
      historicalBaselineSha256: HISTORICAL_BASELINE_SHA256,
      measurementIdentitySha256: HISTORICAL_MEASUREMENT_IDENTITY_SHA256,
      laterTerminologyOnlyEdits: true,
      note: 'The old Satin-based comparison is preserved as historical. Its measurement codes/metrics are pinned by measurementIdentitySha256; PR #230 may relabel terminology-only metadata without changing that identity. Its stale Satin Gloves and illegal Intelligence assumptions are not reused here.',
    },
  },
  method: {
    sameOrdinaryAllocation: true,
    sameEquipment: true,
    sameBaseSkillSetup: true,
    routeChange: 'Only the ascendancy class identity, ascendancy start node, and selected ascendancy route nodes differ. Chronomancer start 22147 and route nodes are replaced by Stormweaver start 40721 and the owner-approved Stormweaver route nodes.',
    ordinaryAllocationDefinition: 'The non-ascendancy node set, including the class start, matching the historical comparison currentOptimized allocation exactly at both checkpoints.',
    routeSource: 'The selected route node sets are the owner-approved route sets recorded in the historical comparison; the corrected ordinary allocation is unchanged from the corrected lifecycle seed.',
  },
  noGlobalOptimum: 'No route is declared a global, general, or gameplay optimum. This is a controlled modeled comparison for these exact inputs only.',
  methodology: 'Build each route from the corrected lifecycle seed codes, keep the exact corrected item texts, base skills and ordinary node set, replace only the ascendancy class id, ascendancy start node and selected route nodes, then measure each checkpoint with the pinned PoB2 oracle. Record exact codes, hashes, requirements, allocations and metrics; compare deltas without ranking the routes globally.',
  routeGrantedSkillPolicy: 'Route-granted active skills are recorded as route outcomes under routeGrantedActiveSkills. They are not added to baseSkillSetup.supports or socketed into Spark. Inevitable Agony is tree-granted by Chronomancer node 42035 and appears in the Chronomancer oracle gemRequirements only because the tree grants it; it is not a support.',
  sourceSearchLimitations: [
    'No exhaustive ascendancy, passive-tree or gear search was performed. The route node sets are the owner-approved #67 internal comparison sets.',
    'The corrected gear is a fixed modeled profile; no acquisition, quest/vendor/drop, trade or trial-completion evidence is established.',
    'The comparison is limited to the two checkpoints, one ordinary allocation and one gear profile. It does not establish global optimality or general ascendancy rankings.',
  ],
  trialAvailability: historical.trialAvailability,
  checkpoints,
  limitations: [
    'This is an uncalibrated, draft-only modeled comparison; it does not calibrate gates, set ratings, or establish gameplay quality.',
    'No route is a global optimum. The comparison holds one gear profile and one ordinary allocation fixed and is not a general ascendancy ranking.',
    'The corrected equipment remains a modeled scenario. Item, quest, vendor, drop, trade and trial acquisition are not established.',
    'Chronomancer has route-granted active skills at endgame that the owner-approved Stormweaver route does not; the recorded hit DPS is Spark hit DPS, not a pure ascendancy-stat comparison.',
    'Chronomancer node 10731 records "Grants Sands of Time"; pinned PoB2 does not report it as an enabled gem, so its active-skill status is not established. Inevitable Agony (node 42035) is oracle-reported as an enabled granted skill.',
    'The Stormweaver route does not allocate 12882 (Tempest Caller), so Elemental Storm is not a route outcome here. Adding it would change the route and point allocation.',
    'The old Satin-based comparison is preserved as historical. Its measurement identity is pinned; PR #230 may relabel terminology-only metadata, and its stale Satin Gloves and illegal Intelligence assumptions are not reused.',
  ],
  reproduction: {
    oracle: 'Pinned Path of Building 2 v0.23.1 commit 7d6f530cbdab20389ff8bc6ba97a37ac27f74e41, LuaJIT 2.1.1767980792, lua-utf8 0.3.0, game 0.5.0.',
    environment: 'POB2_SOURCE must point to the clean pinned checkout and POB2_LUA_UTF8_DIR to the pinned lua-utf8 runtime.',
    command: 'node scripts/poe2/builds/measure-corrected-ascendancy.mjs',
  },
};

if (measurementIdentity(historical) !== HISTORICAL_MEASUREMENT_IDENTITY_SHA256) {
  throw new Error('historical comparison measurement identity does not match the pinned route source');
}
if (evidence.correctedProfileSha256 !== sha256(JSON.stringify(evidence.correctedProfile))) {
  throw new Error('corrected equipment profile hash does not match the evidence file');
}
if (artifact.checkpoints.campaign.routes.Chronomancer.pobCode !== seed.progression[0].pobCode ||
    artifact.checkpoints.endgame.routes.Chronomancer.pobCode !== seed.progression[1].pobCode) {
  throw new Error('Chronomancer checkpoint code does not match the corrected lifecycle seed');
}

writeFileSync(outputPath, `${JSON.stringify(artifact, null, 2)}\n`);
console.log(JSON.stringify({
  output: 'src/poe2/builds/experiments/spark-sorceress-corrected-ascendancy-comparison.json',
  campaign: {
    chronomancer: {
      codeSha256: artifact.checkpoints.campaign.routes.Chronomancer.codeSha256,
      inputSha256: artifact.checkpoints.campaign.routes.Chronomancer.inputSha256,
      hitDps: artifact.checkpoints.campaign.routes.Chronomancer.metrics.hitDps,
      manaRegen: artifact.checkpoints.campaign.routes.Chronomancer.metrics.manaRegen,
      manaSpendRate: artifact.checkpoints.campaign.routes.Chronomancer.metrics.manaSpendRate,
    },
    stormweaver: {
      codeSha256: artifact.checkpoints.campaign.routes.Stormweaver.codeSha256,
      inputSha256: artifact.checkpoints.campaign.routes.Stormweaver.inputSha256,
      hitDps: artifact.checkpoints.campaign.routes.Stormweaver.metrics.hitDps,
      manaRegen: artifact.checkpoints.campaign.routes.Stormweaver.metrics.manaRegen,
      manaSpendRate: artifact.checkpoints.campaign.routes.Stormweaver.metrics.manaSpendRate,
    },
    deltas: artifact.checkpoints.campaign.deltas,
  },
  endgame: {
    chronomancer: {
      codeSha256: artifact.checkpoints.endgame.routes.Chronomancer.codeSha256,
      inputSha256: artifact.checkpoints.endgame.routes.Chronomancer.inputSha256,
      hitDps: artifact.checkpoints.endgame.routes.Chronomancer.metrics.hitDps,
      manaRegen: artifact.checkpoints.endgame.routes.Chronomancer.metrics.manaRegen,
      manaSpendRate: artifact.checkpoints.endgame.routes.Chronomancer.metrics.manaSpendRate,
    },
    stormweaver: {
      codeSha256: artifact.checkpoints.endgame.routes.Stormweaver.codeSha256,
      inputSha256: artifact.checkpoints.endgame.routes.Stormweaver.inputSha256,
      hitDps: artifact.checkpoints.endgame.routes.Stormweaver.metrics.hitDps,
      manaRegen: artifact.checkpoints.endgame.routes.Stormweaver.metrics.manaRegen,
      manaSpendRate: artifact.checkpoints.endgame.routes.Stormweaver.metrics.manaSpendRate,
    },
    deltas: artifact.checkpoints.endgame.deltas,
  },
}, null, 2));
