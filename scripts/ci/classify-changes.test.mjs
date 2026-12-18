import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyChangedFiles } from './classify-changes.mjs';

const all = { builds: true, poe2_builds: true, meta: true, assets: true, promotion: false };
const none = { builds: false, poe2_builds: false, meta: false, assets: false, promotion: false };

test('documentation-only changes keep core CI only', () => {
  assert.deepEqual(classifyChangedFiles([
    'docs/DEPLOYMENT.md',
    'README.md',
    'agents/skills/poe-build-generator/SKILL.md',
  ]), none);
});

test('data-only changes select only the affected suites', () => {
  assert.deepEqual(classifyChangedFiles(['src/generated/poe1/economy.json']), {
    ...none,
    meta: true,
  });
  assert.deepEqual(classifyChangedFiles(['src/generated/poe2/economy.json']), {
    ...none,
    meta: true,
  });
});

test('PoE 1 build inputs select the PoE 1 build suite', () => {
  for (const file of ['src/builds-poe1/fireball.json', 'public/builds/fireball.pob']) {
    assert.deepEqual(classifyChangedFiles([file]), { ...none, builds: true }, file);
  }
});


test('shared build pipeline changes select both build suites', () => {
  const result = classifyChangedFiles(['scripts/builds-poe1/dispatch.mjs']);
  assert.equal(result.builds, true);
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

test('PoE 2 guides, exporter metadata and importer scripts select real import validation', () => {
  for (const file of [
    'src/builds-poe2/arc-stormweaver.json',
    'src/generated/poe2/pob2-metadata.json',
    'src/generated/poe2/pob2-known-import-differences.json',
    'scripts/builds-poe2/export-pob2.mjs',
  ]) {
    assert.equal(classifyChangedFiles([file]).poe2_builds, true, file);
  }
  assert.deepEqual(classifyChangedFiles(['scripts/ci/setup-pob-runtimes.sh']), all);
});
