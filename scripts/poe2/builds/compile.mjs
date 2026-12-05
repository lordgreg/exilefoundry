#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';
import { validatePoe2Build } from './validate.mjs';
import { verifyPoe2Seeds } from './verify.mjs';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';
import { createPoe2AscendancyAllocationContract } from '../../../src/poe2/builds/ascendancy-allocation.ts';
import { validHumanEvidence } from './human-evidence.mjs';
import { validatePoe2Progression } from '../../../src/poe2/builds/progression.ts';
import { createPoe2ProgressionAdapter } from '../../../src/poe2/builds/progression-provider.ts';
import { POE2_SCOPE_OBLIGATIONS } from '../../../src/poe2/builds/scope-obligations.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DEFAULT_SEEDS = resolve(ROOT, 'src/poe2/builds/seeds');
const DEFAULT_VERIFICATION = resolve(ROOT, 'src/poe2/builds/verification');
const PRODUCTION_OUTPUT_RELATIVE = 'src/generated/poe2/builds';
const DEFAULT_OUTPUT = resolve(ROOT, PRODUCTION_OUTPUT_RELATIVE);
const DRAFT_OUTPUT_RELATIVE = '.cache/poe2-builds/drafts';
export const DRAFT_OUTPUT_DIR = resolve(ROOT, DRAFT_OUTPUT_RELATIVE);
const SCHEMA_PATH = resolve(ROOT, 'src/poe2/builds/schema/build.schema.json');
const RESERVED_OUTPUT_FILES = new Set(['index.json', 'patch-facts.json']);

/**
 * Drafts are inspection output, not catalogue output. The command line keeps
 * them in a git-ignored scratch directory so they can never replace the
 * committed production index or its per-build artifacts.
 */
export function resolveCompileOutput({ drafts = false, root = ROOT } = {}) {
  return resolve(root, drafts ? DRAFT_OUTPUT_RELATIVE : PRODUCTION_OUTPUT_RELATIVE);
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

async function listJsonFiles(directory, { allowMissing = false } = {}) {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT' && allowMissing) return [];
    if (error.code === 'ENOENT') throw new Error(`Required directory does not exist: ${directory}`);
    throw error;
  }
}

/**
 * Removes per-build artifacts that the current compilation no longer owns.
 * The output directory also holds `index.json` and the committed
 * `patch-facts.json`, and may hold unrelated files during local inspection, so
 * only a well-formed PoE 2 artifact whose id matches its file name is eligible
 * for deletion. Anything unreadable or unrecognised is left alone.
 */
async function pruneOrphanArtifacts(outputDir, artifactIds) {
  const entries = (await readdir(outputDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .filter((entry) => !RESERVED_OUTPUT_FILES.has(entry.name))
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    let artifact;
    try {
      artifact = JSON.parse(await readFile(join(outputDir, entry.name), 'utf8'));
    } catch {
      continue;
    }
    if (artifact?.schemaVersion !== 1 || artifact?.game !== 'poe2' ||
        typeof artifact.id !== 'string' || entry.name !== `${artifact.id}.json`) {
      continue;
    }
    if (artifactIds.has(artifact.id)) continue;
    await unlink(join(outputDir, entry.name));
  }
}

export function isEligibleVerification(report, seedHash, seed, patchHash, inputHash, humanEvidence) {
  const stepIds = new Set();
  const facts = report && {
    seedSha256: report.seedSha256,
    gameVersion: report.gameVersion,
    pobCommit: report.pobCommit,
    patchHash: report.patchHash,
    inputSha256: report.inputSha256,
    checkpoints: report.checkpoints,
  };
  const expectedOracleHash = facts ? sha256(Buffer.from(JSON.stringify(facts))) : '';
  return Boolean(report?.status === 'measured' &&
    report.gameVersion === contract.approval.gameVersion &&
    report.pobCommit === contract.commit &&
    report.patchHash === patchHash &&
    report.seedSha256 === seedHash &&
    report.inputSha256 === inputHash &&
    typeof report.oracleSha256 === 'string' && /^[a-f0-9]{64}$/.test(report.oracleSha256) &&
    report.oracleSha256 === expectedOracleHash &&
    humanEvidence?.seedSha256 === seedHash &&
    humanEvidence?.inputSha256 === inputHash &&
    humanEvidence?.oracleSha256 === report.oracleSha256 &&
    humanEvidence?.patchHash === patchHash &&
    humanEvidence?.schemaVersion === 1 &&
    humanEvidence?.build === seed.id &&
    validHumanEvidence(humanEvidence, {
      seedSha256: seedHash, oracleSha256: report.oracleSha256, patchHash,
    }) &&
    Array.isArray(report.checkpoints) &&
    report.checkpoints.length === seed.progression.length &&
    report.checkpoints.every((checkpoint) => {
      if (stepIds.has(checkpoint?.id)) return false;
      stepIds.add(checkpoint?.id);
      return Array.isArray(checkpoint.allocatedNodeIds) &&
      Array.isArray(checkpoint.weaponSetAssignments) &&
      checkpoint.measurements && typeof checkpoint.measurements === 'object' &&
      typeof checkpoint.pobCode === 'string' &&
      /^[A-Za-z0-9_-]+={0,2}$/.test(checkpoint.pobCode) &&
      /^[a-f0-9]{64}$/.test(checkpoint.inputSha256) &&
      /^[a-f0-9]{64}$/.test(checkpoint.codeSha256);
    }));
}

export async function compilePoe2Seeds({
  seedsDir = DEFAULT_SEEDS,
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  verificationDir = DEFAULT_VERIFICATION,
  reviewDir = resolve(ROOT, 'src/poe2/builds/reviews'),
  outputDir = DEFAULT_OUTPUT,
  schemaPath = SCHEMA_PATH,
  patchFactsPath = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
  allowDrafts = false,
} = {}) {
  const [schemaText, allNames, patchFactsText] = await Promise.all([
    readFile(schemaPath, 'utf8'),
    listJsonFiles(seedsDir),
    readFile(patchFactsPath, 'utf8'),
  ]);
  const patchFacts = JSON.parse(patchFactsText);
  if (!validatePoe2PatchFacts(patchFacts)) {
    throw new Error('Current PoE 2 patch facts do not match the pinned production contract');
  }
  const schema = JSON.parse(schemaText);
  const classified = [];
  for (const filename of allNames) {
    let seed;
    try {
      seed = JSON.parse(await readFile(join(seedsDir, filename), 'utf8'));
    } catch (error) {
      throw new Error(`${filename}: invalid JSON (${error.message})`);
    }
    if (!['production', 'draft'].includes(seed?.lifecycle)) {
      throw new Error(`${filename}: lifecycle must be "production" or "draft"`);
    }
    classified.push({ filename, seed });
  }
  const lifecycle = allowDrafts ? 'draft' : 'production';
  const names = classified.filter(({ seed }) => seed.lifecycle === lifecycle).map(({ filename }) => filename);
  const inputNames = new Set(await listJsonFiles(inputsDir, { allowMissing: true }));
  const hasCompleteInputs = names.length > 0 && names.every((filename) => inputNames.has(filename));
  // Draft compilation intentionally avoids PoB and cannot promote any report.
  // This lets incomplete candidates remain inspectable without treating old
  // verification files as current evidence.
  if (hasCompleteInputs && !allowDrafts) {
    await verifyPoe2Seeds({ seedsDir, inputsDir, reportsDir: verificationDir, patchFacts, lifecycle: 'production' });
  } else if (names.length > 0 && !allowDrafts) {
    throw new Error('Verification inputs are incomplete; use the explicit drafts mode to compile unpublished drafts.');
  }

  const artifacts = [];
  const eligible = [];
  const errors = [];
  for (const filename of names) {
    const bytes = await readFile(join(seedsDir, filename));
    let seed;
    try { seed = JSON.parse(bytes.toString('utf8')); } catch (error) {
      errors.push(`${filename}: invalid JSON (${error.message})`);
      continue;
    }
    const validation = validatePoe2Build(seed, schema);
    if (!validation.valid) {
      errors.push(`${filename}: ${validation.errors.join('; ')}`);
      continue;
    }
    if (filename !== `${seed.id}.json`) {
      errors.push(`${filename}: file name must match authored id "${seed.id}.json"`);
      continue;
    }
    const seedSha256 = sha256(bytes);
    let report;
    try {
      report = JSON.parse(await readFile(join(verificationDir, filename), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
    const inputBytes = hasCompleteInputs ? await readFile(join(inputsDir, filename)) : null;
    const inputHash = inputBytes ? sha256(inputBytes) : '';
    let humanEvidence;
    try {
      humanEvidence = JSON.parse(await readFile(join(reviewDir, filename), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
    // Even an otherwise eligible old report cannot turn --drafts into a
    // verification path. Draft artifacts carry no checkpoint measurements.
    const oracleVerified = !allowDrafts && hasCompleteInputs &&
      isEligibleVerification(report, seedSha256, seed, patchFacts.patchHash, inputHash, humanEvidence) &&
      report.checkpoints.every((checkpoint) => {
      const step = seed.progression.find(({ id }) => id === checkpoint.id);
      if (!step) return false;
      return checkpoint.id === step.id &&
          Array.isArray(step.expectedNodeIds) &&
          Array.isArray(step.expectedWeaponSetAssignments) &&
          typeof step.pobCode === 'string' &&
          checkpoint.pobCode === step.pobCode &&
          JSON.stringify(checkpoint.allocatedNodeIds) === JSON.stringify(step.expectedNodeIds) &&
          JSON.stringify(checkpoint.weaponSetAssignments) === JSON.stringify(step.expectedWeaponSetAssignments) &&
          checkpoint.codeSha256 === sha256(Buffer.from(checkpoint.pobCode));
      });
    let verified = oracleVerified;
    let progression;
    if (verified) {
      const progressionResult = validatePoe2Progression(seed, {
        registry: POE2_SCOPE_OBLIGATIONS,
        adapter: createPoe2ProgressionAdapter(seed, report, POE2_SCOPE_OBLIGATIONS),
      });
      if (progressionResult.status !== 'validated' || !progressionResult.result) {
        verified = false;
        errors.push(`${filename}: canonical PoE 2 progression validation failed: ${progressionResult.errors.join('; ')}`);
      }
      else progression = progressionResult.result;
    }
    const ascendancyOrder = seed.presentation?.ascendancyOrder;
    const ascendancyAllocation = Array.isArray(ascendancyOrder)
      ? createPoe2AscendancyAllocationContract({
          ascendancy: seed.ascendancy,
          orderedNodeIds: ascendancyOrder,
          checkpoints: report.checkpoints ?? [],
        })
      : undefined;
    const artifact = {
      ...seed,
      ...(ascendancyAllocation ? { ascendancyAllocation } : {}),
      evidence: {
        gameVersion: contract.approval.gameVersion,
        pobVersion: contract.approval.pobVersion,
        pobCommit: contract.commit,
        patchHash: patchFacts.patchHash,
        seedSha256,
        status: verified ? 'verified' : 'draft',
        checkpoints: verified ? report.checkpoints : [],
        ...(verified ? {
          oracleSha256: report.oracleSha256,
          review: humanEvidence.review,
          ratings: humanEvidence.ratings,
          progression: progression?.evidence ?? [],
          progressionUncertainties: progression?.uncertainties ?? [],
        } : {}),
      },
    };
    artifacts.push(artifact);
    if (verified) eligible.push({ id: seed.id, file: `${seed.id}.json`, seedSha256 });
  }
  if (errors.length) throw new Error(errors.join('\n'));

  await mkdir(outputDir, { recursive: true });
  for (const artifact of artifacts) await writeFile(join(outputDir, `${artifact.id}.json`), json(artifact));
  const index = {
    game: 'poe2',
    gameVersion: contract.approval.gameVersion,
    pobVersion: contract.approval.pobVersion,
    pobCommit: contract.commit,
    patchHash: patchFacts.patchHash,
    builds: eligible,
  };
  await writeFile(join(outputDir, 'index.json'), json(index));
  if (!allowDrafts) {
    await pruneOrphanArtifacts(outputDir, new Set(artifacts.map(({ id }) => id)));
  }
  return { artifacts, index };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const drafts = process.argv.includes('--drafts');
    const outputDir = resolveCompileOutput({ drafts });
    holdPipelineLock('poe2:builds:build', { game: 'poe2' });
    const { artifacts, index } = await compilePoe2Seeds({ allowDrafts: drafts, outputDir });
    console.log(`Compiled ${artifacts.length} PoE 2 build seed(s); ${index.builds.length} verified and catalogue-eligible.`);
    if (drafts) console.log(`Draft output: ${outputDir}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
