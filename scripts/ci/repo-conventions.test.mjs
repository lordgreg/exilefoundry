import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

const ROOT = resolve(import.meta.dirname, '../..');
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const HOOK = /^use[A-Z][A-Za-z0-9]*$/;

function tracked(prefix) {
  return execFileSync('git', ['ls-files', prefix], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
}

test('every documented npm command exists', async () => {
  const pkg = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8'));
  const scripts = new Set(Object.keys(pkg.scripts));
  const docs = [
    'AGENTS.md',
    ...readdirSync(resolve(ROOT, 'docs'))
      .filter((name) => name.endsWith('.md'))
      .map((name) => `docs/${name}`),
  ];

  const missing = [];
  for (const doc of docs) {
    const text = await readFile(resolve(ROOT, doc), 'utf8');
    for (const match of text.matchAll(/npm run ([a-z0-9][a-z0-9:_-]*)/g)) {
      const name = match[1].replace(/:+$/, '');
      if (!scripts.has(name)) missing.push(`${doc}: npm run ${name}`);
    }
  }

  // CHANGELOG.md is release history and keeps the command names of its time.
  assert.deepEqual(missing, []);
});

test('source files follow the filename grammar', () => {
  const offenders = [];
  for (const file of [...tracked('src'), ...tracked('scripts')]) {
    const base = file.split('/').pop();
    if (!/\.(ts|tsx|mjs)$/.test(base)) continue;

    // `Foo.test.ts` and `data.expected.ts` take their style from the module.
    const stem = base
      .replace(/\.(ts|tsx|mjs)$/, '')
      .replace(/\.d$/, '')
      .replace(/\.(test|spec|expected)$/, '')
      // `Tooltip.interaction.test.ts` tests `Tooltip`.
      .split('.')[0];

    if (/^[A-Z]/.test(stem)) {
      if (!PASCAL.test(stem)) offenders.push(`${file} (expected PascalCase)`);
      continue;
    }
    // Entry modules bootstrap a page and are not components.
    if (file.startsWith('src/entries/')) {
      if (!KEBAB.test(stem)) offenders.push(`${file} (expected kebab-case)`);
      continue;
    }
    // React hooks are named after their function, which is camelCase.
    if (!KEBAB.test(stem) && !HOOK.test(stem)) {
      offenders.push(`${file} (expected kebab-case or useCamelCase)`);
    }
  }
  assert.deepEqual(offenders, []);
});
