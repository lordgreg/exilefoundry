#!/usr/bin/env node
/**
 * One writer at a time for `src/generated/poe1/builds`.
 *
 * `builds:build`, `builds:verify`, `builds:check`, `builds:publish-pobs`,
 * `builds:patch-facts` and `builds:sign`
 * all rewrite the same directory. Two of them at once do not fail: the faster
 * one's output is simply overwritten, so the committed report ends up a mix of
 * two runs and looks legitimate. This is a pid file that turns that race into a
 * named error.
 *
 * A lock whose pid is gone was left by a crashed or killed run and is taken
 * over. `scripts/builds-poe1/pool.mjs` takes the lock once and passes
 * `PIPELINE_LOCK_HELD=1` to its children, so a pooled run is one writer even
 * though it is many processes. Contention is reported and exits non-zero; this
 * is a guard for command-line runs, not a library primitive.
 */
import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HELD = 'PIPELINE_LOCK_HELD';

export function pipelineLockPath(game = 'poe1', root = repoRoot) {
  if (game === 'poe1') return resolve(root, '.cache/builds/pipeline.lock');
  if (game === 'poe2') return resolve(root, '.cache/poe2-builds/pipeline.lock');
  throw new Error(`unsupported build-pipeline game "${game}"`);
}

function readHolder(lockPath) {
  try {
    return JSON.parse(readFileSync(lockPath, 'utf8'));
  } catch {
    // A half-written or hand-edited file holds no information; it is replaced
    // below once its pid is shown not to be running.
    return null;
  }
}

function isRunning(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM means the process exists but belongs to another user.
    return error.code === 'EPERM';
  }
}

function describe(holder, lockPath) {
  if (!holder) return `an unreadable lock file (${lockPath})`;
  const since = holder.startedAt
    ? new Date(holder.startedAt).toLocaleTimeString('en-GB')
    : 'an unknown time';
  return `${holder.label ?? holder.command ?? 'another run'} (pid ${holder.pid}, since ${since})`;
}

/**
 * Takes the lock or throws. Returns a release function; the process exit and
 * interrupt handlers release it too, so a failing run does not leave a lock
 * behind for the next person.
 */
export function holdPipelineLock(label, { game = 'poe1', root = repoRoot } = {}) {
  const inherited = game === 'poe1'
    ? process.env[HELD] === '1'
    : process.env[`${HELD}_POE2`] === '1';
  if (inherited) return () => {};
  const lockPath = pipelineLockPath(game, root);
  mkdirSync(dirname(lockPath), { recursive: true });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const fd = openSync(lockPath, 'wx');
      writeSync(
        fd,
        `${JSON.stringify(
          {
            pid: process.pid,
            label,
            command: process.argv.slice(1).join(' '),
            startedAt: new Date().toISOString(),
          },
          null,
          2,
        )}\n`,
      );
      closeSync(fd);
      const release = () => {
        try {
          unlinkSync(lockPath);
        } catch {
          // Already gone: another process took it over after we were killed.
        }
      };
      process.on('exit', release);
      process.on('SIGINT', () => {
        release();
        process.exit(130);
      });
      process.on('SIGTERM', () => {
        release();
        process.exit(143);
      });
      return release;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const holder = readHolder(lockPath);
      if (holder && isRunning(holder.pid)) {
        // Contention is a normal thing to hit with several terminals open, not
        // a crash: say who holds it and stop, without a stack trace.
        console.error(
          `${label}: another build-pipeline run is writing src/generated/poe1/builds:\n` +
            `  ${describe(holder, lockPath)}\n` +
            `wait for it to finish. If that process is gone, remove ${lockPath}.`,
        );
        process.exit(1);
      }
      // Stale: the pid in the file is not running any more.
      try {
        unlinkSync(lockPath);
      } catch {
        // Someone else is taking it over; the next attempt will tell.
      }
    }
  }
  throw new Error(`${label}: could not take ${lockPath}`);
}
