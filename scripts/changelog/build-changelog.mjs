/**
 * Compiles CHANGELOG.md into src/generated/changelog.json.
 *
 *   npm run changelog:build   # rewrite the compiled data
 *   npm run changelog:check   # fail when src/generated/changelog.json is stale
 *
 * CHANGELOG.md is the only authored changelog source. A `## Unreleased` section
 * stages the next release; a `## <version> — <date>` section is the release
 * record that `.github/workflows/release.yml` copies into the GitHub Release.
 * Each section holds a title line and a flat `- ` bullet list.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = resolve(ROOT, 'CHANGELOG.md');
const OUTPUT = resolve(ROOT, 'src/generated/changelog.json');
const HEADING = /^(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/;

/** The site renders notes as text, so drop the inline markdown markers. */
const plain = (text) =>
  text.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** One release section: heading, a title line and a flat bullet list. */
function parseSection(heading, lines, releases) {
  const match = heading.match(HEADING);
  if (!match) {
    if (heading.trim() !== 'Unreleased') {
      fail(`CHANGELOG.md has an unknown section heading: "## ${heading}".`);
    }
    return;
  }
  const [, version, date] = match;
  if (releases.some((release) => release.version === version)) {
    fail(`CHANGELOG.md lists ${version} more than once.`);
  }

  const body = lines.map((line) => line.trimEnd());
  const title = body.find((line) => line.trim().length > 0);
  if (!title) fail(`CHANGELOG.md section ${version} has no title line.`);

  const notes = [];
  for (const line of body.slice(body.indexOf(title) + 1)) {
    if (line.trim().length === 0) continue;
    if (line.startsWith('- ')) {
      notes.push(line.slice(2).trim());
    } else if (line.startsWith('  ') && notes.length > 0) {
      notes[notes.length - 1] = `${notes[notes.length - 1]} ${line.trim()}`;
    } else {
      fail(
        `CHANGELOG.md section ${version} has a line that is not a bullet or its continuation: "${line.trim()}".`,
      );
    }
  }
  if (notes.length === 0) fail(`CHANGELOG.md section ${version} has no notes.`);

  releases.push({
    version,
    date,
    title: plain(title.trim()),
    notes: notes.map(plain),
  });
}

function parse(markdown) {
  if (!markdown.startsWith('# Changelog')) {
    fail('CHANGELOG.md must start with "# Changelog".');
  }
  const releases = [];
  for (const part of markdown.split(/^## /m).slice(1)) {
    const [heading, ...lines] = part.split('\n');
    parseSection(heading, lines, releases);
  }
  for (let index = 1; index < releases.length; index += 1) {
    const left = releases[index - 1].version.split('.').map(Number);
    const right = releases[index].version.split('.').map(Number);
    for (let part = 0; part < 3; part += 1) {
      if (left[part] !== right[part]) {
        if (left[part] < right[part]) {
          fail(
            `CHANGELOG.md must list releases newest first; ${releases[index - 1].version} comes before ${releases[index].version}.`,
          );
        }
        break;
      }
    }
  }
  return `${JSON.stringify({ releases }, null, 2)}\n`;
}

const source = await readFile(SOURCE, 'utf8');
const expected = parse(source);
const current = await readFile(OUTPUT, 'utf8').catch(() => null);

if (process.argv.includes('--check')) {
  if (current !== expected) {
    fail('src/generated/changelog.json is stale; run npm run changelog:build.');
  }
  console.log('src/generated/changelog.json matches CHANGELOG.md.');
} else {
  await writeFile(OUTPUT, expected);
  const { releases } = JSON.parse(expected);
  console.log(`Compiled CHANGELOG.md (${releases.length} releases) -> src/generated/changelog.json.`);
}
