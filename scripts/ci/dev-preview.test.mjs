import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { conflictBody, mergePreview } from './dev-preview.mjs';

test('cumulative preview sorts PRs, skips conflicts, and rebuilds without removed PRs', () => {
  const cwd = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'preview-test-'));
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  try {
    process.chdir(dir);
    git('init', '-q');
    git('config', 'user.name', 'test');
    git('config', 'user.email', 'test@example.test');
    writeFileSync('shared', 'base\n');
    git('add', '.');
    git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    const make = (number, name, content) => {
      git('checkout', '--detach', base);
      writeFileSync(name, content);
      git('add', '.');
      git('commit', '-qm', 'PR ' + number);
      return { number, title: 'PR ' + number, headSha: git('rev-parse', 'HEAD') };
    };
    const first = make(9, 'shared', 'first\n');
    const conflict = make(10, 'shared', 'conflict\n');
    const last = make(12, 'independent', 'last\n');
    const info = mergePreview(base, [last, conflict, first], pr => pr.headSha);
    assert.deepEqual(info.included.map(p => p.number), [9, 12]);
    assert.deepEqual(info.conflicting.map(p => p.number), [10]);
    assert.equal(readFileSync('shared', 'utf8'), 'first\n');
    assert.equal(readFileSync('independent', 'utf8'), 'last\n');
    assert.equal(git('status', '--porcelain'), '');
    assert.equal(git('merge-base', '--is-ancestor', first.headSha, 'HEAD'), '');
    const next = mergePreview(base, [conflict], pr => pr.headSha);
    assert.deepEqual(next.included.map(p => p.number), [10]);
    assert.deepEqual(next.conflicting, []);
    assert.equal(readFileSync('shared', 'utf8'), 'conflict\n');
    assert.throws(() => readFileSync('independent'));
    assert.throws(() => mergePreview(base, [first], () => base), /moved/);
    const empty = mergePreview(base, [], pr => pr.headSha);
    assert.deepEqual(empty.included, []);
    assert.equal(git('rev-parse', 'HEAD'), base);
  } finally {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('conflict reports use one stable marker and identify earlier PRs', () => {
  const failed = conflictBody({ number: 10 }, 'conflict', 'https://example.test/run', [9]);
  const resolved = conflictBody({ number: 10 }, 'included', 'https://example.test/run');
  assert.equal(failed.split('\n')[0], resolved.split('\n')[0]);
  assert.match(failed, /develop \+ #9/);
  assert.match(failed, /label remains/);
  assert.match(resolved, /conflict resolved/);
});
