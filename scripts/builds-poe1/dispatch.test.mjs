import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveBuildCommand } from './dispatch.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

test('game selector routes supported operations without changing the PoE 1 targets', () => {
  assert.equal(resolveBuildCommand('sign', 'poe1'), 'sign-guide.mjs');
});

test('unsupported game/operation combinations fail instead of falling back to PoE 1', () => {
  assert.throws(() => resolveBuildCommand('calibrate', 'poe1'), /not implemented for poe1/);
  assert.throws(() => resolveBuildCommand('calibrate', 'poe2'), /not implemented for poe2/);
  assert.throws(() => resolveBuildCommand('sign', 'poe2'), /not implemented for poe2/);
  assert.throws(() => resolveBuildCommand('build', 'poe1'), /not implemented for poe1/);
  assert.throws(() => resolveBuildCommand('verify', 'poe1'), /not implemented for poe1/);
  assert.throws(() => resolveBuildCommand('build', 'poe3'), /unsupported game/);
});
