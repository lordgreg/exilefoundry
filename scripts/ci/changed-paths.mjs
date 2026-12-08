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
import { fileURLToPath } from 'node:url';

/**
 * Paths in a `git status --porcelain` v1 body. A rename line is
 * `R  old -> new`; both sides are real changes. Keep leading spaces: the first
 * two characters are the status and the third is the separator.
 */
export function changedPaths(status) {
  return status
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => line.slice(3).split(' -> '))
    .map((path) => path.trim())
    .filter(Boolean);
}

/** Changed paths that are neither an allowed file nor under an allowed directory. */
export function unexpectedPaths(paths, allowed, allowedDirs) {
  const isAllowed = (path) =>
    allowed.includes(path) ||
    allowedDirs.some((dir) => path === dir || path.startsWith(`${dir}/`));
  return paths.filter((path) => !isAllowed(path));
}

export function main(argv, status) {
  const allowed = [];
  const allowedDirs = [];
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--allow') {
      for (const path of (argv[index + 1] ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
        allowed.push(path);
      }
      index += 1;
    } else if (value === '--allow-dir') {
      for (const path of (argv[index + 1] ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
        allowedDirs.push(path);
      }
      index += 1;
    } else {
      console.error(`Unknown argument ${JSON.stringify(value)}`);
      return 1;
    }
  }
  if (allowed.length === 0 && allowedDirs.length === 0) {
    console.error('Usage: node scripts/ci/changed-paths.mjs --allow <path,...> [--allow-dir <dir,...>]');
    return 1;
  }

  const unexpected = unexpectedPaths(changedPaths(status), allowed, allowedDirs);
  if (unexpected.length > 0) {
    console.error('Unexpected paths changed outside the validated snapshot:');
    for (const path of unexpected) console.error(`  ${path}`);
    return 1;
  }

  console.log(`Validated ${changedPaths(status).length} changed path(s) against the allowed snapshot.`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const status = execFileSync(
    'git',
    ['status', '--porcelain', '--untracked-files=all'],
    { encoding: 'utf8' },
  );
  process.exitCode = main(process.argv.slice(2), status);
}
