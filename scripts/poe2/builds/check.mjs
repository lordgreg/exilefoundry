#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExportedCode } from '../pob/check-code.mjs';
import { contract } from '../pob/oracle.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { createPointAccounting } from '../tree/points.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const stable = (value) => JSON.stringify(value);
const canonical = (value) => Array.isArray(value)
  ? value.map(canonical)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]))
    : value;
const same = (left, right) => stable(canonical(left)) === stable(canonical(right));
const tolerance = (expected) => Math.max(1e-6, Math.abs(expected) * 1e-6);

function assertMetrics(actual, expected, label) {
  if (!actual || !expected || Object.keys(actual).length !== Object.keys(expected).length) {
    throw new Error(`${label}: measurement metric set mismatch`);
  }
  for (const [key, value] of Object.entries(expected)) {
    if (!Number.isFinite(value) || !Number.isFinite(actual[key]) ||
        Math.abs(actual[key] - value) > tolerance(value)) {
      throw new Error(`${label}: measurement mismatch for ${key}`);
    }
  }
}

export async function checkPoe2Seeds({
  seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reportsDir = resolve(ROOT, 'src/poe2/builds/verification'),
  patchFactsPath = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
  patchFacts,
  checkCode = checkExportedCode,
  oracleOptions,
} = {}) {
  const facts = patchFacts ?? JSON.parse(await readFile(patchFactsPath, 'utf8'));
  if (!validatePoe2PatchFacts(facts)) throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  const files = (await readdir(seedsDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json')).map(({ name }) => name).sort();
  if (!files.length) throw new Error(`No PoE 2 build seeds found in ${seedsDir}`);
  for (const file of files) {
    const seedBytes = await readFile(join(seedsDir, file));
    const seed = JSON.parse(seedBytes);
    if (file !== `${seed.id}.json` || !Array.isArray(seed.progression) || !seed.progression.length) {
      throw new Error(`${file}: invalid authored seed identity or progression`);
    }
    const inputBytes = await readFile(join(inputsDir, file));
    const input = JSON.parse(inputBytes);
    const report = JSON.parse(await readFile(join(reportsDir, file), 'utf8'));
    const ids = seed.progression.map((step) => step.id);
    if (!Array.isArray(input.checkpoints) || input.checkpoints.length !== ids.length ||
        new Set(input.checkpoints.map((step) => step.id)).size !== ids.length ||
        ids.some((id) => !input.checkpoints.some((step) => step.id === id)) ||
        !Array.isArray(report.checkpoints) || report.checkpoints.length !== ids.length ||
        new Set(report.checkpoints.map((step) => step.id)).size !== ids.length ||
        ids.some((id) => !report.checkpoints.some((step) => step.id === id)) ||
        !same(ids, report.checkpoints.map((step) => step.id))) {
      throw new Error(`${file}: checkpoint inputs and report must cover every authored step exactly once`);
    }
    if (!['measured', 'draft'].includes(report.status) ||
        report.seedSha256 !== sha256(seedBytes) || report.inputSha256 !== sha256(inputBytes) ||
        report.patchHash !== facts.patchHash ||
        report.gameVersion !== contract.approval.gameVersion || report.pobCommit !== contract.commit) {
      throw new Error(`${file}: stale or unsupported verification report identity`);
    }
    const oracleFacts = {
      seedSha256: report.seedSha256, gameVersion: report.gameVersion,
      pobCommit: report.pobCommit, patchHash: report.patchHash,
      inputSha256: report.inputSha256, checkpoints: report.checkpoints,
    };
    if (report.oracleSha256 !== sha256(stable(oracleFacts))) throw new Error(`${file}: verification report hash mismatch`);
    for (const step of seed.progression) {
      const authored = input.checkpoints.find(({ id }) => id === step.id);
      const recorded = report.checkpoints.find(({ id }) => id === step.id);
      if (!step.pobCode || authored.pobCode !== step.pobCode || recorded.pobCode !== step.pobCode ||
          recorded.codeSha256 !== sha256(step.pobCode) ||
          !Array.isArray(step.expectedNodeIds) || !Array.isArray(step.expectedWeaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: checkpoint code or allocation expectations mismatch`);
      }
      let result;
      try { result = checkCode(step.pobCode, oracleOptions); } catch (error) {
        throw new Error(`${file}/${step.id}: exported code check failed: ${error.message}`);
      }
      if (result.class !== seed.class || (result.ascendancy === 'None' ? null : result.ascendancy) !== seed.ascendancy ||
          result.tree !== '0_5') throw new Error(`${file}/${step.id}: PoB2 code class, ascendancy, or tree mismatch`);
      if (result.inputSha256 !== recorded.inputSha256 || result.exportedCodeSha256 !== recorded.codeSha256 ||
          !same(result.allocatedNodeIds, step.expectedNodeIds) ||
          !same(result.allocatedNodeIds, recorded.allocatedNodeIds) ||
          !same(result.weaponSetAssignments, step.expectedWeaponSetAssignments) ||
          !same(result.weaponSetAssignments, recorded.weaponSetAssignments)) {
        throw new Error(`${file}/${step.id}: code hash or allocation mismatch`);
      }
      const measuredPointAccounting = createPointAccounting(result);
      if ((report.status === 'measured' && !recorded.pointAccounting) ||
          (recorded.pointAccounting && !same(recorded.pointAccounting, measuredPointAccounting))) {
        throw new Error(`${file}/${step.id}: point-accounting evidence mismatch`);
      }
      if ((Array.isArray(step.expectedGemNames) &&
          !same(result.gemRequirements?.map(({ name }) => name).sort(), [...step.expectedGemNames].sort())) ||
          (Array.isArray(step.expectedEquipmentNames) &&
          !same(result.equipmentRequirements?.map(({ name }) => name).sort(), [...step.expectedEquipmentNames].sort()))) {
        throw new Error(`${file}/${step.id}: code gem or equipment identity mismatch`);
      }
      assertMetrics(result.metrics, recorded.measurements, `${file}/${step.id}`);
    }
  }
  return { checked: files.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:check', { game: 'poe2' });
    const result = await checkPoe2Seeds();
    console.log(`Checked ${result.checked} PoE 2 build seed(s).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
