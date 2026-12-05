import { POE2_PRODUCTION_VERSION, POE2_POB_COMMIT, type Poe2BuildArtifact, type Poe2CheckpointEvidence } from './catalogue.ts';

type JsonRecord = Record<string, unknown>;

async function sha256(text: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

/**
 * Validate a local draft bundle before exposing its report as guide evidence.
 * The raw JSON strings are used for hashes because report inputSha256 binds file bytes.
 */
export async function validateDraftGuideEvidence(
  seed: unknown,
  report: unknown,
  input: unknown,
  rawSeed: string,
  rawReport: string,
  rawInput: string,
  expectedPatchHash: string,
  digest: (text: string) => Promise<string> = sha256,
): Promise<{ ok: true; build: Poe2BuildArtifact } | { ok: false; reason: string }> {
  const fail = (reason: string) => ({ ok: false as const, reason });
  if (!isRecord(seed) || !isRecord(report) || !isRecord(input)) return fail('Draft evidence bundle is missing or malformed.');
  if (seed.lifecycle !== 'draft' || report.status !== 'draft') return fail('Only matching draft artifacts can be loaded for local review.');
  if (seed.game !== 'poe2' || seed.gameVersion !== POE2_PRODUCTION_VERSION ||
      report.gameVersion !== POE2_PRODUCTION_VERSION || report.pobCommit !== POE2_POB_COMMIT) {
    return fail('Draft game or PoB2 version pins do not match the supported guide scope.');
  }
  try {
    const seedHash = await digest(rawSeed);
    if (report.seedSha256 !== seedHash) return fail('Draft report does not match the current seed.');
    if (report.patchHash !== expectedPatchHash || !isHash(report.patchHash) ||
        report.inputSha256 !== await digest(rawInput)) {
      return fail('Draft report does not match the pinned patch facts or verification inputs.');
    }
    if (report.oracleSha256 !== await digest(JSON.stringify({
      seedSha256: report.seedSha256,
      gameVersion: report.gameVersion,
      pobCommit: report.pobCommit,
      patchHash: report.patchHash,
      inputSha256: report.inputSha256,
      checkpoints: report.checkpoints,
    }))) return fail('Draft report evidence digest is invalid.');
    if (await digest(rawReport) !== await digest(`${JSON.stringify(report, null, 2)}\n`)) {
      return fail('Draft report file is not canonical JSON.');
    }
    const steps = seed.progression;
    const checkpoints = report.checkpoints;
    const inputCheckpoints = input.checkpoints;
    if (!Array.isArray(steps) || steps.length === 0 || !Array.isArray(checkpoints) ||
        !Array.isArray(inputCheckpoints) || checkpoints.length !== steps.length ||
        inputCheckpoints.length !== steps.length) return fail('Draft checkpoints do not cover the authored progression.');
    const seen = new Set<string>();
    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index];
      const checkpoint = checkpoints[index];
      const inputCheckpoint = inputCheckpoints[index];
      if (!isRecord(step) || !isRecord(checkpoint) || !isRecord(inputCheckpoint) ||
          typeof step.id !== 'string' || seen.has(step.id) ||
          checkpoint.id !== step.id || inputCheckpoint.id !== step.id) {
        return fail('Draft checkpoint identities are missing, duplicated, or out of order.');
      }
      seen.add(step.id);
      if (typeof step.pobCode !== 'string' || checkpoint.pobCode !== step.pobCode ||
          inputCheckpoint.pobCode !== step.pobCode ||
          checkpoint.codeSha256 !== await digest(step.pobCode)) {
        return fail(`Draft checkpoint "${step.id}" does not match its exact PoB2 code.`);
      }
      if (!isHash(checkpoint.inputSha256) || !isRecord(checkpoint.measurements) ||
          !Object.values(checkpoint.measurements).every(Number.isFinite) ||
          !Array.isArray(checkpoint.allocatedNodeIds) ||
          !checkpoint.allocatedNodeIds.every((id) => Number.isSafeInteger(id)) ||
          !Array.isArray(checkpoint.weaponSetAssignments)) {
        return fail(`Draft checkpoint "${step.id}" has incomplete or invalid measurements.`);
      }
      if (checkpoint.inputSha256 !== await hashPobCodeInput(step.pobCode, digest)) {
        return fail(`Draft checkpoint "${step.id}" measurement input does not match its PoB2 code.`);
      }
    }
    return {
      ok: true,
      build: {
        ...seed,
        evidence: {
          gameVersion: report.gameVersion as string,
          pobVersion: 'v0.23.1',
          pobCommit: report.pobCommit as string,
          patchHash: report.patchHash as string,
          seedSha256: report.seedSha256 as string,
          status: 'draft',
          checkpoints: checkpoints as unknown as Poe2CheckpointEvidence[],
          oracleSha256: report.oracleSha256 as string,
        },
      } as unknown as Poe2BuildArtifact,
    };
  } catch {
    return fail('Draft evidence could not be validated. Check the local report, input, and browser crypto support.');
  }
}

async function hashPobCodeInput(
  code: string,
  digest: (text: string) => Promise<string>,
): Promise<string> {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(code) || code.length % 4 === 1) return '';
  const base64 = code.replaceAll('-', '+').replaceAll('_', '/').replace(/=+$/, '');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  const compressed = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
  return digest(await new Response(stream).text());
}
