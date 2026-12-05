import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { build } from 'vite';
import type { Plugin } from 'vite';
import {
  OFFICIAL_ASSETS_URL_PREFIX,
  officialAssetsManifestPath,
  parseOfficialAssetRequestPath,
} from './cache.ts';
import {
  buildOfficialTreeManifest,
  serializeOfficialTreeManifest,
  type OfficialTreeManifest,
} from './manifest.ts';
import { requireOfficialTreeSource } from './sources.ts';
import { serveOfficialAssetRequest } from '../../../../scripts/assets/official-tree/serve.ts';
import { officialAssetsDevPlugin } from '../../../../scripts/assets/official-tree/vite-plugin.ts';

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

async function listFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const found: string[] = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      found.push(...(await listFiles(join(root, entry.name))).map((path) => `${entry.name}/${path}`));
    } else {
      found.push(entry.name);
    }
  }
  return found;
}

function fixtureManifest(assetBytes: string, assetPath = 'assets/ok.png'): OfficialTreeManifest {
  const source = requireOfficialTreeSource('poe1-passive');
  return buildOfficialTreeManifest(source, {
    files: [
      ...source.sourceFiles.map((file) => ({
        path: file.path,
        bytes: 3,
        sha256: file.sha256,
      })),
      { path: assetPath, bytes: Buffer.byteLength(assetBytes), sha256: hash(assetBytes) },
    ],
    nodes: 1,
    groups: 1,
    classes: 1,
    spriteSheets: 1,
  });
}

async function syntheticCache(root: string, assetBytes = 'synthetic-png-bytes'): Promise<OfficialTreeManifest> {
  const source = requireOfficialTreeSource('poe1-passive');
  const manifest = fixtureManifest(assetBytes);
  await writeFiles(root, {
    [`sources/${source.id}/manifest.json`]: serializeOfficialTreeManifest(manifest),
    [`sources/${source.id}/assets/ok.png`]: assetBytes,
  });
  return manifest;
}

describe('official asset dev serving', () => {
  it('serves only exact manifest-listed regular files', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-serve-'));
    try {
      const cacheRoot = join(temp, 'cache');
      const manifest = await syntheticCache(cacheRoot);
      const source = requireOfficialTreeSource('poe1-passive');
      const served = await serveOfficialAssetRequest({
        cacheRoot,
        source,
        manifest,
        relativePath: 'assets/ok.png',
      });
      expect(served).toMatchObject({
        status: 200,
        contentType: 'image/png',
        sourceId: 'poe1-passive',
        relativePath: 'assets/ok.png',
      });
      if (served.status === 200) expect(served.body.toString('utf8')).toBe('synthetic-png-bytes');

      expect(await serveOfficialAssetRequest({
        cacheRoot,
        source,
        manifest,
        relativePath: 'assets/not-manifested.png',
      })).toMatchObject({ status: 404 });
      expect(await serveOfficialAssetRequest({
        cacheRoot,
        source,
        manifest,
        relativePath: '../manifest.json',
      })).toMatchObject({ status: 400 });
      expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe1-passive/assets/%2e%2e/secret`))
        .toBeNull();
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('rejects a symlink even when the manifest hash would match its target', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-link-'));
    try {
      const cacheRoot = join(temp, 'cache');
      const cacheSource = join(cacheRoot, 'sources', 'poe1-passive');
      const outside = join(temp, 'outside.txt');
      await writeFiles(cacheRoot, {
        'sources/poe1-passive/assets/.keep': '',
      });
      await writeFile(outside, 'outside-bytes');
      await symlink(outside, join(cacheSource, 'assets', 'link.png'));
      const source = requireOfficialTreeSource('poe1-passive');
      const manifest = fixtureManifest('outside-bytes', 'assets/link.png');
      expect(await serveOfficialAssetRequest({
        cacheRoot,
        source,
        manifest,
        relativePath: 'assets/link.png',
      })).toMatchObject({ status: 403 });
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('detects tampering against the manifest hash', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-tamper-'));
    try {
      const cacheRoot = join(temp, 'cache');
      const manifest = await syntheticCache(cacheRoot);
      await writeFile(join(cacheRoot, 'sources', 'poe1-passive', 'assets', 'ok.png'), 'replaced');
      expect(await serveOfficialAssetRequest({
        cacheRoot,
        source: requireOfficialTreeSource('poe1-passive'),
        manifest,
        relativePath: 'assets/ok.png',
      })).toMatchObject({ status: 409 });
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });
});

describe('official assets Vite plugin', () => {
  it('is absent without the exact switch and has no build or emit hooks', () => {
    expect(officialAssetsDevPlugin({ enabled: false })).toBeNull();
    const plugin = officialAssetsDevPlugin({ enabled: true, cacheRoot: '/tmp/does-not-need-to-exist' });
    expect(plugin).not.toBeNull();
    const resolved = plugin as Plugin;
    expect(resolved.apply).toBe('serve');
    expect(resolved.generateBundle).toBeUndefined();
    expect(resolved.writeBundle).toBeUndefined();
    expect(resolved.transform).toBeUndefined();
    expect(resolved.load).toBeUndefined();
  });

  it('does not leak cached assets into a production build', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-build-'));
    try {
      const project = join(temp, 'project');
      const cacheRoot = join(temp, 'cache');
      await syntheticCache(cacheRoot);
      await writeFiles(project, {
        'index.html': '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>\n',
        'main.js': 'document.body.dataset.synthetic = "true";\n',
      });
      const plugin = officialAssetsDevPlugin({ enabled: true, cacheRoot });
      expect(plugin).not.toBeNull();
      await build({
        root: project,
        configFile: false,
        logLevel: 'silent',
        plugins: [plugin as Plugin],
        build: { outDir: join(project, 'dist'), emptyOutDir: true, write: true },
      });
      const output = await listFiles(join(project, 'dist'));
      expect(output.some((path) => path.endsWith('ok.png'))).toBe(false);
      expect(output.some((path) => path.endsWith('manifest.json'))).toBe(false);
      expect(await readFile(officialAssetsManifestPath(cacheRoot, 'poe1-passive'), 'utf8'))
        .toContain('"publicDisplay": "prohibited"');
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });
});
