/**
 * Write a generated file, or compare it when `--check` is set.
 *
 * Every generator uses the same contract so `npm test` can tell a stale
 * committed file from a fresh one without rewriting the repository:
 *
 * - `writeGenerated(path, content)` writes atomically and reports `wrote`
 * - `writeGenerated(path, content, { check: true })` writes nothing and reports
 *   `unchanged` or `stale`
 *
 * The caller turns a `stale` result into a non-zero exit code, so a check run
 * fails the build instead of quietly repairing it.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * Write `content` to `path` through a temporary sibling, so a crash cannot
 * leave a truncated generated file behind.
 */
export async function writeGenerated(
  path,
  content,
  { check = false, normalize = (text) => text } = {},
) {
  if (check) {
    let current;
    try {
      current = await readFile(path, 'utf8');
    } catch {
      current = undefined;
    }
    if (current !== undefined && normalize(current) === normalize(content)) {
      console.log(`${path}: unchanged`);
      return 'unchanged';
    }
    console.log(`${path}: stale`);
    return 'stale';
  }

  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  await writeFile(temporary, content);
  await rename(temporary, path);
  console.log(`${path}: wrote`);
  return 'wrote';
}

/**
 * Ignore extraction timestamps when comparing a snapshot with its committed
 * copy: the data is the thing under test, not when it was captured.
 */
export function maskTimestamps(text) {
  return text.replace(/"(generatedAt|fetchedAt)":\s*"[^"]*"/g, '"$1": ""');
}

/** Turn a list of `writeGenerated` results into the process exit code. */
export function failWhenStale(results) {
  if (results.includes('stale')) process.exitCode = 1;
}
