#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { signPoe2Build } from './human-evidence.mjs';

const RATING_AXES = new Set(['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling']);

function optionValue(args, name) {
  const index = args.indexOf(`--${name}`);
  if (index < 0) return undefined;
  if (args.indexOf(`--${name}`, index + 1) >= 0) throw new Error(`duplicate --${name}`);
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`--${name} requires a value`);
  return value;
}

function splitAssignment(value, option) {
  const separator = value.indexOf('=');
  if (separator <= 0 || separator === value.length - 1) {
    throw new Error(`${option} must be <axis>=<value>`);
  }
  const axis = value.slice(0, separator);
  if (!RATING_AXES.has(axis)) throw new Error(`${option}: unknown rating axis "${axis}"`);
  return [axis, value.slice(separator + 1)];
}

export function parseSignArguments(args) {
  const values = new Map();
  for (const name of ['build', 'by', 'evidence']) {
    const value = optionValue(args, name);
    if (value !== undefined) values.set(name, value);
  }
  const ratings = {};
  const seenRatings = new Set();
  const seenEvidence = new Set();
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--rating') {
      const raw = args[index + 1];
      if (!raw) throw new Error('--rating requires <axis>=<score>');
      const [axis, scoreText] = splitAssignment(raw, '--rating');
      if (seenRatings.has(axis)) throw new Error(`duplicate rating for ${axis}`);
      if (!/^[1-5]$/.test(scoreText)) throw new Error(`invalid rating score for ${axis}`);
      seenRatings.add(axis);
      ratings[axis] = { score: Number(scoreText), evidence: '' };
    } else if (args[index] === '--rating-evidence') {
      const raw = args[index + 1];
      if (!raw) throw new Error('--rating-evidence requires <axis>=<https-url>');
      const [axis, url] = splitAssignment(raw, '--rating-evidence');
      if (seenEvidence.has(axis)) throw new Error(`duplicate rating evidence for ${axis}`);
      seenEvidence.add(axis);
      ratings[axis] ??= { score: NaN, evidence: '' };
      ratings[axis].evidence = url;
    }
  }
  return { build: values.get('build'), reviewer: values.get('by'), evidenceUrl: values.get('evidence'), ratings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:sign', { game: 'poe2' });
    const result = await signPoe2Build(parseSignArguments(process.argv.slice(2)));
    console.log(`${result.build}: PoE 2 human evidence signed and bound to ${result.oracleSha256}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
