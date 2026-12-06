import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import type { AddressInfo } from 'node:net';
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
import { build, createServer } from 'vite';
import type { Plugin } from 'vite';
import {
  OFFICIAL_ASSETS_URL_PREFIX,
  OFFICIAL_ASSETS_DIR_ENV,
  officialAssetsManifestPath,
  officialAssetsCacheRoot,
  parseOfficialAssetRequestPath,
} from './cache.ts';
import {
  buildOfficialTreeManifest,
  serializeOfficialTreeManifest,
  type OfficialTreeManifest,
} from './manifest.ts';
import {
  officialTreeSources,
  requireOfficialTreeSource,
  type OfficialTreeSource,
} from './sources.ts';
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

function syntheticSource(source: OfficialTreeSource): OfficialTreeSource {
  const data = JSON.stringify({ fixture: source.id });
  return {
    ...source,
    commit: 'synthetic-fixture',
    sourceFiles: [{ path: 'data.json', sha256: hash(data) }],
    dataFile: 'data.json',
  };
}

async function writeSyntheticSource(
  root: string,
  source: OfficialTreeSource,
  assetName: string,
): Promise<void> {
  const data = JSON.stringify({ fixture: source.id });
  const assetBytes = `synthetic-fixture:${source.id}`;
  const manifestSource = {
    ...source,
    sourceFiles: [{ path: 'data.json', sha256: hash(data) }],
    dataFile: 'data.json',
  };
  const manifest = buildOfficialTreeManifest(manifestSource, {
    files: [
      { path: 'data.json', bytes: Buffer.byteLength(data), sha256: hash(data) },
      {
        path: `assets/${assetName}`,
        bytes: Buffer.byteLength(assetBytes),
        sha256: hash(assetBytes),
      },
    ],
    nodes: 1,
    groups: 1,
    classes: 1,
    spriteSheets: 1,
  });
  await writeFiles(root, {
    [`sources/${source.id}/manifest.json`]: serializeOfficialTreeManifest(manifest),
    [`sources/${source.id}/data.json`]: data,
    [`sources/${source.id}/assets/${assetName}`]: assetBytes,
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
  it('is absent unless explicitly enabled', () => {
    expect(officialAssetsDevPlugin({ enabled: false })).toBeNull();
  });

  it('resolves an external assets directory without an OpenCode cache', () => {
    expect(officialAssetsCacheRoot({
      [OFFICIAL_ASSETS_DIR_ENV]: '/authorized/assets',
      HOME: '/unused',
    })).toBe('/authorized/assets');
  });

  it('refuses to build from the implicit local cache', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-build-config-'));
    try {
      const project = join(temp, 'project');
      await writeFiles(project, {
        'index.html': '<!doctype html><html><body></body></html>\n',
      });
      const plugin = officialAssetsDevPlugin({ enabled: true, projectRoot: project });
      await expect(build({
        root: project,
        configFile: false,
        logLevel: 'silent',
        plugins: [plugin as Plugin],
        build: { outDir: join(project, 'dist') },
      })).rejects.toThrow(`Static official-asset builds require an explicit ${OFFICIAL_ASSETS_DIR_ENV}`);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('keeps the production output neutral by default', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-build-'));
    try {
      const project = join(temp, 'project');
      const cacheRoot = join(temp, 'cache');
      await syntheticCache(cacheRoot);
      await writeFiles(project, {
        'index.html': '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>\n',
        'main.js': 'document.body.dataset.synthetic = "true";\n',
      });
      const plugin = officialAssetsDevPlugin({ enabled: false, cacheRoot });
      expect(plugin).toBeNull();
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

  it.each(['development', 'production'] as const)(
    'emits only manifest-verified synthetic fixtures into an explicitly enabled %s static build',
    async (deployEnvironment) => {
      const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-static-'));
      try {
        const project = join(temp, 'project');
        const cacheRoot = join(temp, 'assets');
        const sources = officialTreeSources.map(syntheticSource);
        for (const [index, source] of sources.entries()) {
          await writeSyntheticSource(cacheRoot, source, `fixture-${index}.webp`);
        }
        await writeFiles(project, {
          'index.html': '<!doctype html><html><body><script type="module" src="/main.js"></script></body></html>\n',
          'main.js': 'document.body.dataset.synthetic = "true";\n',
        });
        const plugin = officialAssetsDevPlugin({ enabled: true, cacheRoot, sources });
        await build({
          root: project,
          configFile: false,
          mode: deployEnvironment,
          logLevel: 'silent',
          plugins: [plugin as Plugin],
          build: { outDir: join(project, 'dist'), emptyOutDir: true, write: true },
        });
        const outputRoot = join(project, 'dist');
        for (const [index, source] of sources.entries()) {
          expect(await readFile(join(outputRoot, `__official-assets/${source.id}/assets/fixture-${index}.webp`), 'utf8'))
            .toBe(`synthetic-fixture:${source.id}`);
        }
        expect((await listFiles(outputRoot)).some((path) => path.endsWith('manifest.json'))).toBe(false);
      } finally {
        await rm(temp, { recursive: true, force: true });
      }
    },
  );

  it.each(['development', 'production'] as const)(
    'rejects local-only official assets from an explicitly enabled %s static build',
    async (deployEnvironment) => {
      const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-static-block-'));
      const previous = process.env[OFFICIAL_ASSETS_DIR_ENV];
      try {
        const project = join(temp, 'project');
        const cacheRoot = join(temp, 'assets');
        const alteredSources = officialTreeSources.map((source) => ({
          ...source,
          sourceFiles: [{ path: 'replacement.json', sha256: hash('replacement') }],
          dataFile: 'replacement.json',
        }));
        for (const [index, source] of officialTreeSources.entries()) {
          await writeSyntheticSource(cacheRoot, source, `fixture-${index}.webp`);
        }
        await writeFiles(project, { 'index.html': '<!doctype html><html><body></body></html>\n' });
        process.env[OFFICIAL_ASSETS_DIR_ENV] = cacheRoot;
        await expect(build({
          root: project,
          configFile: false,
          mode: deployEnvironment,
          logLevel: 'silent',
          plugins: [officialAssetsDevPlugin({
            enabled: true,
            cacheRoot,
            sources: alteredSources,
          }) as Plugin],
          build: { outDir: join(project, 'dist'), emptyOutDir: true, write: true },
        })).rejects.toThrow('Cannot bundle local-only official assets');
        await expect(listFiles(join(project, 'dist'))).rejects.toThrow();
      } finally {
        if (previous === undefined) delete process.env[OFFICIAL_ASSETS_DIR_ENV];
        else process.env[OFFICIAL_ASSETS_DIR_ENV] = previous;
        await rm(temp, { recursive: true, force: true });
      }
    },
  );

  it('serves opted-in official assets in local Vite development', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'exilefoundry-official-dev-'));
    const previous = process.env.EXILEFOUNDRY_OFFICIAL_ASSETS;
    try {
      const project = join(temp, 'project');
      const cacheRoot = join(temp, 'assets');
      const source = requireOfficialTreeSource('poe1-passive');
      const manifest = fixtureManifest('local-development-asset');
      await writeFiles(cacheRoot, {
        [`sources/${source.id}/manifest.json`]: serializeOfficialTreeManifest(manifest),
        [`sources/${source.id}/assets/ok.png`]: 'local-development-asset',
      });
      process.env.EXILEFOUNDRY_OFFICIAL_ASSETS = '1';
      const server = await createServer({
        root: project,
        configFile: false,
        logLevel: 'silent',
        plugins: [officialAssetsDevPlugin({ enabled: true, cacheRoot }) as Plugin],
        server: { host: '127.0.0.1', port: 0 },
      });
      await server.listen();
      try {
        const address = server.httpServer!.address() as AddressInfo;
        const response = await fetch(
          `http://127.0.0.1:${address.port}/__official-assets/${source.id}/assets/ok.png`,
        );
        expect(response.status).toBe(200);
        expect(await response.text()).toBe('local-development-asset');
      } finally {
        await server.close();
      }
    } finally {
      if (previous === undefined) delete process.env.EXILEFOUNDRY_OFFICIAL_ASSETS;
      else process.env.EXILEFOUNDRY_OFFICIAL_ASSETS = previous;
      await rm(temp, { recursive: true, force: true });
    }
  });
});
