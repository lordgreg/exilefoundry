#!/usr/bin/env node
import { basename, dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { compilePoe2Seeds } from './compile.mjs';
import { checkPoe2Seeds } from './check.mjs';
import { validatePoe2Progression } from '../../../src/poe2/builds/progression.ts';
import { createPoe2ProgressionAdapter } from '../../../src/poe2/builds/progression-provider.ts';
import { POE2_SCOPE_OBLIGATIONS } from '../../../src/poe2/builds/scope-obligations.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

export async function publishPoe2({
  validatePoe2Progression: validateProgression = validatePoe2Progression,
  registry = POE2_SCOPE_OBLIGATIONS,
  adapter,
  seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  outputDir = resolve(ROOT, 'src/generated/poe2/builds'),
  verificationDir = resolve(ROOT, 'src/poe2/builds/verification'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reviewDir = resolve(ROOT, 'src/poe2/builds/reviews'),
  patchFactsPath = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
  compile = compilePoe2Seeds,
  roundTrip = checkPoe2Seeds,
  renamePath = rename,
} = {}) {
  if (typeof validateProgression !== 'function' || !registry ||
      typeof roundTrip !== 'function') {
    throw new Error(
      'PoE 2 publication blocked: reviewed production progression registry and specialist adapter are unavailable; no artifact was written.',
    );
  }
  const names = (await readdir(seedsDir)).filter((name) => name.endsWith('.json')).sort();
  const validatedEvidence = new Map();
  const productionIds = new Set();
  for (const name of names) {
    const seed = JSON.parse(await readFile(join(seedsDir, name), 'utf8'));
    if (seed.lifecycle !== 'production') continue;
    if (typeof seed.id !== 'string' || productionIds.has(seed.id)) {
      throw new Error(`${name}: production seed id is missing or duplicated; no artifact was written`);
    }
    productionIds.add(seed.id);
    const report = adapter ? undefined : JSON.parse(await readFile(join(verificationDir, name), 'utf8'));
    const specialist = adapter ?? createPoe2ProgressionAdapter(seed, report, registry);
    const validation = validateProgression(seed, { registry, adapter: specialist });
    if (validation?.status !== 'validated' || !validation.result) {
      throw new Error(`${name}: canonical PoE 2 progression validation did not return validated`);
    }
    if (!Array.isArray(validation.result.evidence)) {
      throw new Error(`${name}: validated progression result is missing evidence array`);
    }
    validatedEvidence.set(seed.id, validation.result.evidence);
  }
  if (!productionIds.size) throw new Error('No production PoE 2 build seeds found; no artifact was written.');
  const parent = dirname(resolve(outputDir));
  await mkdir(parent, { recursive: true });
  const workspace = await mkdtemp(join(parent, `.${basename(outputDir)}.publish-`));
  const stageOutput = join(workspace, 'output');
  const stageReports = join(workspace, 'verification');
  const backup = join(parent, `.${basename(outputDir)}.backup-${randomUUID()}`);
  let backedUp = false;
  try {
    await mkdir(stageOutput);
    try { await cp(outputDir, stageOutput, { recursive: true, force: true }); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    await mkdir(stageReports);
    try { await cp(verificationDir, stageReports, { recursive: true, force: true }); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const compiled = await compile({
      outputDir: stageOutput, verificationDir: stageReports, reviewDir,
      patchFactsPath, seedsDir, allowDrafts: false,
    });
    const index = compiled?.index ?? JSON.parse(await readFile(join(stageOutput, 'index.json'), 'utf8'));
    const compiledIds = (index.builds ?? []).map(({ id }) => id);
    const eligible = new Set(compiledIds);
    for (const id of productionIds) {
      if (!eligible.has(id)) throw new Error(`${id}: production seed is not eligible for publication`);
    }
    if (compiledIds.length !== productionIds.size || eligible.size !== productionIds.size) {
      throw new Error('Compiled catalogue does not exactly match the production seed set; drafts or unexpected builds cannot be published');
    }
    for (const [id, evidence] of validatedEvidence) {
      const artifactPath = join(stageOutput, `${id}.json`);
      const artifact = JSON.parse(await readFile(artifactPath, 'utf8'));
      if (artifact.evidence?.status !== 'verified') {
        throw new Error(`${id}: compiled artifact is not verified`);
      }
      artifact.evidence.progression = evidence;
      await writeFile(artifactPath, `${JSON.stringify(artifact, null, 2)}\n`);
    }
    await roundTrip({ seedsDir, inputsDir, reportsDir: stageReports, patchFactsPath });
    try { await renamePath(outputDir, backup); backedUp = true; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    try {
      await renamePath(stageOutput, outputDir);
    } catch (error) {
      if (backedUp) await renamePath(backup, outputDir);
      backedUp = false;
      throw error;
    }
    if (backedUp) {
      try { await rm(backup, { recursive: true, force: true }); }
      catch { /* Successful promotion must not be rolled back for backup cleanup. */ }
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
  return { outputDir };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:publish', { game: 'poe2' });
    await publishPoe2();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
