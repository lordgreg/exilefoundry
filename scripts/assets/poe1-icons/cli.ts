#!/usr/bin/env node
/**
 * PoE 1 item icon pipeline.
 *
 *   refresh  resolve guide items against pinned RePoE, download the art from
 *            GGG's public CDN and rewrite the committed manifest + cache
 *   import   download any manifest-listed file missing from the cache and
 *            verify it against the pinned SHA-256 (used by `npm run build`)
 *   check    offline coverage check of the committed manifest
 *
 * The manifest lives in `src/generated/poe1/icons.json`; the bytes live in the
 * gitignored `.cache/poe1-icons` directory and are bundled by the deploy build.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parsePoe1IconManifest,
  poe1IconKey,
  poe1IconUrl,
  POE1_ICON_CACHE_DIR,
  POE1_ICON_CDN_ROOT,
  type Poe1IconEntry,
  type Poe1IconManifest,
} from '../../../src/core/assets/poe1-icons.ts';
import {
  buildRepoeIconIndex,
  resolvePoe1IconRefs,
  type ResolvedPoe1Icon,
} from '../../../src/core/assets/poe1-icons-resolve.ts';
import { collectPoe1IconRefs } from './collect.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BUILDS_DIR = resolve(ROOT, 'src/generated/poe1/builds');
const MANIFEST_PATH = resolve(ROOT, 'src/generated/poe1/icons.json');
const BASE_TYPES_PATH = resolve(ROOT, 'src/core/data/base-types.json');
const DEFAULT_CACHE_ROOT = resolve(ROOT, POE1_ICON_CACHE_DIR);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CONCURRENCY = 6;
const ATTEMPTS = 3;

type Command = 'refresh' | 'import' | 'check';

interface Options {
  readonly command: Command;
  readonly cacheRoot: string;
}

function parseArguments(argv: readonly string[]): Options {
  const [command, ...rest] = argv;
  if (command !== 'refresh' && command !== 'import' && command !== 'check') {
    throw new Error('Usage: poe1-icons <refresh|import|check> [--cache-root <dir>]');
  }
  let cacheRoot = DEFAULT_CACHE_ROOT;
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index]!;
    if (argument.startsWith('--cache-root=')) cacheRoot = resolve(argument.slice('--cache-root='.length));
    else if (argument === '--cache-root') {
      const value = rest[index + 1];
      if (!value) throw new Error('--cache-root requires a value');
      cacheRoot = resolve(value);
      index += 1;
    } else throw new Error(`Unknown argument ${argument}`);
  }
  return { command, cacheRoot };
}

async function main(): Promise<void> {
  const options = parseArguments(process.argv.slice(2));
  const report = options.command === 'refresh'
    ? await refresh(options)
    : options.command === 'import'
      ? await importIcons(options)
      : await check(options);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

async function refresh(options: Options): Promise<Record<string, unknown>> {
  const refs = await collectPoe1IconRefs(BUILDS_DIR);
  const baseTypes = JSON.parse(await readFile(BASE_TYPES_PATH, 'utf8')) as {
    meta?: { source?: unknown };
  };
  const source = baseTypes.meta?.source;
  if (typeof source !== 'string' || !source.endsWith('/base_items.json')) {
    throw new Error('base-types.json meta.source must point at the pinned RePoE base_items.json');
  }
  const [baseItems, uniques] = await Promise.all([
    fetchJson(source),
    fetchJson(source.replace(/base_items\.json$/, 'uniques.json')),
  ]);
  const resolved = resolvePoe1IconRefs(refs, buildRepoeIconIndex(baseItems, uniques));

  const byArtPath = new Map<string, ResolvedPoe1Icon[]>();
  for (const icon of resolved) {
    const list = byArtPath.get(icon.artPath) ?? [];
    list.push(icon);
    byArtPath.set(icon.artPath, list);
  }

  const files = assignFileNames([...byArtPath.keys()].sort());
  const downloads = await mapLimit([...byArtPath.keys()].sort(), CONCURRENCY, async (artPath) => {
    const { body, sha256 } = await downloadIcon(artPath);
    await writeAtomic(join(options.cacheRoot, files.get(artPath)!), body);
    return { artPath, sha256, bytes: body.byteLength };
  });
  const downloaded = new Map(downloads.map((entry) => [entry.artPath, entry]));

  const icons: Record<string, Poe1IconEntry> = {};
  for (const icon of resolved) {
    const file = files.get(icon.artPath)!;
    const bytes = downloaded.get(icon.artPath)!;
    icons[poe1IconKey(icon.kind, icon.name)] = Object.freeze({
      kind: icon.kind,
      name: icon.name,
      file,
      artPath: icon.artPath,
      sha256: bytes.sha256,
      bytes: bytes.bytes,
      artVia: icon.artVia,
    });
  }
  const manifest: Poe1IconManifest = {
    schemaVersion: 1,
    source: POE1_ICON_CDN_ROOT,
    retrievedAt: new Date().toISOString(),
    icons: sortKeys(icons),
  };
  await writeAtomic(MANIFEST_PATH, Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));

  return {
    command: 'refresh',
    manifest: MANIFEST_PATH,
    cacheRoot: options.cacheRoot,
    references: refs.length,
    files: byArtPath.size,
    bytes: downloads.reduce((total, entry) => total + entry.bytes, 0),
    reused: resolved.filter((icon) => icon.artVia === 'base-gem').map((icon) => `${icon.kind}:${icon.name}`),
  };
}

async function importIcons(options: Options): Promise<Record<string, unknown>> {
  const manifest = parsePoe1IconManifest(JSON.parse(await readFile(MANIFEST_PATH, 'utf8')));
  const files = new Map<string, Poe1IconEntry>();
  for (const entry of Object.values(manifest.icons)) {
    if (!files.has(entry.file)) files.set(entry.file, entry);
  }

  const results = await mapLimit([...files.entries()].sort(([a], [b]) => a.localeCompare(b)), CONCURRENCY,
    async ([file, entry]) => {
      const target = join(options.cacheRoot, file);
      if (existsSync(target)) {
        const existing = await readFile(target);
        if (sha256(existing) === entry.sha256) return { file, state: 'cached' as const };
      }
      try {
        const { body, sha256: actual } = await downloadIcon(entry.artPath);
        if (actual !== entry.sha256) {
          throw new Error(`artwork changed upstream (${entry.artPath}); run \`npm run icons:poe1:refresh\``);
        }
        await writeAtomic(target, body);
        return { file, state: 'imported' as const };
      } catch (error) {
        return { file, state: 'failed' as const, reason: message(error) };
      }
    });

  const failed = results.filter((result) => result.state === 'failed');
  if (failed.length > 0) {
    throw new Error(`Failed to import ${failed.length} icon${failed.length === 1 ? '' : 's'}:\n`
      + failed.map((result) => `  - ${result.file}: ${result.reason}`).join('\n'));
  }
  return {
    command: 'import',
    cacheRoot: options.cacheRoot,
    files: results.length,
    imported: results.filter((result) => result.state === 'imported').length,
    cached: results.filter((result) => result.state === 'cached').length,
  };
}

async function check(options: Options): Promise<Record<string, unknown>> {
  const manifest = parsePoe1IconManifest(JSON.parse(await readFile(MANIFEST_PATH, 'utf8')));
  const refs = await collectPoe1IconRefs(BUILDS_DIR);
  const missing = refs
    .filter((ref) => !manifest.icons[poe1IconKey(ref.kind, ref.name)])
    .map((ref) => `${ref.kind}:${ref.name}`)
    .sort();
  if (missing.length > 0) {
    throw new Error(`PoE 1 icon manifest is missing ${missing.length} guide item`
      + `${missing.length === 1 ? '' : 's'}:\n`
      + missing.map((key) => `  - ${key}`).join('\n')
      + '\nRun `npm run icons:poe1:refresh` and commit src/generated/poe1/icons.json.');
  }
  const cachePresent = Object.values(manifest.icons)
    .some((entry) => existsSync(join(options.cacheRoot, entry.file)));
  return {
    command: 'check',
    references: refs.length,
    entries: Object.keys(manifest.icons).length,
    cachePresent,
  };
}

function assignFileNames(artPaths: readonly string[]): Map<string, string> {
  const used = new Set<string>();
  const files = new Map<string, string>();
  for (const artPath of artPaths) {
    const stem = slug(basename(artPath, '.dds'));
    let file = `${stem}.png`;
    if (used.has(file)) file = `${stem}-${sha256(Buffer.from(artPath)).slice(0, 8)}.png`;
    used.add(file);
    files.set(artPath, file);
  }
  return files;
}

async function downloadIcon(artPath: string): Promise<{ body: Buffer; sha256: string }> {
  const response = await fetchWithRetry(poe1IconUrl(artPath));
  const type = response.headers.get('content-type') ?? '';
  if (!type.startsWith('image/png')) throw new Error(`${artPath}: unexpected content-type ${type}`);
  const body = Buffer.from(await response.arrayBuffer());
  if (body.byteLength < PNG_MAGIC.length || !body.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    throw new Error(`${artPath}: response is not a PNG`);
  }
  return { body, sha256: sha256(body) };
}

async function fetchWithRetry(url: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(20_000),
        headers: { 'User-Agent': 'exilefoundry-icons/1.0 (contact: https://github.com/lordgreg/exilefoundry)' },
      });
      if (response.ok) return response;
      lastError = new Error(`${url}: HTTP ${response.status}`);
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastError = error;
    }
    await sleep(400 * attempt);
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithRetry(url);
  return response.json();
}

async function mapLimit<T, R>(
  values: readonly T[],
  limit: number,
  task: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await task(values[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

async function writeAtomic(target: string, body: Buffer): Promise<void> {
  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.tmp-${process.pid}`;
  await writeFile(temporary, body);
  try {
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}

function sha256(body: Buffer): string {
  return createHash('sha256').update(body).digest('hex');
}

function slug(value: string): string {
  const slugged = value
    .normalize('NFKD')
    .replaceAll(/['\u2019]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
  return slugged.length > 0 ? slugged : 'icon';
}

function sortKeys(icons: Record<string, Poe1IconEntry>): Record<string, Poe1IconEntry> {
  return Object.fromEntries(Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)));
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

main().catch((error: unknown) => {
  process.stderr.write(`${message(error)}\n`);
  process.exitCode = 1;
});
