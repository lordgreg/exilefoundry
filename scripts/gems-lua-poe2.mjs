#!/usr/bin/env node
/**
 * Path of Building PoE 2 gem table parser.
 *
 * The Build Planner id map needs the BaseItemTypes ids exactly as the official
 * planner spells them, which the pinned PoB `Gems.lua` table carries. Guide
 * metadata (`src/generated/poe2/gems.json`) comes from RePoE 0.5.5.10 instead;
 * see `extract-poe2-gems.mjs`.
 *
 * Pin: PoB2 release-0.24.0 (2026-12-08), the 0.5.5 data export.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const SOURCE = Object.freeze({
  repository: 'PathOfBuildingCommunity/PathOfBuilding-PoE2',
  ref: 'v0.24.0',
  commit: 'f97c134958d8d9b8288f8a2ccfe1087d5846e967',
  path: 'src/Data/Gems.lua',
  sha256: '9c748de5622b2e52d90f15b13277d7d5440a69b673dd57042ead49c23072765a',
  gameVersion: '0.5.5',
});

export function field(body, name) {
  const match = new RegExp(`\\n\\t\\t${name} = "([^"]*)"`).exec(`\n${body}`);
  return match?.[1];
}

export function numberField(body, name) {
  const match = new RegExp(`\\n\\t\\t${name} = (\\d+)`).exec(`\n${body}`);
  return match ? Number(match[1]) : undefined;
}

/** Parse `Gems.lua` into name -> records, keeping every variant of a name. */
export function parseGemsLua(text) {
  const byName = new Map();
  for (const match of text.matchAll(/\n\t\["([^"]+)"\] = \{\n([\s\S]*?)\n\t\},/g)) {
    const key = match[1];
    const body = match[2];
    const name = field(body, 'name');
    if (!name) continue;
    // The table key is PoB's internal variant id; `gameId` is the
    // BaseItemTypes path the game and the Build Planner load. PoB's own
    // exporter writes `gameId`, so the key must never reach a `.build` file.
    const record = {
      id: field(body, 'gameId') ?? key,
      key,
      name,
      gemType: field(body, 'gemType') ?? 'Unknown',
      tagString: field(body, 'tagString') ?? '',
      category: field(body, 'gemFamily'),
      support: body.includes('support = true'),
      reqStr: numberField(body, 'reqStr') ?? 0,
      reqDex: numberField(body, 'reqDex') ?? 0,
      reqInt: numberField(body, 'reqInt') ?? 0,
      tier: numberField(body, 'Tier'),
      maxLevel: numberField(body, 'naturalMaxLevel'),
    };
    const records = byName.get(name) ?? [];
    records.push(record);
    byName.set(name, records);
  }
  return byName;
}

/** Read and verify the pinned PoB gem table. */
export async function readPinnedGemsLua(path) {
  const bytes = await readFile(path);
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== SOURCE.sha256) {
    throw new Error(`Gems.lua SHA-256 mismatch: expected ${SOURCE.sha256}, got ${digest}`);
  }
  return parseGemsLua(bytes.toString('utf8'));
}
