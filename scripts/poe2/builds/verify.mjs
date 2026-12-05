#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { loadPoe2TreeSource } from '../tree/geometry-source.mjs';
import { validateAscendancyAwardOrder, validateProgression } from '../tree/progression.mjs';
import { assessOrdinaryPointLegality, createPointAccounting } from '../tree/points.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';
import { treeAllocationDelta } from '../../../src/core/builds/tree-route.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const stable = (value) => JSON.stringify(value);

function readCurrentPatchFacts(path = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json')) {
  const facts = JSON.parse(readFileSync(path, 'utf8'));
  if (!validatePoe2PatchFacts(facts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  return facts;
}

export function matchesAuthoredIdentity(result, seed) {
  const ascendancy = result.ascendancy === 'None' ? null : result.ascendancy;
  return result.class === seed.class &&
    ascendancy === seed.ascendancy &&
    result.tree === '0_5';
}

// Runs the offline tree/progression validators over the measured checkpoint
// sequence. `respecEvidence` stays an authored declaration; this does not
// establish a point budget or live-client legality.
export function validateMeasuredTreeEvidence({ file, seed, measuredCheckpoints, treeSource }) {
  const orderedCheckpoints = seed.progression.map((step, index) => ({
    id: step.id,
    kind: step.kind,
    allocatedNodeIds: measuredCheckpoints[index]?.allocatedNodeIds,
    weaponSetAssignments: measuredCheckpoints[index]?.weaponSetAssignments,
    respecEvidence: step.respecEvidence,
    pointAccounting: measuredCheckpoints[index]?.pointAccounting,
  }));
  const result = validateProgression(
    { class: seed.class, ascendancy: seed.ascendancy, orderedCheckpoints },
    treeSource,
  );
  if (!result.valid) throw new Error(`${file}: ${result.errors.join('; ')}`);
  const ascendancyOrder = seed.presentation?.ascendancyOrder;
  if (Array.isArray(ascendancyOrder)) {
    const errors = validateAscendancyAwardOrder({
      className: seed.class,
      ascendancy: seed.ascendancy,
      orderedNodeIds: ascendancyOrder,
      measuredCheckpoints,
    }, treeSource);
    if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  }
  return result;
}

function ordinaryAllocationTopology(treeSource, className) {
  const entries = Object.entries(treeSource.nodes)
    .filter(([, node]) => !node.ascendancyName)
    .map(([id, node]) => [Number(id), node]);
  const ids = new Set(entries.map(([id]) => id));
  const nodes = entries.map(([id, node]) => ({
    id,
    name: node.name ?? '',
    x: 0,
    y: 0,
    notable: node.notable === true,
    keystone: false,
  }));
  const edges = [];
  const seenEdges = new Set();
  for (const [id, node] of entries) {
    for (const connection of node.connections ?? []) {
      const other = Number(connection.id);
      if (!ids.has(other) || id === other) continue;
      const key = `${Math.min(id, other)}:${Math.max(id, other)}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edges.push([id, other]);
    }
  }
  const start = entries.find(([, node]) => node.classesStart?.includes(className))?.[0];
  if (start === undefined) throw new Error(`No passive-tree start node for ${className}`);
  return { nodes, edges, start };
}

// Check independently verifiable point-budget correctness. Unknown trial
// acquisition timing remains an explicit player-facing condition, not a
// performance or publication blocker.
export function productionLegalityBlockers(checkpoints, seed = null) {
  const blockers = [];
  const hasAscendancyPoints = checkpoints.some((checkpoint) =>
    (checkpoint.pointAccounting?.counts?.ascendancy ?? 0) > 0);
  if (hasAscendancyPoints && !Array.isArray(seed?.presentation?.ascendancyOrder)) {
    blockers.push('ascendancy award order with major-notable milestones is not established');
  }
  for (const checkpoint of checkpoints) {
    const accounting = checkpoint.pointAccounting;
    const ordinary = assessOrdinaryPointLegality(
      accounting?.observedLevel,
      accounting?.counts?.ordinary,
    );
    if (ordinary.status === 'fail') {
      blockers.push(`${checkpoint.id}: ordinary allocation ${ordinary.allocated} exceeds the level cap ${ordinary.available}`);
    }

    const weaponSetPoints = (accounting?.counts?.weaponSet1 ?? 0) +
      (accounting?.counts?.weaponSet2 ?? 0);
    if (weaponSetPoints > 0) {
      const modeledCap = accounting?.estimate?.weaponSetCap;
      if (!Number.isSafeInteger(modeledCap)) {
        blockers.push(`${checkpoint.id}: weapon-set point cap is unknown`);
      } else if (weaponSetPoints > modeledCap) {
        // PoB2's cap is a model observation, not accepted game-rule evidence.
        // Keep this conditional rather than claiming a game-rule failure.
        blockers.push(`${checkpoint.id}: weapon-set allocation exceeds the modeled cap; game legality remains unknown`);
      }
    }
  }
  return blockers;
}

export function validateMeasuredSkillSupports({ file, step, seed, gemRequirements }) {
  const expectedSupports = (step.expectedSupports ??
    seed.skills.flatMap(({ supports }) => supports)).sort();
  const measuredSupports = gemRequirements.filter(({ support }) => support).map(({ name }) => name).sort();
  if (stable(measuredSupports) !== stable(expectedSupports)) {
    throw new Error(`${file}/${step.id}: measured support gems do not match the authored skills`);
  }
  const supportedSkills = new Map(
    seed.skills.flatMap((skill) => skill.supports.map((support) => [support, skill.name])),
  );
  for (const skill of seed.skills) {
    if (!gemRequirements.some(({ name, support }) => name === skill.name && support === false)) {
      throw new Error(`${file}/${step.id}: authored skill "${skill.name}" was not measured as an active gem`);
    }
  }
  for (const supportName of expectedSupports) {
    const skillName = supportedSkills.get(supportName);
    if (!skillName) {
      throw new Error(`${file}/${step.id}: support "${supportName}" is not declared for an authored skill`);
    }
    const support = gemRequirements.find(({ name, support: isSupport }) =>
      name === supportName && isSupport === true);
    if (!support) {
      throw new Error(`${file}/${step.id}: authored support "${supportName}" was not measured`);
    }
    if (!support.compatibleSkills?.includes(skillName)) {
      throw new Error(`${file}/${step.id}: support "${supportName}" does not apply to authored skill "${skillName}"`);
    }
  }
}

export function validateMeasuredCharacterRequirements({
  file = 'PoE 2 build',
  step,
  level,
  metrics,
  gemRequirements = [],
  equipmentRequirements = [],
}) {
  const check = ({ name, str = 0, dex = 0, int = 0, requiredLevel = 0, level: itemLevel = 0 }) => {
    if (requiredLevel > level || itemLevel > level) {
      const required = Math.max(requiredLevel, itemLevel);
      throw new Error(
        `${file}/${step.id}: ${name} requires character level ${required}; character is level ${level}`,
      );
    }
    for (const [attribute, required, actual] of [
      ['strength', str, metrics.strength],
      ['dexterity', dex, metrics.dexterity],
      ['intelligence', int, metrics.intelligence],
    ]) {
      if (required > actual) {
        throw new Error(
          `${file}/${step.id}: ${name} requires ${required} ${attribute}; character has ${actual}`,
        );
      }
    }
  };
  for (const requirement of [...gemRequirements, ...equipmentRequirements]) check(requirement);
}

export async function verifyPoe2Seeds({
  seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reportsDir = resolve(ROOT, 'src/poe2/builds/verification'),
  oracleOptions,
  draftsOnly = false,
  lifecycle = draftsOnly ? 'draft' : 'production',
  checkCode = checkExportedCode,
  patchFacts = readCurrentPatchFacts(),
} = {}) {
  if (contract.approval.productionEnabled !== true) throw new Error('PoE 2 production verification is disabled');
  if (!validatePoe2PatchFacts(patchFacts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  if (!['production', 'draft'].includes(lifecycle)) {
    throw new Error('Lifecycle must be "production" or "draft"');
  }
  let files;
  try {
    files = (await readdir(seedsDir)).filter((file) => file.endsWith('.json')).sort();
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`PoE 2 seed directory does not exist: ${seedsDir}`);
    throw error;
  }
  if (files.length === 0) throw new Error(`No PoE 2 build seeds found in ${seedsDir}`);
  files = (await Promise.all(files.map(async (file) => {
    const seed = JSON.parse(await readFile(join(seedsDir, file)));
    if (!['production', 'draft'].includes(seed?.lifecycle)) {
      throw new Error(`${file}: lifecycle must be "production" or "draft"`);
    }
    return { file, seed };
  }))).filter(({ seed }) => seed.lifecycle === lifecycle).map(({ file }) => file);
  if (files.length === 0) return;
  const tree = loadPoe2TreeSource({
    approval: { ...contract.approval, commit: contract.commit },
  });
  if (!tree.valid) {
    throw new Error(`PoE 2 tree geometry does not match the pinned production contract: ${tree.errors.join('; ')}`);
  }
  await mkdir(reportsDir, { recursive: true });
  for (const file of files) {
    const seedBytes = await readFile(join(seedsDir, file));
    const seed = JSON.parse(seedBytes);
    const inputBytes = await readFile(join(inputsDir, file));
    const input = JSON.parse(inputBytes);
    if (Object.hasOwn(input, 'humanEvidence')) {
      throw new Error(`${file}: human sign-off belongs in builds/reviews/<id>.json, outside measurement inputs`);
    }
    if (!Array.isArray(input.checkpoints) || input.checkpoints.length !== seed.progression.length ||
        new Set(input.checkpoints.map((c) => c?.id)).size !== input.checkpoints.length ||
        input.checkpoints.some((checkpoint, index) => checkpoint?.id !== seed.progression[index]?.id)) {
      throw new Error(`${file}: checkpoint inputs must cover every authored step exactly once in authored order`);
    }
    const checkpoints = [];
    const allocationTopology = ordinaryAllocationTopology(tree.source, seed.class);
    let previousOrdinaryNodeIds = [];
    for (const [index, step] of seed.progression.entries()) {
      if (!Array.isArray(step.expectedNodeIds) || !Array.isArray(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: measurement requires complete allocation expectations`);
      }
      if (!Number.isInteger(step.order) || step.order < 1 ||
          (index > 0 && step.order <= seed.progression[index - 1].order)) {
        throw new Error(`${file}/${step.id}: checkpoint order must increase in the authored sequence`);
      }
      const authored = input.checkpoints[index];
      if (typeof step.pobCode !== 'string' || authored.pobCode !== step.pobCode) {
        throw new Error(`${file}/${step.id}: verification code must exactly match the authored progression code`);
      }
      const result = checkCode(authored.pobCode, oracleOptions);
      if (!matchesAuthoredIdentity(result, seed)) {
        throw new Error(`${file}/${step.id}: PoB2 code class, ascendancy, or tree mismatch`);
      }
      const gemNames = result.gemRequirements?.map(({ name }) => name).sort();
      const equipmentNames = result.equipmentRequirements?.map(({ name }) => name).sort();
      if (Array.isArray(step.expectedGemNames) &&
          stable(gemNames) !== stable([...step.expectedGemNames].sort())) {
        throw new Error(`${file}/${step.id}: measured gem names do not match the authored expectations`);
      }
      validateMeasuredSkillSupports({ file, step, seed, gemRequirements: result.gemRequirements ?? [] });
      validateMeasuredCharacterRequirements({
        file,
        step,
        level: result.level,
        metrics: result.metrics,
        gemRequirements: result.gemRequirements ?? [],
        equipmentRequirements: result.equipmentRequirements ?? [],
      });
      if (Array.isArray(step.expectedEquipmentNames) &&
          stable(equipmentNames) !== stable([...step.expectedEquipmentNames].sort())) {
        throw new Error(`${file}/${step.id}: measured equipment names do not match the authored expectations`);
      }
      if (stable(result.allocatedNodeIds) !== stable(step.expectedNodeIds) ||
          stable(result.weaponSetAssignments) !== stable(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: measured passive-tree allocation does not match the authored expectations`);
      }
      const ordinaryNodeIds = result.allocatedNodeIds
        .filter((id) => !tree.source.nodes[String(id)]?.ascendancyName)
        .sort((a, b) => a - b);
      let allocationDelta;
      try {
        allocationDelta = treeAllocationDelta({
          ...allocationTopology,
          previous: previousOrdinaryNodeIds,
          current: ordinaryNodeIds,
        });
      } catch (error) {
        throw new Error(
          `${file}/checkpoint ${step.id}: ordinary allocation tree is not connected: ${error.message}`,
        );
      }
      checkpoints.push({
        id: step.id, pobCode: authored.pobCode,
        allocatedNodeIds: result.allocatedNodeIds,
        allocationDelta,
        weaponSetAssignments: result.weaponSetAssignments,
        pointAccounting: createPointAccounting(result),
        measurements: result.metrics,
        inputSha256: result.inputSha256, codeSha256: result.exportedCodeSha256,
      });
      previousOrdinaryNodeIds = ordinaryNodeIds;
    }
    validateMeasuredTreeEvidence({ file, seed, measuredCheckpoints: checkpoints, treeSource: tree.source });
    if (!draftsOnly) {
      const blockers = productionLegalityBlockers(checkpoints, seed);
      if (blockers.length) {
        throw new Error(`${file}: production legality is not established: ${blockers.join('; ')}`);
      }
    }
    const oracleFacts = {
      seedSha256: sha256(seedBytes),
      gameVersion: contract.approval.gameVersion,
      pobCommit: contract.commit,
      patchHash: patchFacts.patchHash,
      inputSha256: sha256(inputBytes),
      checkpoints,
    };
    const oracleSha256 = sha256(stable(oracleFacts));
    const report = {
      ...oracleFacts, status: draftsOnly ? 'draft' : 'measured', oracleSha256,
      review: null,
      ratings: [],
    };
    await writeFile(join(reportsDir, file), `${JSON.stringify(report, null, 2)}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  holdPipelineLock('poe2:builds:verify', { game: 'poe2' });
  const draftsOnly = process.argv.includes('--drafts');
  verifyPoe2Seeds({ draftsOnly }).then(() => console.log(
    draftsOnly
      ? 'PoE 2 draft checkpoint measurements complete.'
      : 'PoE 2 checkpoint verification complete.',
  ))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
