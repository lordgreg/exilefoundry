import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { assertSourcePaths, reportBody, runSource, runSummary } from './sync-upstream.mjs';

test('allowlists prevent a generator from touching authored files or lookalike paths', () => {
  const source = { paths: ['pin.json'], dirs: ['generated'] };
  assert.doesNotThrow(() => assertSourcePaths(source, ['pin.json', 'generated/catalog.json']));
  assert.throws(() => assertSourcePaths(source, ['pin.json/other']), /outside/);
  assert.throws(() => assertSourcePaths(source, ['src/builds-poe1/a.json']), /outside/);
  assert.throws(() => assertSourcePaths(source, ['generated-backup/catalog.json']), /outside/);
});

test('one commit per successful source, no empty commit, failed source rolls back without undoing previous commits', async () => {
  const original = process.cwd();
  const temp = mkdtempSync(join(tmpdir(), 'upstream-test-'));
  const git = (...args) => execFileSync('git', args, { cwd: temp, encoding: 'utf8' }).trim();
  try {
    process.chdir(temp);
    git('init', '-q');
    git('config', 'user.name', 'test');
    git('config', 'user.email', 'test@example.com');
    writeFileSync('pin.json', 'old');
    writeFileSync('authored.yaml', 'keep');
    git('add', '.');
    git('commit', '-qm', 'initial');
    const good = await runSource({ id: 'one', paths: ['pin.json'], run: () => {
      writeFileSync('pin.json', 'new');
      return { before: 'old', after: 'new' };
    } });
    assert.ok(good.commit);
    const failed = await runSource({ id: 'two', paths: ['pin.json'], run: () => {
      writeFileSync('pin.json', 'broken');
      writeFileSync('authored.yaml', 'bad');
      writeFileSync('stray.json', 'bad');
      return {};
    } });
    assert.match(failed.status, /rolled back/);
    assert.equal(readFileSync('pin.json', 'utf8'), 'new');
    assert.equal(readFileSync('authored.yaml', 'utf8'), 'keep');
    assert.equal(existsSync('stray.json'), false);
    const incompatible = await runSource({ id: 'candidate', paths: ['pin.json'], run: ({ observe }) => {
      observe({ before: 'new', after: 'incompatible' });
      writeFileSync('pin.json', 'incompatible');
      return { status: 'updated' };
    } }, { validate: () => { throw new Error('PoB import failed'); } });
    assert.equal(incompatible.before, 'new');
    assert.equal(incompatible.after, 'incompatible');
    assert.equal(incompatible.validation, 'failed');
    assert.match(incompatible.status, /rolled back/);
    assert.deepEqual(incompatible.attemptedFiles, ['pin.json']);
    assert.equal(readFileSync('pin.json', 'utf8'), 'new');
    const mutatingValidation = await runSource({ id: 'candidate', paths: ['pin.json'], run: () => {
      writeFileSync('pin.json', 'candidate');
    } }, { validate: () => writeFileSync('authored.yaml', 'silently rewritten') });
    assert.match(mutatingValidation.detail, /validation changed/);
    assert.equal(readFileSync('authored.yaml', 'utf8'), 'keep');
    assert.equal(readFileSync('pin.json', 'utf8'), 'new');
    const unchanged = await runSource({ id: 'three', paths: ['pin.json'], run: () => ({ status: 'unchanged' }) });
    assert.equal(unchanged.commit, undefined);
    const thrown = await runSource({ id: 'four', paths: ['pin.json'], run: () => {
      writeFileSync('pin.json', 'partial');
      throw new Error('unavailable');
    } });
    assert.match(thrown.status, /rolled back/);
    assert.equal(readFileSync('pin.json', 'utf8'), 'new');
    assert.equal(git('rev-list', '--count', 'HEAD'), '2');
    assert.equal(git('status', '--porcelain'), '');
  } finally {
    process.chdir(original);
    rmSync(temp, { recursive: true, force: true });
  }
});

test('report includes source outcomes, prior pending commits and validation gate', () => {
  const body = reportBody([{ id: 'repoe', before: 'old', after: 'new', status: 'review', detail: 'a|b\nreason' }], ['abc prior']);
  assert.match(body, /\| Source \| Old \/ New \| Status \| Duration \| Candidate validation \|/);
  assert.match(body, /\| repoe \| old → new \| review \|/);
  assert.match(body, /Notes:\n\n- \*\*repoe\*\*: a\\\|b reason/);
  assert.ok(body.indexOf('a\\|b reason') > body.indexOf('| repoe |'));
  assert.match(body, /abc prior/);
  assert.match(body, /requires successful full build/);
});

test('prepare retains bot-only pending PR and publisher refuses a stale develop head', () => {
  const temp = mkdtempSync(join(tmpdir(), 'upstream-rolling-'));
  const checkout = join(temp, 'checkout');
  const remote = join(temp, 'remote.git');
  const cli = join(import.meta.dirname, 'sync-upstream.mjs');
  const gitAt = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const git = (...args) => gitAt(checkout, ...args);
  try {
    gitAt(temp, 'init', '--bare', remote);
    gitAt(temp, 'clone', remote, checkout);
    git('switch', '-c', 'develop');
    git('config', 'user.name', 'test');
    git('config', 'user.email', 'test@example.com');
    writeFileSync(join(checkout, 'README.md'), 'base');
    git('add', '.');
    git('commit', '-qm', 'base');
    git('push', '-q', 'origin', 'develop');
    git('switch', '-c', 'automation/refresh-economy');
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
    // A real allowlisted source file, added by the rolling bot.
    execFileSync('mkdir', ['-p', join(checkout, 'docs/review')]);
    writeFileSync(join(checkout, 'docs/review/upstream-pob1.json'), '{}');
    git('add', '.');
    git('commit', '-qm', 'bot change');
    const pending = git('rev-parse', 'HEAD');
    git('push', '-q', 'origin', 'automation/refresh-economy');
    git('switch', 'develop');
    const fakeGh = join(temp, 'gh');
    writeFileSync(fakeGh, `#!/bin/sh\ncase "$*" in\n*refresh-assets*) echo '[]';;\n*) echo '[{"number":42,"headRefName":"automation/refresh-economy","headRefOid":"${pending}","isCrossRepository":false}]';;\nesac\n`, { mode: 0o755 });
    const env = { ...process.env, RUNNER_TEMP: temp, PATH: temp + ':' + process.env.PATH };
    const phase = arg => execFileSync(process.execPath, [cli, arg], { cwd: checkout, env, encoding: 'utf8', stdio: 'pipe' });
    phase('--prepare');
    assert.equal(git('rev-parse', 'HEAD'), pending);
    const stateFile = join(temp, 'upstream-state.json');
    const state = JSON.parse(readFileSync(stateFile, 'utf8'));
    assert.equal(state.pr, 42);
    assert.equal(state.remote, pending);
    writeFileSync(stateFile, JSON.stringify({ ...state, head: pending, changed: true }));
    // Simulate develop changing during generation using an independent ref
    // update; the publisher must not push or edit the rolling PR.
    gitAt(remote, 'update-ref', 'refs/heads/develop', pending);
    assert.throws(() => phase('--publish'), /Remote advanced/);
    assert.equal(gitAt(remote, 'rev-parse', 'refs/heads/automation/refresh-economy'), pending);
  } finally { rmSync(temp, { recursive: true, force: true }); }
});


test('prepare drops bot edits to synchronized paths retired on develop', () => {
  const temp = mkdtempSync(join(tmpdir(), 'upstream-retired-'));
  const checkout = join(temp, 'checkout');
  const remote = join(temp, 'remote.git');
  const cli = join(import.meta.dirname, 'sync-upstream.mjs');
  const gitAt = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const git = (...args) => gitAt(checkout, ...args);
  const retiredPath = 'src/core/filter/__golden__/retired.filter';
  try {
    gitAt(temp, 'init', '--bare', remote);
    gitAt(temp, 'clone', remote, checkout);
    git('switch', '-c', 'develop');
    git('config', 'user.name', 'test');
    git('config', 'user.email', 'test@example.com');
    execFileSync('mkdir', ['-p', join(checkout, 'src/core/filter/__golden__')]);
    writeFileSync(join(checkout, retiredPath), 'old');
    writeFileSync(join(checkout, 'README.md'), 'base');
    git('add', '.');
    git('commit', '-qm', 'base');
    git('push', '-q', 'origin', 'develop');
    git('switch', '-c', 'automation/refresh-economy');
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
    writeFileSync(join(checkout, retiredPath), 'bot update');
    git('add', '.');
    git('commit', '-qm', 'bot change');
    const pending = git('rev-parse', 'HEAD');
    git('push', '-q', 'origin', 'automation/refresh-economy');
    git('switch', 'develop');
    git('rm', '-q', retiredPath);
    git('commit', '-qm', 'retire golden');
    git('push', '-q', 'origin', 'develop');
    const fakeGh = join(temp, 'gh');
    writeFileSync(fakeGh, `#!/bin/sh\ncase "$*" in\n*refresh-assets*) echo '[]';;\n*) echo '[{"number":42,"headRefName":"automation/refresh-economy","headRefOid":"${pending}","isCrossRepository":false}]';;\nesac\n`, { mode: 0o755 });
    const env = { ...process.env, RUNNER_TEMP: temp, PATH: temp + ':' + process.env.PATH };
    execFileSync(process.execPath, [cli, '--prepare'], { cwd: checkout, env, encoding: 'utf8', stdio: 'pipe' });
    assert.equal(git('ls-files', retiredPath), '');
    assert.equal(existsSync(join(checkout, retiredPath)), false);
    assert.doesNotThrow(() => git('merge-base', '--is-ancestor', pending, 'HEAD'));
    assert.doesNotThrow(() => git('merge-base', '--is-ancestor', 'origin/develop', 'HEAD'));
    const state = JSON.parse(readFileSync(join(temp, 'upstream-state.json'), 'utf8'));
    assert.equal(state.remote, pending);
  } finally { rmSync(temp, { recursive: true, force: true }); }
});

test('summary distinguishes no-change, unavailable market metrics, skipped validation and rollback', () => {
  const body = runSummary([
    { id: 'repoe2', status: 'not checked' },
    { id: 'market-poe1', status: 'unchanged', durationMs: 1200, market: {
      league: { id: 'test', name: 'Test' }, pricesRetrieved: 10, changedPrices: null, changedTiers: 0,
      freshness: 'revalidated', snapshotDisposition: 'retained', requests: [{ endpoint: 'currency', status: 'revalidated', pricesRetrieved: 10, changedPrices: null }],
    } },
    { id: 'market-poe2', status: 'failed (rolled back)', market: { snapshotDisposition: 'updated' } },
  ], [], { Build: 'skipped', PoB: 'skipped' }, false);
  assert.match(body, /not checked: 1/);
  assert.match(body, /1\.2 s/);
  assert.match(body, /Test \(test\) \| 10 \| — \| — \/ — \| 0 \| revalidated \| retained/);
  assert.match(body, /rolled back/);
  assert.match(body, /Build \| skipped/);
  assert.match(body, /No candidate diff/);
});
