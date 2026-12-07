import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const lockModule = fileURLToPath(new URL('./lock.mjs', import.meta.url));
const child = `
  import { holdPipelineLock } from ${JSON.stringify(lockModule)};
  holdPipelineLock('test holder', { game: process.argv[1], root: process.argv[2] });
  if (process.argv[3] === 'wait') setTimeout(() => {}, 30_000);
`;

function run(game, testRoot, mode, env = {}) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', child, game, testRoot, mode], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('active locks contend independently by game', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pipeline-lock-'));
  try {
    for (const game of ['poe1', 'poe2']) {
      const holder = spawn(process.execPath, ['--input-type=module', '-e',
        `import { holdPipelineLock } from ${JSON.stringify(lockModule)}; holdPipelineLock('holder', {game: process.argv[1], root: process.argv[2]}); setInterval(() => {}, 1000);`,
        game, root], { stdio: 'ignore' });
      const lockFile = join(root, '.cache', game === 'poe2' ? 'poe2-builds' : 'builds', 'pipeline.lock');
      const started = Date.now();
      while (!existsSync(lockFile) && Date.now() - started < 3000) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.ok(existsSync(lockFile), `${game} holder should acquire its lock`);
      const other = game === 'poe1' ? 'poe2' : 'poe1';
      const contention = run(game, root, 'once');
      assert.equal(contention.status, 1, `${game} should contend with its own active lock`);
      assert.match(contention.stderr, /another build-pipeline run/);
      assert.equal(run(other, root, 'once').status, 0, `${other} should proceed under ${game}'s lock`);
      holder.kill('SIGTERM');
      await new Promise((resolve) => holder.once('exit', resolve));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('inherited ownership marker is game-scoped', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pipeline-lock-'));
  const env = (key) => ({ [key]: '1' });
  try {
    for (const [game, marker, other] of [
      ['poe1', 'PIPELINE_LOCK_HELD', 'PIPELINE_LOCK_HELD_POE2'],
      ['poe2', 'PIPELINE_LOCK_HELD_POE2', 'PIPELINE_LOCK_HELD'],
    ]) {
      const holder = spawn(process.execPath, ['--input-type=module', '-e',
        `import { holdPipelineLock } from ${JSON.stringify(lockModule)}; holdPipelineLock('holder', {game: process.argv[1], root: process.argv[2]}); setInterval(() => {}, 1000);`,
        game, root], { stdio: 'ignore' });
      const lockFile = join(root, '.cache', game === 'poe2' ? 'poe2-builds' : 'builds', 'pipeline.lock');
      const started = Date.now();
      while (!existsSync(lockFile) && Date.now() - started < 3000) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.ok(existsSync(lockFile), `${game} holder should acquire its lock`);
      try {
        assert.equal(run(game, root, 'once', env(marker)).status, 0, `${marker} should bypass ${game}`);
        const wrongGame = game === 'poe1' ? 'poe2' : 'poe1';
        assert.equal(run(wrongGame, root, 'once', env(marker)).status, 0);
        const wrongMarker = run(game, root, 'once', env(other));
        assert.equal(wrongMarker.status, 1, `${other} must not bypass ${game}`);
        assert.match(wrongMarker.stderr, /another build-pipeline run/);
      } finally {
        holder.kill('SIGTERM');
        await new Promise((resolve) => holder.once('exit', resolve));
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
