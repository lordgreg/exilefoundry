#!/usr/bin/env node
/**
 * Asserts that the committed generated data matches the sources.
 *
 * `npm test` and `npm run build` re-run the compilers; a committed file that
 * changed (or a new untracked one) means the checked-in data is stale. This is
 * one implementation for CI, deploy and the preview workflow instead of the
 * same two shell lines copied into every job.
 */
import { execFileSync } from 'node:child_process';

const out = execFileSync(
  'git',
  ['status', '--porcelain', '--untracked-files=all', '--', 'src/generated'],
  { encoding: 'utf8' },
).trim();

if (out) {
  console.error('Generated data does not match the sources:');
  console.error(out);
  process.exit(1);
}

console.log('Generated data matches the sources.');
