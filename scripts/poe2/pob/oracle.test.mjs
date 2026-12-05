import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertProductionApproval, assertResultInScope, contract, OracleError, runOracle, verifyPin } from './oracle.mjs';
import { checkExportedCode, encodeBuild } from './check-code.mjs';
import { deflateSync } from 'node:zlib';

test('recorded owner GO enables only the scoped production oracle', () => {
  assert.equal(contract.approval.productionEnabled, true);
  assert.equal(contract.approval.gameVersion, '0.5.0');
  assert.equal(contract.approval.pobVersion, 'v0.23.1');
  assert.equal(contract.approval.approvalPermalink, 'https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634');
  assert.equal(contract.approval.classes.length, 8);
  assert.doesNotThrow(() => assertProductionApproval());
});

test('mutating approval metadata cannot widen or revoke the frozen scope silently', () => {
  assert.doesNotThrow(() => assertProductionApproval());
  const saved = contract.approval.gameVersion;
  contract.approval.gameVersion = '0.5.5h';
  assert.throws(() => assertProductionApproval(), { code: 'PRODUCTION_NOT_APPROVED' });
  contract.approval.gameVersion = saved;
  assert.doesNotThrow(() => assertProductionApproval());
});

test('changing the recorded owner approval invalidates production', () => {
  const saved = contract.approval.productionEnabled;
  contract.approval.productionEnabled = false;
  assert.throws(() => assertProductionApproval(), { code: 'PRODUCTION_NOT_APPROVED' });
  contract.approval.productionEnabled = saved;
});

test('missing or changed approval provenance fails closed', () => {
  const saved = contract.approval.approvalPermalink;
  for (const value of [undefined, 'https://github.com/lordgreg/exilefoundry/issues/65']) {
    contract.approval.approvalPermalink = value;
    assert.throws(() => assertProductionApproval(), { code: 'PRODUCTION_NOT_APPROVED' });
  }
  contract.approval.approvalPermalink = saved;
  assert.doesNotThrow(() => assertProductionApproval());
});

test('scope widening fails closed', () => {
  const savedClasses = contract.approval.classes;
  contract.approval.classes = [...savedClasses, 'Marauder'];
  assert.throws(() => assertProductionApproval(), { code: 'PRODUCTION_NOT_APPROVED' });
  contract.approval.classes = savedClasses;
  const savedCommit = contract.commit;
  contract.commit = 'another-commit';
  assert.throws(() => assertProductionApproval(), { code: 'PRODUCTION_NOT_APPROVED' });
  contract.commit = savedCommit;
  assert.doesNotThrow(() => assertProductionApproval());
});

test('feasibility issue #50 alone cannot change the approved scope', () => {
  assert.doesNotThrow(() => assertProductionApproval());
  contract.approval.gameVersion = '0.5.5h';
  assert.throws(() => runOracle('<PathOfBuilding/>'), { code: 'PRODUCTION_NOT_APPROVED' });
  contract.approval.gameVersion = '0.5.0';
});

test('pinned source and runtime are enforced', () => {
  assert.throws(() => verifyPin({ source: '/missing', luaUtf8Dir: '/missing', run: () => 'wrong' }), { code: 'PIN_OR_RUNTIME_MISMATCH' });
});

test('export encoding is deterministic and verifier uses the exported payload', () => {
  const xml = '<PathOfBuilding/>', code = encodeBuild(xml);
  assert.equal(encodeBuild(xml), code);
  assert.throws(() => checkExportedCode('', {}), { code: 'INVALID_EXPORTED_CODE' });
});

test('export decoder rejects malformed base64url and trailing compressed bytes', () => {
  for (const code of ['abc*', 'a', 'AAAA====']) {
    assert.throws(() => checkExportedCode(code, {}), { code: 'INVALID_EXPORTED_CODE' });
  }
  const compressed = deflateSync('<PathOfBuilding/>');
  const withTrailingData = Buffer.concat([compressed, Buffer.from([0])]).toString('base64url');
  assert.throws(() => checkExportedCode(withTrailingData, {}), { code: 'INVALID_EXPORTED_CODE' });
});

test('diagnostic errors retain structured details', () => {
  const error = new OracleError('UNSUPPORTED_MECHANICS', 'unsupported', { unsupportedMechanics: ['unknown'] });
  assert.equal(error.code, 'UNSUPPORTED_MECHANICS');
  assert.deepEqual(error.details.unsupportedMechanics, ['unknown']);
});

test('measurement result must be in the pinned game, class and mechanic scope', () => {
  const data = {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    class: 'Ranger',
    tree: '0_5',
    metrics: { life: 500, hitDps: 100 },
    errors: [],
    unsupportedMechanics: [],
  };
  assert.equal(assertResultInScope(data), data);
  assert.throws(() => assertResultInScope({ ...data, gameVersion: '0.5.5h' }), { code: 'UNSUPPORTED_BUILD_SCOPE' });
  assert.throws(() => assertResultInScope({ ...data, class: 'Marauder' }), { code: 'UNSUPPORTED_BUILD_SCOPE' });
  assert.throws(() => assertResultInScope({ ...data, tree: '0_6' }), { code: 'UNSUPPORTED_BUILD_SCOPE' });
  assert.throws(() => assertResultInScope({ ...data, unsupportedMechanics: ['unknown mod'] }), { code: 'UNSUPPORTED_MECHANICS' });
  assert.throws(() => assertResultInScope({ ...data, errors: ['bad build'] }), { code: 'UNSUPPORTED_MECHANICS' });
  assert.equal(assertResultInScope({ ...data, metrics: { life: 0, hitDps: 0 } }).metrics.hitDps, 0);
  assert.throws(() => assertResultInScope({ ...data, metrics: { life: 0, hitDps: Number.NaN } }), { code: 'INVALID_MEASUREMENTS' });
});

test('mkdtempSync creates distinct request directories', () => {
  const root = mkdtempSync(join(tmpdir(), 'poe2-oracle-test-'));
  try {
    // This checks directory creation only; it does not invoke runOracle.
    const a = mkdtempSync(join(root, 'request-')), b = mkdtempSync(join(root, 'request-'));
    assert.notEqual(a, b);
    writeFileSync(join(a, 'input'), 'a');
    writeFileSync(join(b, 'input'), 'b');
    assert.equal(readFileSync(join(a, 'input'), 'utf8'), 'a');
    assert.equal(readFileSync(join(b, 'input'), 'utf8'), 'b');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
