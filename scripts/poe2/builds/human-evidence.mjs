import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contract } from '../pob/oracle.mjs';
import { validatePoe2PatchFacts } from './patch-facts.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const stable = (value) => JSON.stringify(value);
export const RATING_AXES = ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'];
const urlIsHttps = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
};

export function validHumanEvidence(evidence, { seedSha256, oracleSha256, patchHash }) {
  const validSource = (item) => item &&
    typeof item.reviewer === 'string' && item.reviewer.trim() &&
    urlIsHttps(item.evidence) &&
    item.seedSha256 === seedSha256 &&
    item.oracleSha256 === oracleSha256 &&
    item.patchHash === patchHash;
  return validSource(evidence?.review) &&
    Array.isArray(evidence?.ratings) &&
    evidence.ratings.length === RATING_AXES.length &&
    new Set(evidence.ratings.map(({ axis }) => axis)).size === RATING_AXES.length &&
    evidence.ratings.every((rating) =>
      RATING_AXES.includes(rating.axis) &&
      Number.isFinite(rating.score) && rating.score >= 1 && rating.score <= 5 &&
      validSource(rating));
}

/**
 * Human sign-off is a sidecar, not measurement input. Its bindings refer to
 * the current seed, oracle report and patch facts without changing their hashes.
 */
export async function signPoe2Build({
  build, reviewer, evidenceUrl, ratings, seedsDir = resolve(ROOT, 'src/poe2/builds/seeds'),
  inputsDir = resolve(ROOT, 'src/poe2/builds/verification-inputs'),
  reportsDir = resolve(ROOT, 'src/poe2/builds/verification'),
  reviewDir = resolve(ROOT, 'src/poe2/builds/reviews'),
  patchFactsPath = resolve(ROOT, 'src/generated/poe2/builds/patch-facts.json'),
} = {}) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(build ?? '') ||
      !reviewer?.trim() || !urlIsHttps(evidenceUrl)) {
    throw new Error('usage: builds:sign --game=poe2 --build <id> --by <reviewer> --evidence <https-url> --rating <axis=1..5> --rating-evidence <axis=https-url> (repeat each rating option five times)');
  }
  if (!ratings || RATING_AXES.some((axis) => !Number.isFinite(ratings[axis]?.score) ||
      ratings[axis].score < 1 || ratings[axis].score > 5 || !urlIsHttps(ratings[axis].evidence))) {
    throw new Error(`all five ratings are required with HTTPS evidence: ${RATING_AXES.join(', ')}`);
  }
  let seedBytes;
  try {
    seedBytes = await readFile(join(seedsDir, `${build}.json`));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${build}: production seed not found; no sign-off was written`);
    throw error;
  }
  const [inputBytes, reportBytes, patchFactsBytes] = await Promise.all([
    readFile(join(inputsDir, `${build}.json`)),
    readFile(join(reportsDir, `${build}.json`)),
    readFile(patchFactsPath),
  ]);
  const seed = JSON.parse(seedBytes);
  const input = JSON.parse(inputBytes);
  const report = JSON.parse(reportBytes);
  const patchFacts = JSON.parse(patchFactsBytes);
  if (seed.id !== build || seed.lifecycle !== 'production') {
    throw new Error(`${build}: signing requires an existing production seed with matching id`);
  }
  if (!validatePoe2PatchFacts(patchFacts) || report.patchHash !== patchFacts.patchHash ||
      report.gameVersion !== contract.approval.gameVersion || report.pobCommit !== contract.commit) {
    throw new Error(`${build}: report or patch facts do not match the current pinned PoE 2 contract`);
  }
  const seedSha256 = sha256(seedBytes);
  const inputSha256 = sha256(inputBytes);
  const reportFacts = {
    seedSha256: report.seedSha256, gameVersion: report.gameVersion,
    pobCommit: report.pobCommit, patchHash: report.patchHash,
    inputSha256: report.inputSha256, checkpoints: report.checkpoints,
  };
  const expectedOracleSha256 = sha256(Buffer.from(stable(reportFacts)));
  if (report.status !== 'measured' || report.seedSha256 !== seedSha256 ||
      report.inputSha256 !== inputSha256 || report.oracleSha256 !== expectedOracleSha256 ||
      !Array.isArray(seed.progression) || !Array.isArray(report.checkpoints) ||
      report.checkpoints.length !== seed.progression.length ||
      report.checkpoints.some((checkpoint, index) => {
        const step = seed.progression[index];
        if (checkpoint.id !== step?.id ||
            checkpoint.pobCode !== step.pobCode ||
            !/^[a-f0-9]{64}$/.test(checkpoint.inputSha256 ?? '') ||
            !/^[a-f0-9]{64}$/.test(checkpoint.codeSha256 ?? '')) return true;
        return false;
      })) {
    throw new Error(`${build}: signing requires a current measurement report for every authored checkpoint`);
  }
  const binding = { reviewer, evidence: evidenceUrl, seedSha256, oracleSha256: report.oracleSha256, patchHash: patchFacts.patchHash };
  const humanEvidence = {
    review: binding,
    ratings: RATING_AXES.map((axis) => ({
      ...binding, axis, score: ratings[axis].score, evidence: ratings[axis].evidence,
    })),
  };
  if (!validHumanEvidence(humanEvidence, {
    seedSha256, oracleSha256: report.oracleSha256, patchHash: patchFacts.patchHash,
  })) throw new Error(`${build}: human evidence does not bind to current seed, report and patch facts`);
  const sidecar = {
    schemaVersion: 1, build, seedSha256, inputSha256,
    oracleSha256: report.oracleSha256, patchHash: patchFacts.patchHash,
    ...humanEvidence,
  };
  await mkdir(reviewDir, { recursive: true });
  await writeFile(join(reviewDir, `${build}.json`), `${JSON.stringify(sidecar, null, 2)}\n`);
  return sidecar;
}
