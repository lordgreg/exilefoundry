import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = dirname(fileURLToPath(import.meta.url));
export const contract = JSON.parse(readFileSync(join(moduleDir, 'contract.json'), 'utf8'));
const productionApproval = Object.freeze({
  commit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
  productionEnabled: true,
  productionIssue: 65,
  feasibilityIssue: 50,
  approvalPermalink: 'https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634',
  recordedAt: '2026-12-02',
  approvedBy: 'lordgreg',
  gameVersion: '0.5.0',
  pobVersion: 'v0.23.1',
  classes: Object.freeze([
    'Ranger', 'Huntress', 'Warrior', 'Mercenary',
    'Druid', 'Witch', 'Sorceress', 'Monk',
  ]),
});

export class OracleError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'OracleError';
    this.code = code;
    this.details = details;
  }
}

export function assertProductionApproval() {
  const approval = productionApproval;
  const recorded = contract.approval;
  if (contract.commit !== approval.commit ||
      approval.productionEnabled !== true || approval.productionIssue !== 65 ||
      approval.feasibilityIssue !== 50 || recorded.productionEnabled !== true ||
      recorded.productionIssue !== approval.productionIssue ||
      recorded.feasibilityIssue !== approval.feasibilityIssue ||
      recorded.approvalPermalink !== approval.approvalPermalink ||
      recorded.recordedAt !== approval.recordedAt ||
      recorded.approvedBy !== approval.approvedBy ||
      recorded.gameVersion !== approval.gameVersion ||
      recorded.pobVersion !== approval.pobVersion ||
      JSON.stringify(recorded.classes) !== JSON.stringify(approval.classes) ||
      JSON.stringify(recorded.limitations) !== JSON.stringify([
        'No claim of support for PoE 2 versions after 0.5.0.',
        'Unsupported or unrecognized enabled gems and item modifiers fail closed.',
        'PoB measurements do not establish gameplay quality, quest availability, or live-game legality.',
      ])) {
    throw new OracleError('PRODUCTION_NOT_APPROVED',
      'PoE 2 oracle approval does not match the recorded 0.5.0 / PoB2 v0.23.1 scope');
  }
}

function command(file, args, options) {
  try {
    return execFileSync(file, args, { encoding: 'utf8', timeout: 60_000, ...options }).trim();
  } catch (error) {
    throw new OracleError('PIN_OR_RUNTIME_MISMATCH', `${file} validation failed`, {
      status: error.status, stderr: error.stderr?.toString(), cause: error.message,
    });
  }
}

export function verifyPin({ source, luaUtf8Dir, run = command } = {}) {
  if (process.platform !== contract.runtime.platform || process.arch !== contract.runtime.arch ||
      process.versions.node !== contract.runtime.node) {
    throw new OracleError('PIN_OR_RUNTIME_MISMATCH', 'Unsupported Node platform/runtime', {
      platform: process.platform, arch: process.arch, node: process.versions.node,
    });
  }
  if (!source || !luaUtf8Dir) throw new OracleError('PIN_OR_RUNTIME_MISMATCH', 'POB2_SOURCE and POB2_LUA_UTF8_DIR are required');
  const revision = run('git', ['rev-parse', 'HEAD'], { cwd: source });
  if (revision !== contract.commit) throw new OracleError('PIN_OR_RUNTIME_MISMATCH', 'PoB2 source revision does not match the pinned commit', { expected: contract.commit, actual: revision });
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: source });
  if (dirty) throw new OracleError('PIN_OR_RUNTIME_MISMATCH', 'PoB2 source checkout must be clean', { dirty });
  const env = { ...process.env, LUA_CPATH: `${luaUtf8Dir}/?.so`, LUA_PATH: './?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua' };
  const versions = run('luajit', ['-e', 'io.write(jit.version,"\\n",require("lua-utf8").version)'], { cwd: join(source, 'src'), env }).split('\n');
  if (versions[0] !== `LuaJIT ${contract.runtime.luajit}` || versions[1] !== contract.runtime.luaUtf8) {
    throw new OracleError('PIN_OR_RUNTIME_MISMATCH', 'PoB2 Lua runtime does not match the pinned versions', { expected: contract.runtime, actual: versions });
  }
  return { source: resolve(source), env };
}

export function assertResultInScope(data) {
  const classes = productionApproval.classes;
  if (data?.errors?.length || data?.unsupportedMechanics?.length) {
    throw new OracleError('UNSUPPORTED_MECHANICS', 'PoB2 reported errors or unsupported build mechanics', {
      errors: data.errors, unsupportedMechanics: data.unsupportedMechanics,
    });
  }
  if (data?.gameVersion !== productionApproval.gameVersion ||
      data?.pobVersion !== productionApproval.pobVersion) {
    throw new OracleError('UNSUPPORTED_BUILD_SCOPE', 'PoB2 measurement version does not match the approved production scope', {
      expectedGameVersion: productionApproval.gameVersion,
      actualGameVersion: data?.gameVersion,
      expectedPobVersion: productionApproval.pobVersion,
      actualPobVersion: data?.pobVersion,
    });
  }
  if (!classes.includes(data?.class)) {
    throw new OracleError('UNSUPPORTED_BUILD_SCOPE', 'PoB2 class is outside the approved production scope', {
      supportedClasses: classes, actualClass: data?.class,
    });
  }
  if (data?.tree !== '0_5') {
    throw new OracleError('UNSUPPORTED_BUILD_SCOPE', 'PoB2 tree version is outside the approved production scope', {
      supportedTree: '0_5', actualTree: data?.tree,
    });
  }
  const metrics = data?.metrics;
  if (!metrics || !Number.isFinite(metrics.life) ||
      !Number.isFinite(metrics.hitDps) && !Number.isFinite(metrics.minionHitDps)) {
    throw new OracleError('INVALID_MEASUREMENTS', 'PoB2 did not return finite life and damage measurements', {
      metrics,
    });
  }
  return data;
}

export function runOracle(input, {
  source = process.env.POB2_SOURCE,
  luaUtf8Dir = process.env.POB2_LUA_UTF8_DIR,
  tempRoot = join(moduleDir, '../../../.cache/poe2-oracle'),
  spawn = spawnSync,
} = {}) {
  assertProductionApproval();
  const pin = verifyPin({ source, luaUtf8Dir });
  mkdirSync(resolve(tempRoot), { recursive: true });
  const work = mkdtempSync(join(resolve(tempRoot), 'request-'));
  try {
    const requestPath = join(work, 'input.xml');
    writeFileSync(requestPath, input);
    const result = spawn('luajit', [join(moduleDir, 'probe.lua'), requestPath], {
      cwd: join(pin.source, 'src'), env: { ...pin.env, POB2_ORACLE_WORK: work },
      encoding: 'utf8', timeout: 60_000, maxBuffer: 8 * 1024 * 1024,
    });
    if (result.error || result.status !== 0) throw new OracleError('ORACLE_PROCESS_FAILED', 'PoB2 oracle process failed', {
      status: result.status, stderr: result.stderr, cause: result.error?.message,
    });
    const rows = result.stdout.split(/\r?\n/).filter(line => line.startsWith('RESULT '));
    if (rows.length !== 1) throw new OracleError('INVALID_PROTOCOL', 'Oracle must emit exactly one RESULT record', { stdout: result.stdout, stderr: result.stderr });
    let data;
    try { data = JSON.parse(rows[0].slice(7)); } catch (error) {
      throw new OracleError('INVALID_PROTOCOL', 'Oracle emitted invalid JSON', { cause: error.message });
    }
    assertResultInScope(data);
    return Object.freeze({
      ...data,
      gameVersion: productionApproval.gameVersion,
      pobVersion: productionApproval.pobVersion,
      inputSha256: createHash('sha256').update(input).digest('hex'),
    });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
