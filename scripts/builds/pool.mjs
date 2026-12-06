#!/usr/bin/env node
/**
 * Proves the seeds several at a time.
 *
 *   node scripts/builds/pool.mjs verify [--workers=6] [--build=<id>]
 *
 * A seed is an independent measurement: its own spec, its own oracle process,
 * its own report file. One oracle call costs ~1.9 s of which ~1.6 s is PoB
 * booting, so measuring one seed at a time leaves every other core idle for the
 * length of a release. This runs each seed in a child process, which is also
 * what keeps a seed's output byte-identical to a serial run: nothing here
 * changes the order of evaluations inside a seed.
 *
 * A child's log is printed as one block when its seed finishes, so a failing
 * seed's numbers sit next to its name instead of interleaving with a dozen
 * others. The exit status is non-zero if any seed failed.
 *
 */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdPipelineLock } from './lock.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const seedsDir = resolve(root, 'src/builds-poe1');
const scriptsDir = resolve(root, 'scripts/builds');

const buildsDir = resolve(root, 'src/generated/builds');

const seedIds = readdirSync(seedsDir)
  .filter((name) => name.endsWith('.yaml'))
  .map((name) => name.slice(0, -'.yaml'.length))
  .sort();

/** The compiled builds, which is what `check` proves (not every seed has one). */
function buildIds() {
  return readdirSync(buildsDir)
    .filter(
      (name) =>
        name.endsWith('.json') &&
        name !== 'index.json' &&
        name !== 'calibration.json' &&
        name !== 'pob-links.json',
    )
    .map((name) => name.slice(0, -'.json'.length))
    .sort();
}

const TASKS = {
  verify: {
    script: 'verify.mjs',
    args: (id) => [`--build=${id}`, '--no-index'],
    after: { script: 'rebuild-index.mjs', args: [] },
    // The index is shared by all children; rebuild it once even when a local
    // `--build=<id>` run measured only one seed.
    alwaysAfter: true,
  },
  check: {
    script: 'check-pob-code.mjs',
    items: () => buildIds(),
    args: (id) => [`--build=${id}`],
  },
};

const argv = process.argv.slice(2);
const taskName = argv.find((arg) => !arg.startsWith('--'));
const task = TASKS[taskName];
if (!task) {
  console.error(`usage: node scripts/builds/pool.mjs <${Object.keys(TASKS).join('|')}>`);
  console.error('  [--workers=<n>] [--build=<id>] [--strict]');
  process.exit(1);
}

const requestedWorkers = Number(
  argv.find((arg) => arg.startsWith('--workers='))?.slice('--workers='.length) ??
    process.env.BUILD_WORKERS ??
    0,
);
// Each child boots its own PoB (~330 MB resident), so the pool is bounded by
// memory as well as cores. Leaving one core free keeps the parent responsive.
const defaultWorkers = Math.max(1, Math.min(8, availableParallelism() - 1));
const workers = Number.isFinite(requestedWorkers) && requestedWorkers > 0
  ? Math.floor(requestedWorkers)
  : defaultWorkers;

const onlyBuild = argv
  .find((arg) => arg.startsWith('--build='))
  ?.slice('--build='.length);
const strict = argv.includes('--strict');

const items = (task.items ? task.items() : seedIds).filter(
  (id) => !onlyBuild || id === onlyBuild,
);
if (items.length === 0) {
  console.error(onlyBuild ? `no task for --build=${onlyBuild}` : 'no tasks found');
  process.exit(1);
}

function run(script, args) {
  return new Promise((done) => {
    const started = Date.now();
    const child = spawn(process.execPath, [resolve(scriptsDir, script), ...args], {
      cwd: root,
      // The pool is the writer; its children must not fight it for the lock.
      env: { ...process.env, PIPELINE_LOCK_HELD: '1' },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('close', (code, signal) => {
      done({ code: code ?? 1, signal, stdout, stderr, ms: Date.now() - started });
    });
  });
}

function printBlock(label, result) {
  const seconds = `${(result.ms / 1000).toFixed(1)}s`;
  const status =
    result.code === 0 ? 'ok' : result.signal ? `killed ${result.signal}` : `exit ${result.code}`;
  console.log(`--- ${label} (${seconds}, ${status}) ---`);
  for (const line of result.stdout.trimEnd().split('\n')) {
    if (line) console.log(`  ${line}`);
  }
  if (result.code !== 0) {
    for (const line of result.stderr.trimEnd().split('\n').slice(-20)) {
      console.error(`  ! ${line}`);
    }
  }
}

const failures = [];

holdPipelineLock(`pool ${taskName}`);
task.before?.();
console.log(
  `pool: ${items.length} task(s), ${Math.min(workers, items.length)} worker(s)`,
);

const queue = [...items];
await Promise.all(
  Array.from({ length: Math.min(workers, items.length) }, async () => {
    for (;;) {
      const id = queue.shift();
      if (id === undefined) break;
      const result = await run(task.script, task.args(id));
      printBlock(id, result);
      if (result.code !== 0) failures.push(id);
    }
  }),
);

// The pooled `check` task has no merge step; keep the conditional for task
// definitions that explicitly declare one.
if (task.after && (task.alwaysAfter || !onlyBuild)) {
  if (failures.length > 0) {
    console.error('pool: merge skipped because a task failed');
  } else {
    const result = await run(task.after.script, [
      ...task.after.args,
      ...(strict ? ['--strict'] : []),
    ]);
    printBlock('merge', result);
    if (result.code !== 0) failures.push('merge');
  }
}

if (failures.length > 0) {
  console.error(`pool: ${failures.length} failure(s): ${failures.join(', ')}`);
  process.exit(1);
}
console.log(`pool: ${items.length} task(s) done`);
