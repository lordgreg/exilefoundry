import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { OfficialTreeSource } from './sources.ts';
import {
  importOfficialTreeSources,
  parseImportArguments,
  prepareOfficialTreeSource,
} from '../../../../scripts/assets/official-tree/import.ts';
import { parseOfficialTreeManifest } from './manifest.ts';

function git(root: string, args: readonly string[]): string {
  return execFileSync('git', [...args], { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
}

function hash(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

async function writeFiles(root: string, files: Readonly<Record<string, string>>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, content);
  }
}

async function commitFixture(
  root: string,
  files: Readonly<Record<string, string>>,
  remote: string,
  tag: string,
): Promise<string> {
  await mkdir(root, { recursive: true });
  await writeFiles(root, files);
  git(root, ['init', '-q']);
  git(root, ['config', 'user.email', 'fixture@example.invalid']);
  git(root, ['config', 'user.name', 'Fixture']);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'synthetic fixture']);
  git(root, ['tag', tag]);
  git(root, ['remote', 'add', 'origin', remote]);
  return git(root, ['rev-parse', 'HEAD']);
}

interface IndividualFixture {
  readonly source: OfficialTreeSource;
  readonly repo: string;
  readonly dataText: string;
}

async function individualFixture(
  root: string,
  options: { remote?: string; tag?: string; repository?: string } = {},
): Promise<IndividualFixture> {
  const dataText = `${JSON.stringify({
    tree: 'Default',
    classes: [{ name: 'Witch' }],
    nodes: { 1: { name: 'Synthetic node' } },
    groups: { 0: { x: 0, y: 0 } },
    sprites: {
      frame: {
        '0.5': {
          filename: 'https://web.poecdn.com/image/passive-skill/frame-0.png?abc',
          coords: { SyntheticFrame: { x: 0, y: 0, w: 1, h: 1 } },
        },
      },
    },
  }, null, 2)}\n`;
  const tag = options.tag ?? '9.9.9';
  const repository = options.repository ?? 'https://github.com/example/synthetic-tree';
  const commit = await commitFixture(root, {
    'data.json': dataText,
    'assets/frame-0.png': 'synthetic-frame-bytes',
    'README.md': 'synthetic fixture\n',
  }, options.remote ?? `${repository}.git`, tag);
  return {
    repo: root,
    dataText,
    source: {
      id: 'synthetic-poe1',
      game: 'poe1',
      kind: 'passive',
      title: 'Synthetic PoE 1 passive tree',
      repository,
      tag,
      commit,
      patch: tag,
      dataFile: 'data.json',
      assetMode: 'individual-files',
      sourceFiles: [{ path: 'data.json', sha256: hash(dataText) }],
      categories: {
        present: ['passive-tree-data', 'passive-node-spritesheets'],
        absent: ['item-icons', 'gem-and-support-icons', 'currency-icons', 'class-illustrations', 'character-portraits'],
      },
    },
  };
}

describe('official tree import', () => {
  it('installs a validated source and repeats byte-identically', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-import-'));
    try {
      const fixture = await individualFixture(join(temp, 'repo'));
      const cacheRoot = join(temp, 'cache');
      const request = {
        sources: [fixture.source],
        sourcePaths: { [fixture.source.id]: fixture.repo },
        cacheRoot,
      };
      const first = await importOfficialTreeSources(request);
      expect(first.checkOnly).toBe(false);
      expect(first.sources[0]).toMatchObject({ status: 'installed', files: 2 });
      const manifestPath = join(cacheRoot, 'sources', fixture.source.id, 'manifest.json');
      const firstManifest = await readFile(manifestPath, 'utf8');
      const parsed = parseOfficialTreeManifest(firstManifest, fixture.source);
      expect(parsed.inventory).toMatchObject({ nodes: 1, groups: 1, classes: 1, spriteSheets: 1 });
      expect(parsed.files.map((file) => file.path)).toEqual(['assets/frame-0.png', 'data.json']);

      const second = await importOfficialTreeSources(request);
      expect(second.sources[0].status).toBe('installed');
      expect(await readFile(manifestPath, 'utf8')).toBe(firstManifest);
      expect(await readFile(join(cacheRoot, 'sources', fixture.source.id, 'assets/frame-0.png'), 'utf8'))
        .toBe('synthetic-frame-bytes');
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('imports PoE 2 spritesheet pairs with their external JSON', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-pairs-'));
    try {
      const repo = join(temp, 'repo');
      const dataText = `${JSON.stringify({
        tree: 'Default',
        classes: [{ name: 'Witch' }],
        nodes: { 1: {} },
        groups: { 0: {} },
        edges: [],
      }, null, 2)}\n`;
      const commit = await commitFixture(repo, {
        'data.json': dataText,
        'assets/skills.json': JSON.stringify({
          meta: { image: 'skills.webp', size: { w: 1, h: 1 } },
          frames: { Synthetic: { frame: { x: 0, y: 0, w: 1, h: 1 } } },
        }),
        'assets/skills.webp': 'synthetic-webp-bytes',
      }, 'https://github.com/example/synthetic-poe2.git', '0.5.0');
      const source: OfficialTreeSource = {
        id: 'synthetic-poe2',
        game: 'poe2',
        kind: 'passive',
        title: 'Synthetic PoE 2 passive tree',
        repository: 'https://github.com/example/synthetic-poe2',
        tag: '0.5.0',
        commit,
        patch: '0.5.0',
        dataFile: 'data.json',
        assetMode: 'spritesheet-pairs',
        sourceFiles: [{ path: 'data.json', sha256: hash(dataText) }],
        categories: { present: ['passive-tree-data'], absent: ['item-icons'] },
      };
      const cacheRoot = join(temp, 'cache');
      await importOfficialTreeSources({ sources: [source], sourcePaths: { [source.id]: repo }, cacheRoot });
      const manifest = parseOfficialTreeManifest(
        await readFile(join(cacheRoot, 'sources', source.id, 'manifest.json'), 'utf8'),
        source,
      );
      expect(manifest.inventory.spriteSheets).toBe(1);
      expect(manifest.files.map((file) => file.path)).toEqual([
        'assets/skills.json',
        'assets/skills.webp',
        'data.json',
      ]);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('rejects a different origin, commit or tag before writing anything', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-pins-'));
    try {
      const repo = join(temp, 'repo');
      const fixture = await individualFixture(repo, {
        remote: 'https://github.com/example/not-the-source.git',
      });
      const cacheRoot = join(temp, 'cache');
      await expect(importOfficialTreeSources({
        sources: [fixture.source],
        sourcePaths: { [fixture.source.id]: repo },
        cacheRoot,
      })).rejects.toThrow(/not the pinned repository/);
      await expect(lstat(cacheRoot)).rejects.toThrow();

      const commitFixtureAgain = await individualFixture(join(temp, 'repo2'));
      await expect(importOfficialTreeSources({
        sources: [{ ...commitFixtureAgain.source, commit: 'f'.repeat(40) }],
        sourcePaths: { [commitFixtureAgain.source.id]: commitFixtureAgain.repo },
        cacheRoot: join(temp, 'cache2'),
      })).rejects.toThrow(/HEAD/);

      const tagFixture = await individualFixture(join(temp, 'repo3'));
      await expect(importOfficialTreeSources({
        sources: [{ ...tagFixture.source, tag: '9.9.10', patch: '9.9.10' }],
        sourcePaths: { [tagFixture.source.id]: tagFixture.repo },
        cacheRoot: join(temp, 'cache3'),
      })).rejects.toThrow(/cat-file/);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('keeps the last-good output when a later validation fails', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-retain-'));
    try {
      const repo = join(temp, 'repo');
      const fixture = await individualFixture(repo);
      const cacheRoot = join(temp, 'cache');
      const request = {
        sources: [fixture.source],
        sourcePaths: { [fixture.source.id]: fixture.repo },
        cacheRoot,
      };
      await importOfficialTreeSources(request);
      const manifestPath = join(cacheRoot, 'sources', fixture.source.id, 'manifest.json');
      const assetPath = join(cacheRoot, 'sources', fixture.source.id, 'assets/frame-0.png');
      const beforeManifest = await readFile(manifestPath, 'utf8');
      const beforeAsset = await readFile(assetPath, 'utf8');

      const changedData = `${fixture.dataText.slice(0, -2)},"added":true}\n`;
      await writeFile(join(repo, 'data.json'), changedData);
      git(repo, ['add', 'data.json']);
      git(repo, ['commit', '-qm', 'changed']);
      git(repo, ['tag', '-f', '9.9.9']);
      const newCommit = git(repo, ['rev-parse', 'HEAD']);
      await expect(importOfficialTreeSources({
        sources: [{ ...fixture.source, commit: newCommit }],
        sourcePaths: { [fixture.source.id]: fixture.repo },
        cacheRoot,
      })).rejects.toThrow(/does not match pinned/);

      expect(await readFile(manifestPath, 'utf8')).toBe(beforeManifest);
      expect(await readFile(assetPath, 'utf8')).toBe(beforeAsset);
      await expect(prepareOfficialTreeSource(fixture.source, repo)).rejects.toThrow(/HEAD/);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('supports check-only validation without creating the cache', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-check-'));
    try {
      const fixture = await individualFixture(join(temp, 'repo'));
      const cacheRoot = join(temp, 'cache');
      const report = await importOfficialTreeSources({
        sources: [fixture.source],
        sourcePaths: { [fixture.source.id]: fixture.repo },
        cacheRoot,
        checkOnly: true,
      });
      expect(report.sources[0]).toMatchObject({ status: 'validated', manifestPath: null });
      await expect(lstat(cacheRoot)).rejects.toThrow();
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('parses explicit source paths and flags', () => {
    expect(parseImportArguments([
      '--source', 'poe1-passive=/a',
      '--source=poe2-passive=/b',
      '--cache-root', '/cache',
      '--check',
    ])).toEqual({
      sourcePaths: { 'poe1-passive': '/a', 'poe2-passive': '/b' },
      cacheRoot: '/cache',
      checkOnly: true,
      help: false,
    });
    expect(() => parseImportArguments(['--source', 'missing'])).toThrow(/<id>=<path>/);
    expect(() => parseImportArguments(['--unknown'])).toThrow(/Unknown argument/);
  });
});
