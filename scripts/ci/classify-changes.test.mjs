import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyChangedFiles } from './classify-changes.mjs';

const all = { builds: true, poe2_builds: true, skill: true, meta: true, assets: true, promotion: false };
const none = { builds: false, poe2_builds: false, skill: false, meta: false, assets: false, promotion: false };

test('documentation-only changes keep core CI only', () => {
  assert.deepEqual(classifyChangedFiles(['docs/DEPLOYMENT.md', 'README.md']), none);
});

test('data-only changes select only the affected suites', () => {
  assert.deepEqual(classifyChangedFiles(['src/generated/economy.json']), {
    ...none,
    meta: true,
  });
  assert.deepEqual(classifyChangedFiles(['src/generated/poe2/economy.json']), {
    ...none,
    meta: true,
  });
});

test('PoE 1 build inputs select the PoE 1 build suite', () => {
  const result = classifyChangedFiles(['src/builds/fireball.yaml']);
  assert.equal(result.builds, true);
  assert.equal(result.meta, false);
  assert.equal(result.poe2_builds, false);
});

test('PoE 2 build inputs select the PoE 2 build suite', () => {
  const result = classifyChangedFiles(['scripts/poe2/builds/compile.mjs']);
  assert.equal(result.poe2_builds, true);
  assert.equal(result.builds, false);
});

test('shared build pipeline changes select both build suites', () => {
  const result = classifyChangedFiles(['scripts/builds/dispatch.mjs']);
  assert.equal(result.builds, true);
  assert.equal(result.poe2_builds, true);
});

test('workflow, lockfile and shared source changes select every suite', () => {
  for (const file of ['.github/workflows/ci.yml', 'package-lock.json', 'src/core/filter/generate.ts', 'src/ui/BuildsPage.tsx']) {
    assert.deepEqual(classifyChangedFiles([file]), all, file);
  }
});

test('promotion and dispatch runs are always comprehensive', () => {
  assert.deepEqual(classifyChangedFiles([], { comprehensive: true }), {
    ...all,
    promotion: true,
  });
});

test('an empty changed-file list is not comprehensive', () => {
  assert.deepEqual(classifyChangedFiles([]), none);
});
