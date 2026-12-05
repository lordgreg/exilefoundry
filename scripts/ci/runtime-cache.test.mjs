import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

test('no runtime economy cache file is tracked', () => {
  assert.equal(git('ls-files', '--', '.cache'), '');
});

test('a populated economy cache stays ignored', () => {
  // check-ignore --no-index evaluates the rule even when the file does not
  // exist, so it also covers a fresh checkout where the cache is absent.
  assert.doesNotThrow(() =>
    git('check-ignore', '--no-index', '.cache/economy/populated-response.json'),
  );
  assert.equal(git('status', '--porcelain', '--untracked-files=all', '--', '.cache'), '');
});
