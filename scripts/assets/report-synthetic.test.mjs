import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('synthetic report CLI serializes the core report and exits successfully', () => {
  const run = () => spawnSync(process.execPath, ['scripts/assets/report-synthetic.mjs'], { encoding: 'utf8' });
  const a = run();
  const b = run();
  assert.equal(a.status, 0);
  assert.equal(a.stdout, b.stdout);
  const report = JSON.parse(a.stdout);
  assert.equal(report.findings.some(({ severity }) => severity === 'critical'), false);
  assert.equal(report.findings.some(({ code }) => code === 'MISSING_ARTWORK'), true);
  assert.equal(report.coverage.length, 2);
});

test('synthetic report CLI exits nonzero only for a critical finding', () => {
  const result = spawnSync(process.execPath, ['scripts/assets/report-synthetic.mjs', '--critical-fixture'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).findings.some(({ severity }) => severity === 'critical'), true);
});
