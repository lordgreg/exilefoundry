#!/usr/bin/env node
/**
 * Fails when the working tree changed a path that a data-refresh job did not
 * author. One implementation for the economy refresh's three copied shell
 * loops: generated snapshots stay the only diff a bot may propose.
 *
 * Usage:
 *   node scripts/ci/changed-paths.mjs \
 *     --allow src/generated/poe1/economy.json \
 *     --allow-dir src/core/filter/__golden__ src/core/audit/__golden__
 */
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const allowed = [];
const allowedDirs = [];
for (let index = 0; index < args.length; index += 1) {
  const value = args[index];
  if (value === '--allow') {
    for (const path of (args[index + 1] ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
      allowed.push(path);
    }
    index += 1;
  } else if (value === '--allow-dir') {
    for (const path of (args[index + 1] ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
      allowedDirs.push(path);
    }
    index += 1;
  } else {
    console.error(`Unknown argument ${JSON.stringify(value)}`);
    process.exit(1);
  }
}
if (allowed.length === 0 && allowedDirs.length === 0) {
  console.error('Usage: node scripts/ci/changed-paths.mjs --allow <path,...> [--allow-dir <dir,...>]');
  process.exit(1);
}

const status = execFileSync(
  'git',
  ['status', '--porcelain', '--untracked-files=all'],
  { encoding: 'utf8' },
);

const changed = status
  .split('\n')
  .filter(Boolean)
  .flatMap((line) => line.slice(3).split(' -> '))
  .map((path) => path.trim())
  .filter(Boolean);

const isAllowed = (path) =>
  allowed.includes(path) ||
  allowedDirs.some((dir) => path === dir || path.startsWith(`${dir}/`));

const unexpected = changed.filter((path) => !isAllowed(path));
if (unexpected.length > 0) {
  console.error('Unexpected paths changed outside the validated snapshot:');
  for (const path of unexpected) console.error(`  ${path}`);
  process.exit(1);
}

console.log(`Validated ${changed.length} changed path(s) against the allowed snapshot.`);
