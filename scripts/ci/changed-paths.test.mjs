import assert from 'node:assert/strict';
import test from 'node:test';
import { changedPaths, unexpectedPaths } from './changed-paths.mjs';

const STATUS = [
  ' M src/generated/poe1/economy.json',
  '?? src/generated/poe2/economy.json',
  'R  src/generated/poe1/old.json -> src/generated/poe1/new.json',
  ' M docs/review/asset-upstream-state.json',
].join('\n');

test('reads modified, untracked and renamed porcelain paths', () => {
  assert.deepEqual(changedPaths(STATUS), [
    'src/generated/poe1/economy.json',
    'src/generated/poe2/economy.json',
    'src/generated/poe1/old.json',
    'src/generated/poe1/new.json',
    'docs/review/asset-upstream-state.json',
  ]);
});

test('accepts an exact generated file and an allowed directory prefix', () => {
  const paths = changedPaths(STATUS);
  assert.deepEqual(
    unexpectedPaths(
      paths,
      ['src/generated/poe1/economy.json', 'src/generated/poe2/economy.json'],
      ['src/generated/poe1'],
    ),
    ['docs/review/asset-upstream-state.json'],
  );
});

test('does not treat a sibling directory with the same prefix as allowed', () => {
  assert.deepEqual(
    unexpectedPaths(['src/generated/poe1x/file'], [], ['src/generated/poe1']),
    ['src/generated/poe1x/file'],
  );
});
