#!/usr/bin/env node
/**
 * Refreshes the committed quest-reward baselines.
 *
 *   node scripts/refresh-quest-rewards-poe1.mjs
 *   node scripts/refresh-quest-rewards-poe1.mjs --check
 *
 * PoE 1 comes from the PoE Wiki Cargo tables `quest_rewards` and
 * `vendor_rewards`. PoE 2 comes from the "List of quest rewards" page, which
 * currently documents permanent campaign rewards only; gem and vendor rows are
 * marked as an explicit coverage gap rather than invented.
 *
 * The generated YAML is the source of truth for the site. `--check` fetches the
 * current data and compares its canonical hash with the committed baseline; it
 * never writes. The GitHub workflow uses that mode to report drift.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const POE1_OUT = resolve(ROOT, 'src/presets/poe1/quest-rewards.yaml');
const POE2_OUT = resolve(ROOT, 'src/presets/poe2/quest-rewards.yaml');
const POE1_TABLES = [
  'https://www.poewiki.net/wiki/Special:CargoExport?tables=quest_rewards&fields=_pageName%3Ditem%2Cact%2Cclasses%2Cquest%2Cquest_id%2Citem_level%2Crarity%2Csockets%2Cnotes&limit=5000&format=json',
  'https://www.poewiki.net/wiki/Special:CargoExport?tables=vendor_rewards&fields=_pageName%3Ditem%2Cact%2Cclasses%2Cnpc%2Cquest%2Cquest_id&limit=5000&format=json',
];
const POE2_URL = 'https://www.poe2wiki.net/wiki/List_of_quest_rewards';
const PARSER_VERSION = 1;
const USER_AGENT = 'ExileFoundry/0.1 (+https://exilefoundry.app)';
const DIVINE_FONT_GEMS = [
  'Animate Weapon of Ranged Arms',
  'Lightning Tendrils of Eccentricity',
  'Smite of Divine Judgement',
  'Storm Burst of Repulsion',
  'Summon Skeletons of Mages',
];

const decodeEntities = (value) =>
  String(value ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const clean = (value) => decodeEntities(value).replace(/\s+/g, ' ').trim();
const classesOf = (value) =>
  [...new Set((Array.isArray(value) ? value : []).map(clean).filter(Boolean))].sort();

const hash = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function fetchJson(url) {
  const response = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
  return response.json();
}

async function poe1() {
  const [questRows, vendorRows] = await Promise.all(POE1_TABLES.map(fetchJson));
  const gemLevels = JSON.parse(
    await readFile(resolve(ROOT, 'src/generated/poe1/gem-levels.json'), 'utf8'),
  ).gems;
  const gemNames = new Set(Object.keys(gemLevels));
  const kindOf = (item) =>
    gemNames.has(item) || gemNames.has(item.replace(/ Support$/, '')) ? 'gem' : 'item';
  // Siosa and Lilly stock is recorded in the wiki's quest table as well as its
  // vendor table. It is not a free class reward, so the vendor row wins.
  const libraryStock = new Set(
    vendorRows
      .filter((row) => ['Siosa', 'Lilly Roth'].includes(clean(row.npc)))
      .map((row) => `${clean(row.item)}\0${clean(row['quest id'])}`),
  );
  const quests = new Map();
  const entry = (id, act, name) => {
    if (!quests.has(id)) quests.set(id, { id, act, name, rewards: [], vendor: [] });
    return quests.get(id);
  };
  for (const row of questRows) {
    const id = clean(row['quest id']);
    if (!id) continue;
    const quest = entry(id, Number(row.act), clean(row.quest));
    const item = clean(row.item);
    if (libraryStock.has(`${item}\0${id}`)) continue;
    quest.rewards.push({
      item,
      kind: kindOf(item),
      classes: classesOf(row.classes),
    });
  }
  for (const row of vendorRows) {
    const id = clean(row['quest id']);
    if (!id) continue;
    const quest = entry(id, Number(row.act), clean(row.quest));
    const item = clean(row.item);
    quest.vendor.push({
      item,
      kind: kindOf(item),
      npc: clean(row.npc),
      classes: classesOf(row.classes),
    });
  }
  for (const quest of quests.values()) {
    quest.rewards.sort((a, b) => a.item.localeCompare(b.item));
    quest.vendor.sort(
      (a, b) => a.item.localeCompare(b.item) || a.npc.localeCompare(b.npc),
    );
    if (quest.rewards.length === 0) delete quest.rewards;
    if (quest.vendor.length === 0) delete quest.vendor;
  }
  const list = [...quests.values()].sort(
    (a, b) => a.act - b.act || a.id.localeCompare(b.id),
  );
  return {
    schemaVersion: 1,
    game: 'poe1',
    source: {
      kind: 'poewiki-cargo',
      tables: ['quest_rewards', 'vendor_rewards'],
      fetchedAt: new Date().toISOString(),
      parserVersion: PARSER_VERSION,
      rows: { quest: questRows.length, vendor: vendorRows.length },
      coverage: 'complete',
      sha256: hash({ parserVersion: PARSER_VERSION, divineFont: DIVINE_FONT_GEMS, quests: list }),
    },
    divineFont: DIVINE_FONT_GEMS,
    quests: list,
  };
}

function tablesWithHeadings(html) {
  const tokens = [
    ...html.matchAll(/<h([234])[^>]*>([\s\S]*?)<\/h\1>|<table[\s\S]*?<\/table>/g),
  ];
  let heading = '';
  const tables = [];
  for (const token of tokens) {
    if (token[0].startsWith('<h')) {
      heading = clean(token[2].replace(/<[^>]+>/g, ' '));
      continue;
    }
    const rows = [...token[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
      .map((match) =>
        [...match[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) =>
          clean(cell[1].replace(/<[^>]+>/g, ' ')),
        ),
      )
      .filter((cells) => cells.length > 0 && cells.some(Boolean));
    tables.push({ heading, rows });
  }
  return tables;
}

async function poe2() {
  const response = await fetch(POE2_URL, { headers: { 'user-agent': USER_AGENT } });
  if (!response.ok) throw new Error(`${POE2_URL}: ${response.status} ${response.statusText}`);
  const html = await response.text();
  const sections = tablesWithHeadings(html).filter(({ heading }) =>
    /^(Act [1-4]|Interlude)$/.test(heading),
  );
  const campaignRewards = [];
  for (const { heading, rows } of sections) {
    const act = heading === 'Interlude' ? 5 : Number(heading.replace('Act ', ''));
    for (const [area, objective, reward] of rows) {
      if (!area || !objective || !reward) continue;
      campaignRewards.push({ act, section: heading, area, objective, reward });
    }
  }
  return {
    schemaVersion: 1,
    game: 'poe2',
    source: {
      kind: 'poe2wiki-page',
      url: POE2_URL,
      fetchedAt: new Date().toISOString(),
      parserVersion: PARSER_VERSION,
      coverage: 'partial',
      notes:
        'Permanent campaign rewards only. Gem and vendor acquisition is not documented on this page yet and needs manual capture.',
      sha256: hash({ parserVersion: PARSER_VERSION, campaignRewards }),
    },
    campaignRewards,
  };
}

async function main() {
  const check = process.argv.includes('--check');
  const [poe1Data, poe2Data] = await Promise.all([poe1(), poe2()]);
  const outputs = [
    { path: POE1_OUT, data: poe1Data },
    { path: POE2_OUT, data: poe2Data },
  ];
  const results = [];
  for (const { path, data } of outputs) {
    let previous;
    try {
      previous = parse(await readFile(path, 'utf8'));
    } catch {
      previous = null;
    }
    const changed = previous?.source?.sha256 !== data.source.sha256;
    results.push({
      path,
      game: data.game,
      changed,
      previous: previous?.source?.sha256 ?? null,
      current: data.source.sha256,
      rows: data.source.rows ?? { campaignRewards: data.campaignRewards?.length ?? 0 },
    });
    if (!check) {
      await writeFile(path, stringify(data));
    }
  }
  if (check) {
    console.log(JSON.stringify(results, null, 2));
    process.exitCode = 0;
  } else {
    for (const result of results) {
      console.log(`${result.game}: ${result.changed ? 'updated' : 'unchanged'} ${result.path}`);
    }
  }
}

await main();
