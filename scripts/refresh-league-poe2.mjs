#!/usr/bin/env node
/**
 * Refreshes the pinned PoE 2 league from the PoE 2 wiki.
 *
 *   node scripts/refresh-league-poe2.mjs
 *   node scripts/refresh-league-poe2.mjs --check
 *
 * The wiki challenge-league table is ordered newest first. The active league is
 * the newest row whose release date is not in the future. The source hash makes
 * the scheduled check detect drift without rewriting the file.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/presets/poe2/league.yaml');
const URL = 'https://www.poe2wiki.net/wiki/League';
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

const clean = (value) => decodeEntities(value).replace(/\s+/g, ' ').trim();
const slug = (value) =>
  clean(value)
    .replace(/\s+league$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function parseDate(value) {
  const match = clean(value).match(
    /^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(\d{2}):(\d{2}) (AM|PM)$/,
  );
  if (!match) return null;
  let hour = Number(match[4]);
  if (match[7] === 'AM' && hour === 12) hour = 0;
  if (match[7] === 'PM' && hour !== 12) hour += 12;
  return new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      hour,
      Number(match[5]),
      Number(match[6]),
    ),
  );
}

const hash = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function main() {
  const check = process.argv.includes('--check');
  const response = await fetch(URL, { headers: { 'user-agent': USER_AGENT } });
  if (!response.ok) throw new Error(`${URL}: ${response.status} ${response.statusText}`);
  const html = await response.text();
  const table = [...html.matchAll(/<table[\s\S]*?<\/table>/g)]
    .map((match) => match[0])
    .find((candidate) => /Challenge League/.test(candidate));
  if (!table) throw new Error('challenge-league table not found');

  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map((row) =>
      [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((cell) =>
        clean(cell[1].replace(/<[^>]+>/g, ' ')),
      ),
    )
    .filter((cells) => cells.length >= 5);

  const now = Date.now();
  const leagues = rows
    .slice(1)
    .map(([name, release, , , version]) => ({
      name: clean(name),
      id: slug(name),
      startsAt: parseDate(release),
      patch: clean(version),
    }))
    .filter((entry) => entry.name && entry.id && entry.startsAt && entry.patch)
    .filter((entry) => entry.startsAt.getTime() <= now)
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());

  const current = leagues[0];
  if (!current) throw new Error('no released challenge league found');

  const output = {
    schemaVersion: 1,
    game: 'poe2',
    league: current.id,
    patch: current.patch,
    startsAt: current.startsAt.toISOString(),
    source: {
      kind: 'poe2wiki-page',
      url: URL,
      fetchedAt: new Date().toISOString(),
      parserVersion: PARSER_VERSION,
      sha256: hash({
        parserVersion: PARSER_VERSION,
        league: current.id,
        patch: current.patch,
        startsAt: current.startsAt.toISOString(),
      }),
    },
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
          league: current.id,
          patch: current.patch,
          startsAt: output.startsAt,
        },
        null,
        2,
      ),
    );
    return;
  }

  await writeFile(OUT, stringify(output));
  console.log(`Wrote PoE 2 league ${current.id} (${current.patch}), starts ${output.startsAt}.`);
}

await main();
