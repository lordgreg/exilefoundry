/**
 * Renders the generated parts of CHANGELOG.md from the site's changelog data.
 *
 *   npm run changelog:build   # rewrite the Unreleased block and new releases
 *   npm run changelog:check   # fail when the committed file is stale
 *
 * `src/content/changelog.ts` is the only authored source for the `Unreleased`
 * block and for any release that is not in the file yet. A published release
 * section is kept byte-for-byte: GitHub Releases are cut from those sections and
 * are not rewritten afterwards. The changelog page, the entry rail and this file
 * therefore read the same `RELEASES` entries.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RELEASES, UNRELEASED } from '../../src/content/changelog.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUTPUT = resolve(ROOT, 'CHANGELOG.md');
const WIDTH = 80;
const INDENT = '  ';
const INTRO = 'All notable changes to ExileFoundry. The same data powers the in-site changelog.';

function fail(message) {
  console.error(message);
  process.exit(1);
}

/**
 * Greedy wrap over atoms that never split an inline code span: a backtick span
 * that opens on one line has to close on the same line, or the markdown stops
 * rendering it as code.
 */
function atoms(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const result = [];
  let current = '';
  let open = false;
  for (const word of words) {
    current = current ? `${current} ${word}` : word;
    if ((word.match(/`/g) ?? []).length % 2 === 1) open = !open;
    if (!open) {
      result.push(current);
      current = '';
    }
  }
  if (current) result.push(current);
  return result;
}

function wrap(text, limit) {
  const lines = [];
  let line = '';
  for (const atom of atoms(text)) {
    if (line && `${line} ${atom}`.length > limit) {
      lines.push(line);
      line = atom;
    } else {
      line = line ? `${line} ${atom}` : atom;
    }
  }
  if (line) lines.push(line);
  return lines.join(`\n${INDENT}`);
}

const bullet = (note) => `- ${wrap(note, WIDTH - INDENT.length)}`;

const block = (heading, title, notes) =>
  `${heading}\n\n${title}\n\n${notes.map(bullet).join('\n')}`;

const renderUnreleased = () =>
  block('Unreleased', UNRELEASED.title, UNRELEASED.notes);

const renderRelease = (release) =>
  block(`${release.version} — ${release.date}`, release.title, release.notes);

/** Splits the committed file into its intro and one block per `## ` heading. */
function parseMarkdown(markdown) {
  const parts = markdown.split(/^## /m);
  const intro = parts[0].replace(/\s+$/, '');
  const blocks = parts.slice(1).map((raw) => {
    const newline = raw.indexOf('\n');
    const heading = raw.slice(0, newline).trimEnd();
    const version = heading.match(/^(\d+\.\d+\.\d+) — /)?.[1] ?? null;
    if (version === null && heading !== 'Unreleased') {
      fail(`CHANGELOG.md has an unknown section heading: "## ${heading}".`);
    }
    return { heading, version, text: raw.replace(/\s+$/, '') };
  });
  return { intro, blocks };
}

function render(current) {
  const { intro, blocks } = parseMarkdown(current);
  if (!intro.startsWith('# Changelog')) {
    fail('CHANGELOG.md must start with "# Changelog".');
  }
  const versions = new Set(RELEASES.map((release) => release.version));
  const orphan = blocks.find((entry) => entry.version && !versions.has(entry.version));
  if (orphan) {
    fail(
      `CHANGELOG.md has a section for ${orphan.version} with no RELEASES entry; remove it or add the release.`,
    );
  }
  const published = new Map(
    blocks.filter((entry) => entry.version).map((entry) => [entry.version, entry.text]),
  );

  const rendered = [];
  if (UNRELEASED) rendered.push(renderUnreleased());
  for (const release of RELEASES) {
    rendered.push(published.get(release.version) ?? renderRelease(release));
  }

  return `${intro}\n\n${rendered.map((text) => `## ${text}`).join('\n\n')}\n`;
}

const current = await readFile(OUTPUT, 'utf8');
const expected = render(current);

if (process.argv.includes('--check')) {
  if (current !== expected) {
    const at = [...current].findIndex((char, index) => char !== expected[index]);
    fail(
      `CHANGELOG.md is stale; run npm run changelog:build (first difference at character ${at}).`,
    );
  }
  console.log('CHANGELOG.md matches src/content/changelog.ts.');
} else {
  await writeFile(OUTPUT, expected);
  console.log(
    `Updated CHANGELOG.md (${UNRELEASED ? 'Unreleased + ' : ''}${RELEASES.length} releases).`,
  );
}
