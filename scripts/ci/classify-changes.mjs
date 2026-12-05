#!/usr/bin/env node
/**
 * Classifies a pull request's changed files into the specialist validation
 * suites. Used by .github/workflows/ci.yml so the selection is testable and
 * conservative: promotion PRs, dispatch runs, workflow/lockfile/shared changes
 * and unknown states select every specialist suite.
 */
import { appendFileSync, readFileSync } from 'node:fs';

// Shared code can affect any specialist suite, so it selects all of them.
const SHARED = /^(\.github\/workflows\/|package(-lock)?\.json$|tsconfig|vite\.config|src\/core\/|src\/ui\/|src\/meta\/|src\/sync\/)/;
const PATTERNS = {
  builds: /^(src\/builds\/|src\/generated\/builds\/|src\/core\/builds\/|src\/meta\/builds\.ts|scripts\/builds\/|scripts\/compat\/)/,
  poe2_builds: /^(src\/poe2\/builds\/|src\/generated\/poe2\/builds\/|src\/generated\/poe2\/tree-geometry\.json|scripts\/poe2\/|scripts\/spikes\/pob2\/|scripts\/extract-repoe-poe2\.mjs|docs\/poe2\/(registry-review|filter-registry)\.json|docs\/poe2\/game-data-sources\.md|docs\/site\/validation\.md|scripts\/builds\/)/,
  skill: /^(agents\/skills\/poe-build-generator\/|src\/generated\/builds\/|public\/builds\/)/,
  meta: /^(src\/presets\/|src\/generated\/|src\/meta\/|src\/core\/audit\/|scripts\/build-presets\.mjs|scripts\/meta-add\.mjs)/,
  assets: /^(src\/core\/assets\/|scripts\/assets\/|src\/core\/data\/|src\/core\/games\/|scripts\/extract-repoe)/,
};

const CATEGORIES = ['builds', 'poe2_builds', 'skill', 'meta', 'assets'];

/** Pure classifier used by the workflow and the unit tests. */
export function classifyChangedFiles(files, { comprehensive = false } = {}) {
  const selected = Object.fromEntries(CATEGORIES.map((category) => [category, false]));
  if (comprehensive) {
    for (const category of CATEGORIES) selected[category] = true;
    return { ...selected, promotion: true };
  }

  const list = files.map((file) => file.trim()).filter(Boolean);
  if (list.some((file) => SHARED.test(file))) {
    for (const category of CATEGORIES) selected[category] = true;
    return { ...selected, promotion: false };
  }
  for (const category of CATEGORIES) {
    selected[category] = list.some((file) => PATTERNS[category].test(file));
  }
  return { ...selected, promotion: false };
}

/** CLI: --files <path> --comprehensive; writes GITHUB_OUTPUT or stdout. */
export function main(argv = process.argv.slice(2), env = process.env) {
  const args = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value.startsWith('--')) {
      const [key, inline] = value.slice(2).split('=', 2);
      args.set(key, inline ?? argv[index + 1] ?? '');
      if (inline === undefined) index += 1;
    }
  }
  const filesPath = args.get('files');
  const files = filesPath ? readFileSync(filesPath, 'utf8').split('\n') : [];
  const result = classifyChangedFiles(files, { comprehensive: args.has('comprehensive') });
  const output = Object.entries(result).map(([key, value]) => `${key}=${value}`).join('\n');
  if (env.GITHUB_OUTPUT) {
    appendFileSync(env.GITHUB_OUTPUT, `${output}\n`);
  } else {
    console.log(output);
  }
  return result;
}

if (process.argv[1]?.endsWith('classify-changes.mjs')) {
  await main();
}
