#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const commands = {
  build: {
    poe1: 'compile-builds.mjs',
    poe2: '../poe2/builds/compile.mjs',
  },
  verify: {
    poe1: 'verify.mjs',
    poe2: '../poe2/builds/verify.mjs',
  },
  'patch-facts': {
    poe1: 'patch-facts.mjs',
    poe2: '../poe2/builds/patch-facts.mjs',
  },
  check: { poe1: 'check-pob-code.mjs', poe2: '../poe2/builds/check.mjs' },
  sign: { poe1: 'sign-guide.mjs', poe2: '../poe2/builds/sign.mjs' },
  publish: { poe1: 'publish-pobs.mjs', poe2: '../poe2/builds/publish.mjs' },
};

export function resolveBuildCommand(operation, game = 'poe1') {
  if (game !== 'poe1' && game !== 'poe2') {
    throw new Error(`unsupported game "${game}"; expected poe1 or poe2`);
  }
  const script = commands[operation]?.[game];
  if (!script) {
    throw new Error(`build operation "${operation}" is not implemented for ${game}; no PoE 1 fallback is allowed`);
  }
  return script;
}

function parseArgs(args) {
  const [operation, ...rest] = args;
  let game = 'poe1';
  const forwarded = [];
  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index];
    if (arg === '--game') {
      game = rest[index + 1];
      index += 1;
    } else if (arg.startsWith('--game=')) {
      game = arg.slice('--game='.length);
    } else {
      forwarded.push(arg);
    }
  }
  if (!operation) throw new Error('expected a build operation (build, verify, patch-facts, check, sign, publish)');
  if (!game) throw new Error('--game requires a value');
  return { operation, game, forwarded };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { operation, game, forwarded } = parseArgs(process.argv.slice(2));
    const script = resolve(scriptDir, resolveBuildCommand(operation, game));
    const result = spawnSync(process.execPath, [script, ...forwarded], { stdio: 'inherit' });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
