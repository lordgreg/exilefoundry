#!/usr/bin/env node
/**
 * Refreshes the PoE 2 ascendancy graph from the PoE 2 wiki.
 *
 *   node scripts/refresh-ascendancies-poe2.mjs
 *   node scripts/refresh-ascendancies-poe2.mjs --check
 *
 * Cargo tables:
 *   ascendancy_classes  class, id and name for each ascendancy
 *   passive_skills      the small passives and notables, filtered to in-game
 *                       ascendancy nodes
 *
 * The generated YAML carries the fetch timestamp and a content hash so the
 * scheduled check can report drift without rewriting the file.
 *
 * The wiki lags brand-new ascendancies on a major release. Pass
 * `--include-tree-only` to fill any ascendancy the pinned passive-tree export
 * knows but the wiki does not from `src/generated/poe2/tree-geometry.json`.
 * The default stays wiki-only, because the filter catalogue
 * (`src/presets/poe2/filter/group-ascendancies.yaml`) needs a reviewed family
 * mapping before a new ascendancy may be exposed.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/presets/poe2/ascendancies.yaml');
const GEOMETRY = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');
const BASE = 'https://www.poe2wiki.net/wiki/Special:CargoExport';
const PARSER_VERSION = 1;
const USER_AGENT = 'ExileFoundry/0.1 (+https://exilefoundry.app)';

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

const clean = (value) =>
  decodeEntities(value)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\s+/g, ' ')
    .trim();

const slug = (value) =>
  clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const hash = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function query(table, fields, where = '') {
  const params = new URLSearchParams({
    tables: table,
    fields,
    limit: '5000',
    format: 'json',
  });
  if (where) params.set('where', where);
  const response = await fetch(`${BASE}?${params}`, {
    headers: { 'user-agent': USER_AGENT },
  });
  if (!response.ok) throw new Error(`${table}: ${response.status} ${response.statusText}`);
  return response.json();
}

function effectsOf(value) {
  const text = clean(value);
  if (!text) return [];
  return [...new Set(text.split(/\n+/).map((entry) => entry.trim()).filter(Boolean))];
}

async function main() {
  const check = process.argv.includes('--check');
  const [classes, passives] = await Promise.all([
    query(
      'ascendancy_classes',
      '_pageName=page,character_class,character_id,id,name',
    ),
    query(
      'passive_skills',
      '_pageName=page,ascendancy_class,id,name,is_notable,is_starting_node,stat_text,is_in_game',
      'ascendancy_class IS NOT NULL',
    ),
  ]);

  const nodesByAscendancy = new Map();
  for (const row of passives) {
    const ascendancy = clean(row['ascendancy class']);
    if (!ascendancy) continue;
    if (Number(row['is in game'] ?? 0) !== 1) continue;
    if (Number(row['is starting node'] ?? 0) === 1) continue;
    const name = clean(row.name);
    const effect = effectsOf(row['stat text']);
    if (!name || effect.length === 0) continue;
    if (!nodesByAscendancy.has(ascendancy)) nodesByAscendancy.set(ascendancy, []);
    nodesByAscendancy.get(ascendancy).push({
      id: slug(name) || slug(row.id),
      name,
      notable: Number(row['is notable'] ?? 0) === 1,
      effect,
    });
  }

  const ordered = [...classes].sort(
    (a, b) =>
      Number(a.character_id ?? 0) - Number(b.character_id ?? 0) ||
      Number(a.id ?? 0) - Number(b.id ?? 0) ||
      clean(a.page).localeCompare(clean(b.page)),
  );
  const ascendancies = {};
  for (const row of ordered) {
    const name = clean(row.page);
    const nodes = (nodesByAscendancy.get(name) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    if (nodes.length === 0) continue;
    ascendancies[slug(name)] = {
      name,
      class: clean(row['character class']),
      nodes,
    };
  }

  const includeTreeOnly = process.argv.includes('--include-tree-only');
  const geometry = includeTreeOnly
    ? JSON.parse(await readFile(GEOMETRY, 'utf8'))
    : { classes: [], nodes: [] };
  const wikiNames = new Set(Object.values(ascendancies).map((entry) => entry.name));
  const geometryNodes = geometry.nodes ?? [];
  let filled = 0;
  for (const characterClass of geometry.classes ?? []) {
    for (const ascendancy of characterClass.ascendancies ?? []) {
      if (wikiNames.has(ascendancy.name)) continue;
      const nodes = geometryNodes
        .filter(
          (node) =>
            node.ascendancyName === ascendancy.name &&
            node.name !== ascendancy.name &&
            node.onlyImage !== true &&
            (node.stats ?? []).length > 0,
        )
        .map((node) => ({
          id: slug(node.name),
          name: node.name,
          notable: node.notable === true,
          effect: [...new Set(node.stats.map((stat) => clean(stat)).filter(Boolean))],
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      if (nodes.length === 0) continue;
      ascendancies[slug(ascendancy.name)] = {
        name: ascendancy.name,
        class: characterClass.name,
        nodes,
      };
      filled += 1;
    }
  }

  const output = {
    schemaVersion: 1,
    game: 'poe2',
    source: {
      kind: filled > 0 ? 'poe2wiki-cargo+tree-geometry' : 'poe2wiki-cargo',
      tables: ['ascendancy_classes', 'passive_skills'],
      fetchedAt: new Date().toISOString(),
      parserVersion: PARSER_VERSION,
      rows: { classes: classes.length, passives: passives.length, filledFromTree: filled },
      sha256: hash({ parserVersion: PARSER_VERSION, ascendancies }),
    },
    ascendancies,
  };

  if (check) {
    let previous;
    try {
      previous = parse(await readFile(OUT, 'utf8'));
    } catch {
      previous = null;
    }
    console.log(
      JSON.stringify(
        {
          game: 'poe2',
          changed: previous?.source?.sha256 !== output.source.sha256,
          previous: previous?.source?.sha256 ?? null,
          current: output.source.sha256,
          rows: output.source.rows,
          ascendancies: Object.keys(ascendancies).length,
        },
        null,
        2,
      ),
    );
    return;
  }

  await writeFile(OUT, stringify(output));
  console.log(
    `Wrote ${Object.keys(ascendancies).length} PoE 2 ascendancies from ${classes.length} class rows and ${passives.length} passive rows.`,
  );
}

await main();
